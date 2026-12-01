// «Бункер из автобуса» — cutaway story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/bus_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { BusHUD } from './bus_hud.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, BUS, makeBus, makeExcavator, makeCrane, makeHouse, makeFence, makeTree, makeWreck, makeTireStack, makeScrapPile } from './bus_models.js';

export const DURATION = 48.0;
const DBG = new URLSearchParams(location.search).get('cam')?.split(',').map(Number);
const DBT = +new URLSearchParams(location.search).get('st') || 0; // debug: override story-state time

// ---------- layout ----------
const JX = -80;                          // junkyard set
const PX0 = -4.6, PX1 = 4.6, PZ0 = -3.2, PY = -4.0; // pit (open to the section face z = 0)
const PARK = V3(0, 0, -8.6), PIT = V3(0, PY, -1.6), JUNK = V3(JX - 0.6, 0, -4.4);
const FX = 5.2;                           // side fences at x = ±FX
const N1P = V3(-5.85, 0, -2.6), N2P = V3(-5.75, 0, -1.05);
const EXC = V3(2.9, 0, -5.6), CRN = V3(-0.6, 0, -13.2);
const SHX0 = PIT.x + BUS.HX - 0.47, SHX1 = PIT.x + BUS.HX + 0.47, SHZ0 = PIT.z - 0.47; // shaft footprint (world)

// ---------- key times ----------
const T_TEASE = 3.25, T_JUNK = 4.62, T_PAY = 6.0, T_DEAL = 7.5, T_YARD = 9.32, T_EZDIT = 13.44, T_SMIRK = 14.0, T_IGNORE = 15.28,
  T_NEXT = 16.78, T_WORK = 17.9, T_SUM = 18.22, T_DIG0 = 18.96, T_DIG1 = 21.4, T_CRANE = 21.86, T_LIFT = 22.6, T_LAND = 24.5, T_CONF = 24.9,
  T_CUT = 27.58, T_LUK = 28.44, T_RIBS = 29.1, T_PRESS = 30.9, T_FILL0 = 32.8, T_FILL1 = 33.95, T_GRASS0 = 34.08, T_GRASS1 = 35.4, T_NOTHING = 35.66,
  T_WEEK = 36.86, T_COZY = 37.74, T_LIGHT = 39.4, T_SOFA = 39.84, T_TV = 40.26, T_CONSOLE = 40.86, T_STORM = 42.04, T_URAGAN = 42.44, T_RUN = 43.0, T_KNOCK = 44.34, T_END = 46.0;
// story state time: the hook teaser (3.25–4.6) shows the ending (storm, knocking)
const stateT = (t) => (DBT ? DBT : t >= T_TEASE && t < T_JUNK ? 44.75 + (t - T_TEASE) * 0.75 : t);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, vec3(0.92,0.95,1.0), flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [3.6, 2.4, -0.6], [0.6, 3.1, -8.6], 44],
  [1.15, [2.6, 2.9, 2.0], [0.4, 2.8, -8.2], 46],
  [1.5, [-2.5, 2.0, 3.4], [-5.6, 1.55, -1.8], 42, 'whip'],
  [3.0, [-2.8, 2.05, 3.0], [-5.6, 1.55, -1.8], 42],
  [3.35, [-1.4, 1.0, 9.0], [-1.2, -0.5, -2.0], 48, 'whip'],
  [3.85, [-0.6, -1.6, 8.6], [-0.6, -1.75, -1.6], 48],
  [4.55, [-0.8, -1.65, 8.0], [-0.7, -1.75, -1.6], 48],
  [5.0, [JX + 1.0, 2.6, 9.5], [JX - 0.6, 1.8, -3.5], 44, 'whip'],
  [5.8, [JX + 1.6, 2.0, 5.6], [JX + 0.9, 1.35, -1.4], 40],
  [7.4, [JX + 1.4, 1.9, 4.8], [JX + 0.9, 1.35, -1.4], 40],
  [8.3, [JX + 0.6, 2.3, 9.6], [JX - 0.4, 1.7, -3.6], 44],
  [9.3, [JX + 0.3, 2.4, 9.0], [JX - 0.4, 1.7, -3.6], 44],
  [9.7, [-3.4, 2.0, 1.6], [-5.85, 1.75, -2.6], 40, 'whip'],
  [11.9, [-3.3, 1.95, 1.2], [-5.85, 1.75, -2.6], 40],
  [12.35, [-3.6, 1.9, 3.0], [-5.75, 1.7, -1.05], 40, 'whip'],
  [12.95, [-3.6, 1.9, 2.6], [-5.75, 1.7, -1.05], 40],
  [13.3, [4.9, 1.45, -2.4], [3.3, 0.75, -8.2], 46, 'whip'],
  [13.95, [4.85, 1.4, -2.7], [3.3, 0.7, -8.2], 46],
  [14.25, [-4.0, 1.95, 2.2], [-5.75, 1.75, -1.05], 38, 'whip'],
  [15.2, [-4.1, 1.95, 1.7], [-5.75, 1.75, -1.05], 38],
  [15.55, [-1.1, 1.9, -2.4], [-1.3, 1.75, -6.6], 38, 'whip'],
  [16.7, [-1.15, 1.9, -2.9], [-1.3, 1.75, -6.6], 38],
  [17.1, [0.6, 4.2, 13.0], [0.4, 0.2, -3.6], 48, 'whip'],
  [17.9, [0.2, 3.4, 10.5], [-0.6, 0.6, -2.6], 46],
  [18.3, [-3.2, 1.9, 4.6], [-4.4, 1.3, -1.0], 40],
  [18.95, [-3.0, 1.9, 4.6], [-4.0, 1.2, -1.2], 40],
  [19.6, [1.4, 1.6, 12.0], [0.9, -1.2, -2.6], 52],
  [21.4, [1.0, 1.2, 11.5], [0.7, -1.4, -2.6], 52],
  [21.95, [5.5, 4.5, 6.5], [-0.2, 2.6, -8.5], 52, 'whip'],
  [23.0, [5.0, 4.4, 7.5], [-0.2, 2.4, -6.0], 52],
  [24.6, [0.8, 1.6, 13.0], [0.0, -1.6, -2.0], 50],
  [25.1, [-2.6, 2.3, 3.9], [-5.2, 1.3, -1.9], 46, 'whip'],
  [27.0, [-2.8, 2.35, 3.6], [-5.2, 1.3, -1.9], 46],
  [27.5, [-0.4, 0.7, 6.4], [-1.3, -0.9, -1.6], 42, 'whip'],
  [28.9, [-0.5, 0.75, 6.0], [-1.35, -0.95, -1.6], 42],
  [29.5, [0.3, 1.0, 9.0], [-0.2, -1.2, -1.6], 46],
  [30.8, [0.3, 0.9, 8.6], [-0.2, -1.3, -1.6], 46],
  [31.2, [0.0, -0.4, 9.8], [0.0, -1.6, -1.6], 48],
  [32.35, [0.0, -0.5, 9.4], [0.0, -1.6, -1.6], 48],
  [32.9, [0.5, 1.6, 11.0], [0.2, -0.8, -2.0], 48],
  [33.9, [0.5, 1.8, 10.5], [0.2, -0.6, -2.0], 48],
  [34.3, [0.4, 3.0, 8.5], [0.0, 0.2, -1.8], 44],
  [35.5, [0.4, 3.2, 8.2], [0.0, 0.2, -1.8], 44],
  [36.6, [-1.6, 4.0, 11.5], [-1.8, 0.9, -2.2], 52],
  [37.2, [-1.6, 4.1, 11.0], [-1.8, 0.9, -2.2], 52],
  [38.2, [0.6, -1.9, 7.0], [0.4, -2.3, -1.6], 44, 'whip'],
  [39.6, [0.9, -2.2, 5.6], [0.8, -2.55, -1.6], 42],
  [41.2, [0.6, -2.1, 5.8], [0.7, -2.45, -1.6], 42],
  [41.75, [-2.0, 2.4, 6.5], [-7.4, 2.6, -6.5], 46, 'whip'],
  [43.1, [-2.3, 2.4, 5.8], [-7.2, 2.4, -6.0], 46],
  [43.6, [-0.6, 2.5, 7.0], [-1.7, 0.6, -2.0], 46],
  [44.3, [-1.0, 1.6, 5.4], [-1.75, 0.5, -1.6], 44],
  [45.2, [-1.4, 0.4, 6.6], [-1.3, -1.2, -1.6], 46],
  [46.1, [-0.4, -0.6, 9.8], [-0.6, -1.4, -1.6], 50],
  [48.0, [-0.4, -0.5, 10.6], [-0.6, -1.3, -1.6], 52],
];
function camAt(t) {
  if (t <= CK[0][0]) return CK[0];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}

export async function init(renderer, W, H, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 45, 200);
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- textures / materials ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8), tGravel = TX.gravel(9), tConc = TX.concrete(3);
  const texM = (t, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.85, ...extra }); if (t.bump) { m.bumpMap = t.bump; m.bumpScale = extra.bumpScale ?? 1.2; } return m; };
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = texM(tGrass), gravelM = texM(tGravel, { bumpScale: 2 });
  const turfT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#4fbf3a'; g.fillRect(0, 0, w, h); const r = rng(12); for (let i = 0; i < 9000; i++) { g.fillStyle = ['#5fd04a', '#46b232', '#6ad855'][i % 3]; g.fillRect(r() * w, r() * h, 2, 6); } for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(x, 0, 32, h); } }, [3, 1.2]);
  const turfM = new THREE.MeshStandardMaterial({ map: turfT, roughness: 0.7 });
  const depthCol = (x, y) => new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 7));
  function worldBox(x0, x1, y0, y1, z0, z1, mat, scale = 2, colorFn = null) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = colorFn ? new Float32Array(p.count * 3) : null;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      if (cols) { const c = colorFn(x, y, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; } }
    if (cols) g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m;
  }
  // unit box (scaled each frame) with world-ish UVs baked for a typical size
  const unitSoil = () => { const m = worldBox(0, 1, 0, 1, 0, 1, soilM, 0.6, (x, y) => depthCol(0, -2 + y * 2)); m.geometry.translate(-0.5, -0.5, -0.5); return m; };
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xdbe8f0) }, storm: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float storm, time; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0 + vec2(time*0.6*storm, 0.0); float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.1,0.11,0.14), storm), smoothstep(0.5-storm*0.25,0.8,cl)*smoothstep(0.0,0.3,vP.y)*(0.55+storm*0.45)); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-10, 18, 14); sun.target.position.set(0, -1, -4); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const pitFill = new THREE.PointLight(0xfff0e0, 0, 14, 1.2); pitFill.position.set(0, -1.0, 5.0); scene.add(pitFill);
  const cozyA = new THREE.PointLight(0xffc880, 0, 6, 1.3), cozyB = new THREE.PointLight(0xffc880, 0, 6, 1.3); scene.add(cozyA, cozyB);
  const tvLight = new THREE.PointLight(0x7ab8ff, 0, 4, 1.5); scene.add(tvLight);
  const bolt = new THREE.DirectionalLight(0xcfe0ff, 0); bolt.position.set(10, 20, 10); scene.add(bolt);

  // ---------- ground with the pit ----------
  const G = new THREE.Group(); scene.add(G);
  const gb = (x0, x1, y0, y1, z0, z1) => G.add(worldBox(x0, x1, y0, y1, z0, z1, soilM, 2.4, depthCol));
  gb(-40, PX0, -8, -0.02, -40, 0); gb(PX1, 40, -8, -0.02, -40, 0); gb(PX0, PX1, -8, PY, -40, 0); gb(PX0, PX1, PY, -0.02, -40, PZ0);
  const top = (x0, x1, z0, z1, m, sc = 3) => G.add(worldBox(x0, x1, -0.02, 0, z0, z1, m, sc));
  top(-40, PX0, -40, 0, grassM); top(PX1, 40, -40, 0, grassM); top(PX0, PX1, -40, PZ0, grassM);
  // pit contents: original soil (dug from the top), backfill above the bus (with a slot in front of the shaft), lawn cap, artificial turf
  const digFill = unitSoil(); G.add(digFill); const pitCap = worldBox(PX0, PX1, -0.02, 0, PZ0, 0, grassM, 3); G.add(pitCap);
  const bf = [unitSoil(), unitSoil(), unitSoil(), unitSoil()]; bf.forEach((m) => G.add(m));
  const turf = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 1), turfM); turf.geometry.translate(0.5, 0, 0); G.add(turf); turf.receiveShadow = true;
  const roll = new THREE.Group(); { const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.2, 24), turfM); rl.rotation.x = Math.PI / 2; roll.add(rl); const core = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.24, 12), sm(0xd8c8a0)); core.rotation.x = Math.PI / 2; roll.add(core); } G.add(roll); shadowAll(roll);
  const pile = new THREE.Mesh(new THREE.SphereGeometry(1.7, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 3, roughness: 1, color: 0xb88a62 })); pile.position.set(-1.2, 0, -5.0); pile.scale.set(1.3, 0.8, 0.8); pile.castShadow = true; pile.receiveShadow = true; G.add(pile);
  // stones and roots in the section face
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    for (let i = 0; i < 220; i++) { const x = -18 + r() * 36, y = -0.15 - Math.pow(r(), 1.5) * 7.5; if (x > PX0 - 0.1 && x < PX1 + 0.1 && y > PY - 0.1) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.09, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 60; i++) { let x = -18 + r() * 36, y = -0.05; if (x > PX0 - 0.4 && x < PX1 + 0.4) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
    // pipe & cable in the section (suburb detail)
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 30, 16), metal(0x5a6a7a, 0.5)); pipe.rotation.z = Math.PI / 2; pipe.position.set(-23 + 15 - 10, -5.6, -0.4); G.add(pipe); }
  // grass blades (yard + neighbours), extra set over the pit that disappears when digging starts
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const mkGrass = (N, fn) => { const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const p = fn(r); if (!p) continue; const [x, z, hm] = p; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * hm, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; gr.instanceMatrix.needsUpdate = true; G.add(gr); return gr; };
  const inPit = (x, z) => x > PX0 - 0.05 && x < PX1 + 0.05 && z > PZ0 - 0.05;
  mkGrass(26000, (r) => { const x = -16 + r() * 32, z = -Math.pow(r(), 1.4) * 14; if (inPit(x, z) || z > -0.01) return null; if (Math.abs(Math.abs(x) - FX) < 0.08) return null; return [x, z, 1.1]; });
  const pitGrass = mkGrass(4000, (r) => { const x = PX0 + r() * (PX1 - PX0), z = PZ0 + r() * (-PZ0 - 0.02); return [x, z, 1.1]; });
  // flowers, bushes
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 500); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 500; i++) { const x = -16 + r() * 32, z = -0.2 - r() * 12; if (inPit(x, z) || (Math.abs(x) < 4.5 && z < -4 && z > -11)) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl);
    for (const [x, z] of [[-8.5, -4.5], [-10, -2.5], [8.8, -4.0], [10.5, -2.2], [-4.6, -12.5], [4.8, -12.6]]) { const b = new THREE.Group(); for (let k = 0; k < 4; k++) { const s2 = 0.3 + r() * 0.3; const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(s2, 1), sm(new THREE.Color(0x4f7d32).offsetHSL(0, 0, (r() - 0.5) * 0.1), { flatShading: true })); bl.position.set((r() - 0.5) * 0.7, s2 * 0.8, (r() - 0.5) * 0.5); bl.castShadow = true; b.add(bl); } b.position.set(x, 0, z); G.add(b); } }
  // fences, houses, trees
  G.add(makeFence(-FX, -13, -FX, -0.06)); G.add(makeFence(FX, -0.06, FX, -13)); G.add(makeFence(-FX, -13, FX, -13));
  G.add(makeFence(-16, -13, -FX, -13, 1.15, 0xe8dcc8)); G.add(makeFence(FX, -13, 16, -13, 1.15, 0xe8dcc8));
  const houseH = makeHouse(9, 6, '#e8e0cc', '#6a3a2e', 3); houseH.position.set(0, 0, -17.5); G.add(houseH);
  const house1 = makeHouse(7, 6, '#9ac0d8', '#3a4a5a', 4); house1.position.set(-11.5, 0, -8.5); G.add(house1);
  const house2 = makeHouse(7, 6, '#f0c8b8', '#5a3a3a', 5, { doorCol: 0x8a2a2a }); house2.position.set(11.5, 0, -8.5); G.add(house2);
  const trees = []; for (const [x, z, h, s] of [[-8, -13.8, 5.5, 1], [8.4, -14.2, 6, 2], [-14, -3.5, 5, 3], [14.5, -3.2, 5.2, 4], [-3.8, -24, 7, 5], [6, -25, 6.5, 6], [-16, -14, 6, 7]]) { const tr = makeTree(h, s); tr.position.set(x, 0, z); G.add(tr); trees.push(tr); }
  // mailbox / garden props: hose, gnome, wheelbarrow
  { const gnome = new THREE.Group(); cyl(gnome, 0.12, 0.16, 0.3, sm(0x2a6aa8), 0, 0.15, 0); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), sm(0xf2c49b)); hd.position.y = 0.38; gnome.add(hd); const hat = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 14), sm(0xd8302a)); hat.position.y = 0.55; gnome.add(hat); const brd = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 12), sm(0xf4f4f4)); brd.rotation.x = Math.PI; brd.position.set(0, 0.28, 0.06); gnome.add(brd); gnome.position.set(-6.5, 0, -0.9); gnome.rotation.y = 0.6; shadowAll(gnome); G.add(gnome); }
  const barrow = new THREE.Group(); { box(barrow, 0.6, 0.25, 0.9, sm(0x2a8a4a, { metalness: 0.3 }), 0, 0.45, 0, 0.06); const wh = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 8, 16), sm(0x1a1a1a)); wh.rotation.y = Math.PI / 2; wh.position.set(0, 0.2, 0.5); barrow.add(wh); for (const s of [-1, 1]) { const h = box(barrow, 0.04, 0.04, 0.9, metal(0x666666), s * 0.25, 0.35, -0.5); } } barrow.position.set(-3.6, 0, -6.3); barrow.rotation.y = 0.5; shadowAll(barrow); G.add(barrow);
  // clouds
  { const r = rng(9); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); c.userData.cloud = true; } }

  // ---------- junkyard set ----------
  const J = new THREE.Group(); scene.add(J);
  { J.add(worldBox(JX - 20, JX + 20, -6, -0.02, -40, 0, soilM, 2.4, depthCol)); J.add(worldBox(JX - 20, JX + 20, -0.02, 0, -40, 0, gravelM, 2.5));
    const oil = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24), new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.15, metalness: 0.3 })); oil.rotation.x = -Math.PI / 2; oil.position.set(JX + 2.4, 0.005, -2.2); oil.scale.set(1.4, 0.8, 1); J.add(oil);
    for (const [x, z, ry, col, sd] of [[-4.6, -6.5, 0.3, 0x3a6aa8, 1], [3.5, -6.8, -0.2, 0x8a2a2a, 2], [5.0, -3.6, 0.9, 0x5a7a4a, 3], [-6.8, -3.0, -0.6, 0xa8a8a0, 4]]) { const w = makeWreck(sd, col); w.position.set(JX + x, 0, z); w.rotation.y = ry; J.add(w); }
    { const w = makeWreck(7, 0x6a5a8a); w.position.set(JX + 3.6, 1.35, -6.9); w.rotation.set(0, 0.1, 0.06); J.add(w); }
    for (const [x, z, n] of [[-3.0, -1.4, 5], [-2.4, -2.1, 3], [2.2, -0.9, 4], [6.4, -1.6, 6], [-7.5, -6.2, 5]]) { const s = makeTireStack(n, x * 10); s.position.set(JX + x, 0, z); J.add(s); }
    for (const [x, z, sz] of [[-1.5, -9.5, 3.2], [6.5, -10, 2.6], [-8, -9, 2.8]]) { const p = makeScrapPile(x * 7, sz); p.position.set(JX + x, 0, z); J.add(p); }
    // chain-link fence + sign
    const chainT = canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#b8bcc0'; c.lineWidth = 3; for (let k = -h; k < w + h; k += 32) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h, h); c.stroke(); c.beginPath(); c.moveTo(k, h); c.lineTo(k + h, 0); c.stroke(); } }, [12, 1]);
    const chain = new THREE.Mesh(new THREE.PlaneGeometry(30, 2.4), new THREE.MeshStandardMaterial({ map: chainT, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 })); chain.position.set(JX, 1.2, -12); J.add(chain);
    for (let x = -15; x <= 15; x += 3) cyl(J, 0.05, 0.05, 2.5, metal(0x8a8e92), JX + x, 1.25, -12, 8);
    const signT = canvasTex(512, 200, (c, w, h) => { c.fillStyle = '#e8d8a8'; c.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(120,60,25,0.5)'; c.beginPath(); c.arc(r() * w, r() * h, 4 + r() * 14, 0, 7); c.fill(); } c.strokeStyle = '#5a3a1a'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); c.fillStyle = '#b02a1a'; c.font = '800 110px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('СВАЛКА', w / 2, h / 2 + 6); });
    const sign = new THREE.Group(); box(sign, 2.6, 1.0, 0.06, [sm(0x5a3a1a), sm(0x5a3a1a), sm(0x5a3a1a), sm(0x5a3a1a), new THREE.MeshStandardMaterial({ map: signT }), sm(0x5a3a1a)], 0, 2.9, 0); for (const s of [-1, 1]) box(sign, 0.12, 3.4, 0.12, sm(0x5a3a1a), s * 1.1, 1.7, -0.06); sign.position.set(JX - 4.6, 0, -6.0); sign.rotation.set(0, 0.2, -0.05); shadowAll(sign); J.add(sign);
    const shack = makeHouse(4, 3, '#8a8a7a', '#5a5a5a', 9, { h: 2.6 }); shack.position.set(JX + 8, 0, -7); J.add(shack); }
  J.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------- machines ----------
  const bus = makeBus(); scene.add(bus); const BU = bus.userData;
  const exc = makeExcavator(); exc.position.copy(EXC); scene.add(exc);
  const crane = makeCrane(); crane.position.copy(CRN); scene.add(crane);
  const bumperW = BU.bumper; // detaches at T_EZDIT
  const puffs = []; for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, transparent: true, opacity: 0.8, roughness: 1 })); scene.add(p); puffs.push(p); }
  const dust = []; for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8b08a, transparent: true, opacity: 0.7, roughness: 1, depthWrite: false })); scene.add(p); dust.push(p); }
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.09, 0), sm(0x7a5434, { roughness: 1, flatShading: true }), 60); clods.frustumCulled = false; scene.add(clods);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.14), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }), 120); sparks.frustumCulled = false; scene.add(sparks);
  const sparkLight = new THREE.PointLight(0xffb050, 0, 4, 1.4); scene.add(sparkLight);

  // ---------- characters ----------
  const plaid = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b8282a'; g.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(20,10,10,0.55)'; g.fillRect(k * 64 + 20, 0, 22, h); g.fillRect(0, k * 64 + 20, w, 22); g.fillStyle = 'rgba(255,220,180,0.25)'; g.fillRect(k * 64 + 50, 0, 4, h); g.fillRect(0, k * 64 + 50, w, 4); } }, [2, 2]);
  const hero = new Char3D({ smooth: true, coat: '#ffffff', pants: '#3a5a8a', shoes: '#6a4428', sole: '#2a1a10', coatLen: 0, hair: '#5a3a22', skin: '#f0c098', cuff: '#8a1a1a', beard: '#5a3a22' }); hero.M.coat.map = plaid; hero.M.coat.needsUpdate = true; scene.add(hero.group);
  const n1 = new Char3D({ smooth: true, coat: '#f4f2ea', pants: '#6a7a5a', shoes: '#4a4a4a', coatLen: 0, hair: '#9a948c', mustache: '#5a4a3a', skin: '#eab08a', cuff: '#f0c098' }); scene.add(n1.group); n1.spine.children[0].scale.set(1.18, 1, 0.95);
  { const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.025, 8, 28), sm(0x3a2a1a)); belt.rotation.x = Math.PI / 2; belt.scale.set(1.15, 0.8, 1); belt.position.y = 0.05; n1.hips.add(belt); }
  const n2 = new Char3D({ smooth: true, coat: '#e86a9a', skirt: '#6a3a8a', coatLen: 0, hair: '#e0b040', skin: '#f2c8a8', cuff: '#e86a9a', shoes: '#d84a6a' }); scene.add(n2.group);
  { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), sm(0xe0b040)); bun.position.set(0, 0.62, -0.18); n2.head.add(bun); const pearls = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 20), sm(0xffffff, { roughness: 0.2 })); pearls.rotation.x = Math.PI / 2; pearls.position.y = 0.68; n2.spine.add(pearls); }
  const dealer = new Char3D({ smooth: true, coat: '#3a5a8a', pants: '#3a5a8a', shoes: '#3a2a1a', coatLen: 0, hair: '#7a7a7a', hat: 'flatcap', hatColor: '#4a4a40', beard: '#8a8a8a', skin: '#e0a880', cuff: '#d8c8a8' }); scene.add(dealer.group);
  { const strap = box(dealer.spine, 0.05, 0.4, 0.02, sm(0x2a4a7a), 0.1, 0.45, 0.17); box(dealer.spine, 0.05, 0.4, 0.02, sm(0x2a4a7a), -0.1, 0.45, 0.17); box(dealer.spine, 0.3, 0.22, 0.02, sm(0x2a4a7a), 0, 0.2, 0.172); }
  const workers = [0, 1].map((i) => { const w = new Char3D({ smooth: true, coat: '#ff7a1a', pants: '#2a3a4a', shoes: '#3a2a1a', coatLen: 0, hat: 'helmet', hatColor: i ? '#ffd21f' : '#ffffff', hair: '#3a2a1a', mustache: i ? '#3a2a1a' : null, cuff: '#2a3a4a' }); scene.add(w.group); for (const y of [0.22, 0.42]) box(w.spine, 0.42, 0.04, 0.02, sm(0xe8f0f0, { emissive: 0x404040 }), 0, y, 0.168); return w; });
  const people = [hero, n1, n2, dealer, ...workers];
  // plasticine look for everybody
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }

  // ---------- props ----------
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const mkCash = () => { const g = new THREE.Group(); const t = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#6aa05a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#5a9050' : '#78ae66'; c.fillRect(0, i * h / 8, w, h / 8); } c.fillStyle = '#e8e0c0'; c.fillRect(w * 0.42, 0, w * 0.16, h); c.fillStyle = '#2a5a2a'; c.font = '800 30px Mont'; c.fillText('$', w * 0.15, h * 0.7); }); const m = new THREE.Mesh(RB(0.17, 0.035, 0.08, 0.008), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); g.add(m); m.castShadow = true; return g; };
  const cash = mkCash(); scene.add(cash);
  const mkShovel = () => { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 8), sm(0x9a6a3a)); h.position.y = -0.45; g.add(h); const bl = new THREE.Mesh(RB(0.22, 0.28, 0.03, 0.01), metal(0x7a8086, 0.4)); bl.position.y = -1.15; g.add(bl); const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), sm(0x2a2a2a)); grip.rotation.z = Math.PI / 2; grip.position.y = 0.15; g.add(grip); shadowAll(g); return g; };
  const shovels = workers.map((w) => { const s = mkShovel(); holdIn(s, w, 1, 0.35); return s; });
  const heroShovel = mkShovel(); holdIn(heroShovel, hero, 1, 0.35);
  const grinder = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.28, 12), sm(0x2a7ac8)); b.position.y = -0.1; grinder.add(b); const hd = box(grinder, 0.09, 0.08, 0.1, sm(0x3a3a3a), 0, -0.26, 0.03); const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 24), metal(0x9aa0a6, 0.3)); disc.position.set(0, -0.27, 0.09); disc.rotation.x = Math.PI / 2; grinder.add(disc); grinder.userData.disc = disc; shadowAll(grinder); }
  holdIn(grinder, hero, 1);
  const torch = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.3, 10), sm(0x2a2a2a)); b.position.y = -0.12; torch.add(b); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.12, 8), metal(0xc9a13a)); n.position.y = -0.31; torch.add(n); } holdIn(torch, hero, 1);
  const mask = new THREE.Group(); { box(mask, 0.5, 0.52, 0.1, sm(0x2a2e34, { roughness: 0.4 }), 0, 0, 0, 0.05); box(mask, 0.32, 0.12, 0.02, new THREE.MeshStandardMaterial({ color: 0x103a20, roughness: 0.05, metalness: 0.5 }), 0, 0.05, 0.06); } mask.position.set(0, 0.3, 0.3); hero.head.add(mask);
  const phones = new THREE.Group(); { const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 24, Math.PI), sm(0x2a2a2e)); band.position.y = 0.3; phones.add(band); for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 18), sm(0xd8302a)); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.33, 0.28, 0); phones.add(cup); } } hero.head.add(phones);
  const mug = new THREE.Group(); { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 14), sm(0xf4f0e4)); m.position.y = -0.06; mug.add(m); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12), sm(0xf4f0e4)); hd.position.set(0.055, -0.06, 0); mug.add(hd); } n1.hands[0].add(mug); mug.position.set(0, -0.05, 0.03);
  const pad = BU.pad; scene.add(pad);
  const curl = (ch) => ch; // placeholder for readability

  // ---------- rain + debris ----------
  const NR = 1600; const rainG = new THREE.BufferGeometry(); const rp = new Float32Array(NR * 6); rainG.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: 0xaac4e8, transparent: true, opacity: 0.55 })); rain.frustumCulled = false; scene.add(rain);
  const rainSeed = Array.from({ length: NR }, (_, i) => [hash(i * 1.3), hash(i * 2.7), hash(i * 4.1)]);
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshStandardMaterial({ color: 0x5a8a2a, side: THREE.DoubleSide }), 90); leaves.frustumCulled = false; scene.add(leaves);
  const flyers = []; { const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20), metal(0x8a9096)); flyers.push(lid); const chair = new THREE.Group(); box(chair, 0.5, 0.05, 0.5, sm(0xffffff), 0, 0.45, 0); box(chair, 0.5, 0.5, 0.05, sm(0xffffff), 0, 0.7, -0.23); for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) box(chair, 0.04, 0.45, 0.04, sm(0xffffff), x, 0.22, z); flyers.push(chair); const flamingo = new THREE.Group(); const fb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), sm(0xff7aa8)); fb.scale.set(1.4, 1, 1); flamingo.add(fb); const fn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), sm(0xff7aa8)); fn.position.set(0.15, 0.22, 0); flamingo.add(fn); flyers.push(flamingo); flyers.forEach((f) => { shadowAll(f); scene.add(f); }); }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, H); composer.addPass(grade);
  const hud = new BusHUD(renderer, W, H);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- state helpers ----------
  const SIT = { legR: [1.3, 0.08], legL: [1.3, 0.12], kneeR: 1.3, kneeL: 1.3, hipY: -0.36 };
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const storm = (t) => smooth(seg(t, T_STORM - 0.3, T_URAGAN));
  const lightning = (t) => { let v = 0; for (const t0 of [42.3, 43.15, 44.9, 46.3]) v = Math.max(v, Math.max(0, 1 - Math.abs(t - t0) / 0.07)); return v * storm(t); };
  const gust = (t) => storm(t) * (0.7 + 0.3 * Math.sin(t * 3.1) * Math.sin(t * 1.7));
  // bus position along the story
  function busState(t) {
    if (t >= T_TEASE && t < T_YARD) return { p: JUNK.clone(), rz: 0 };
    if (t < T_TEASE) { const b = t < 0.42 ? Math.abs(Math.cos(t * 7.5)) * Math.exp(-t * 6) * 0.9 : 0; const drop = t < 0.06 ? (1 - t / 0.06) * 1.2 : 0; return { p: PARK.clone().add(V3(0, b + drop, 0)), rz: Math.sin(t * 14) * 0.03 * Math.exp(-t * 5) }; }
    if (t < T_LIFT) return { p: PARK.clone(), rz: 0 };
    if (t < T_LAND) { const up = smooth(seg(t, T_LIFT, 23.15)), mv = smoother(seg(t, 23.0, 23.85)), dn = smoother(seg(t, 23.75, T_LAND)); const y = lerp(0, 1.2, up) - dn * (1.2 - PY); return { p: V3(0, y, lerp(PARK.z, PIT.z, mv)), rz: Math.sin(t * 3) * 0.02 * (1 - dn) }; }
    const k = t < T_LAND + 0.4 ? Math.sin((t - T_LAND) * 30) * Math.exp(-(t - T_LAND) * 10) * 0.04 : 0; return { p: PIT.clone().add(V3(0, k, 0)), rz: 0 };
  }
  const digTopAt = (t) => (t < T_DIG0 ? 0 : t < T_DIG1 ? lerp(0, PY, smooth(seg(t, T_DIG0, T_DIG1))) : PY);
  const sparkAt = (origin, t, t0, t1, i0 = 0, n = 60, spread = 1) => { if (t < t0 || t > t1) return 0; for (let i = 0; i < n; i++) { const id = i0 + i; const u = ((t - t0) * 3.2 + hash(i * 1.7)) % 1; const vx = (hash(i * 3.1) - 0.5) * 2.4 * spread, vy = 0.6 + hash(i * 5.3) * 1.8, vz = 0.4 + hash(i * 7.7) * 1.2; tmp.set(origin.x + vx * u, origin.y + vy * u - 4.9 * u * u, origin.z + vz * u); qq.setFromUnitVectors(V3(0, 0, 1), tmp2.set(vx, vy - 9.8 * u, vz).normalize()); m4.compose(tmp, qq, V3(1, 1, 1)); sparks.setMatrixAt(id, m4); } return n; };

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; heroShovel.visible = false; grinder.visible = false; torch.visible = false; mask.visible = false; phones.visible = false; pad.visible = false; hero.group.rotation.set(0, 0, 0);
    const bs = busState(ts); const B0 = bs.p;
    if (t < T_TEASE) { // on the roof of the bus, celebrating
      place(hero, B0.x + 0.6, B0.y + BUS.roof1, B0.z + 0.1, 0.25); const jump = t < 0.5 ? 0 : Math.abs(Math.sin((t - 0.5) * 5)) * 0.15 * (1 - smooth(seg(t, 1.3, 1.6)));
      hero.group.position.y += jump; p = { armR: [2.75, -0.45, 0], armL: [2.75, -0.45, 0], elbowR: 0.25, elbowL: 0.25, head: [-0.15, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (t > 1.5) { p = { armR: [0.75, 0.55, 0], elbowR: 1.5, armL: [0.2, 0.3, 0], elbowL: 0.4, head: [0, 0.2, 0.1] }; f = { eyes: 'happy', mouth: 'grin', brow: null }; }
    } else if (ts >= 36.86 || (t >= T_TEASE && t < T_JUNK)) { // bunker: sofa + gamepad
      const s0 = BU.sofaSeatY; place(hero, B0.x + 0.35, B0.y + BUS.floor - 0.02, B0.z - 0.62, 0.45); pad.visible = true;
      const tap = Math.sin(ts * 20) * 0.05; p = { ...SIT, armR: [1.05 + tap, 0.25, 0], armL: [1.05 - tap, 0.25, 0], elbowR: 1.05, elbowL: 1.05, head: [0.05, 0.35, 0], spine: [-0.05, 0, 0] }; f = { eyes: 'half', mouth: 'smile', brow: null };
      if (ts > T_TV && ts < 41.4) f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T_KNOCK + 0.15) { const k = smooth(seg(ts, T_KNOCK + 0.15, T_KNOCK + 0.5)); p.head = [-0.55 * k, 0.35 * (1 - k), 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      if (ts > 45.6) { p.head = [-0.2, -0.15, 0.1]; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      if (ts > 46.6) { const wv = Math.sin(ts * 8) * 0.3; p.armL = [2.4, -0.3, 0]; p.elbowL = 0.6 + wv; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_YARD) { // junkyard
      place(hero, JX + 0.35, 0, -1.25, 0.55); p = { armR: [0.1, 0.1, 0], armL: [0.1, 0.1, 0], head: [0, 0.4, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (ts > 5.7 && ts < 6.9) { const k = smooth(seg(ts, 5.7, 6.0)) * (1 - smooth(seg(ts, 6.6, 6.9))); p.armR = [1.3 * k + 0.1, 0.05, 0]; p.elbowR = 0.3; p.head = [0, 0.5, 0]; }
      if (ts > T_DEAL - 0.2 && ts < 8.2) { const k = smooth(seg(ts, 7.3, 7.5)); const sh = Math.sin((ts - 7.5) * 16) * 0.12 * smooth(seg(ts, 7.5, 7.6)); p.armR = [1.25 * k + sh, 0.0, 0]; p.elbowR = 0.3; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > 8.2) { place(hero, JX + 0.6, 0, -1.6, 0.0); p = { armL: [1.4, 0.6, 0], elbowL: 0.2, armR: [0.4, 0.3, 0], elbowR: 1.9, head: [0, 0.4, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_NEXT) { // proud next to the bus
      place(hero, -1.3, 0, -6.6, 0.2); p = { armR: [0.35, 0.55, 0], armL: [0.35, 0.55, 0], elbowR: 2.0, elbowL: 2.0, spine: [-0.05, 0, 0], head: [-0.05, 0, 0] }; f = { eyes: 'open', mouth: 'smile', brow: null };
      if (ts > 9.6 && ts < 11.9) { p.head = [0, -0.6, 0]; f = { eyes: 'half', mouth: 'flat', brow: 'flat' }; }
      if (ts > 12.4 && ts < 13.4) { p.head = [0, 0.6, 0]; f = { eyes: 'half', mouth: 'flat', brow: 'flat' }; }
      if (ts > T_EZDIT && ts < 14.2) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; p.head = [0, 0.5, 0]; }
      if (ts > T_IGNORE) { phones.visible = true; const k = smooth(seg(ts, T_IGNORE, 15.6)); phones.position.y = (1 - k) * 0.5; phones.scale.setScalar(Math.max(0.01, k)); const bob = Math.sin(ts * 8) * 0.1; p.head = [bob * 0.6, 0.1, bob * 0.5]; p.armR = [0.3, 0.5, 0]; p.elbowR = 2.0; p.armL = [2.0 + bob, 0.6, 0]; p.elbowL = 1.9; f = { eyes: 'closed', mouth: 'smile' }; hero.group.position.y = Math.abs(Math.sin(ts * 4)) * 0.04; }
    } else if (ts < T_CRANE) { // pays the workers, then watches the digging
      place(hero, -4.92, 0, -0.75, 0.9); p = { armR: [0.35, 0.55, 0], armL: [0.35, 0.55, 0], elbowR: 2.0, elbowL: 2.0 };
      if (ts > 18.0 && ts < 19.0) { const k = smooth(seg(ts, 18.0, 18.3)) * (1 - smooth(seg(ts, 18.75, 19.0))); p.armR = [1.3 * k + 0.1, 0.05, 0]; p.elbowR = 0.3; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > 19.6) { place(hero, -4.92, 0, -0.7, 0.5); p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], elbowR: 2.2, elbowL: 2.2 }; f = { eyes: 'open', mouth: 'smile' }; }
    } else if (ts < T_CUT - 0.1) { // directs the crane from the edge
      place(hero, 4.95, 0, -0.55, -0.45); const wv = Math.sin(ts * 6); p = { armR: [2.4 + wv * 0.25, -0.2, 0], elbowR: 0.3, armL: [1.2, 0.5, 0], elbowL: 0.8, head: [-0.3, 0.15, 0] }; f = { eyes: 'open', mouth: talk(ts, ts > 22.6 && ts < 24.5) };
      if (ts > T_LAND) { p = { armR: [0.75, 0.55, 0], elbowR: 1.5, armL: [0.2, 0.2, 0], head: [0, -0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_PRESS) { // on the roof in the pit: cut the hatch, weld the ribs
      const ry = B0.y + BUS.roof1; mask.visible = ts > T_RIBS - 0.2;
      if (ts < T_RIBS - 0.2) { const ang = seg(ts, T_CUT, 28.5) * Math.PI * 2; place(hero, B0.x + BUS.HX + 0.75, ry, B0.z + 0.55, -0.35); grinder.visible = ts < 28.5; grinder.userData.disc.rotation.y = ts * 60;
        p = { legR: [0.15, 0.1], legL: [0.85, 0.1], kneeR: 1.9, kneeL: 1.4, hipY: -0.52, spine: [0.55, 0, 0], armR: [1.0 + Math.sin(ang) * 0.15, 0.15 + Math.cos(ang) * 0.1, 0], elbowR: 0.5, armL: [0.9, -0.1, 0], elbowL: 0.6, head: [0.35, -0.1, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
        if (ts > 28.5) { const k = smooth(seg(ts, 28.5, 28.8)); p = { ...p, armR: [2.6 * k + 0.6, 0.2, 0], armL: [2.6 * k + 0.6, 0.2, 0], elbowR: 0.4, elbowL: 0.4, spine: [0.55 * (1 - k), 0, 0], head: [0.3 * (1 - k) - 0.3 * k, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
      else { const ribI = Math.min(6, Math.floor(seg(ts, T_RIBS, 30.6) * 7)); const rx = BUS.ribs[ribI]; place(hero, B0.x + clamp(rx - 0.45, -3.2, 2.0), ry, B0.z + 0.35, 0.5); torch.visible = true;
        p = { legR: [0.1, 0.1], legL: [0.7, 0.1], kneeR: 1.6, kneeL: 1.2, hipY: -0.42, spine: [0.45, 0, 0], armR: [1.2, -0.1, 0], elbowR: 0.6, armL: [0.9, 0.1, 0], elbowL: 0.8, head: [0.3, 0.2, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
    } else if (ts < T_FILL0 - 0.3) { // stands on the roof next to the new shaft: thumbs up
      place(hero, B0.x + BUS.HX + 1.0, B0.y + BUS.roof1 + 0.16, B0.z + 0.35, 0.1); p = { armR: [0.75, 0.55, 0], elbowR: 1.5, armL: [0.1, 0.2, 0], head: [-0.2, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_GRASS0) { // shovels soil in from the edge
      place(hero, -4.9, 0, -0.55, 0.9); heroShovel.visible = true; const sw = Math.sin((ts - T_FILL0) * 6); p = { spine: [0.35 + sw * 0.15, 0, 0], armR: [0.9 + sw * 0.4, 0.1, 0], elbowR: 0.5, armL: [0.7 + sw * 0.4, -0.1, 0], elbowL: 0.6, kneeR: 0.3, kneeL: 0.3, hipY: -0.06, legR: [0.2, 0.05], legL: [0.3, 0.05] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    } else if (ts < T_NOTHING) { // pushes the turf roll
      const rx = rollAt(ts); place(hero, rx - 0.75, 0, -1.45, Math.PI / 2 - 0.35); const w = walkPose(ts * 9, 0.35); p = { ...w, spine: [0.55, 0, 0], armR: [1.5, 0.1, 0], armL: [1.5, 0.1, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.3, -0.5, 0] }; f = { eyes: 'open', mouth: 'grin', brow: null };
    } else { // "as if nothing happened"
      place(hero, 0.9, 0, -1.0, 0.0); const k = smooth(seg(ts, T_NOTHING, 35.95)); p = { armR: [0.7 * k, 1.1 * k, 0], armL: [0.7 * k, 1.1 * k, 0], elbowR: 0.3, elbowL: 0.3, head: [0, 0, 0.15 * k] }; f = { eyes: ts > 36.2 && ts < 36.4 ? 'closed' : 'happy', mouth: 'grin' };
    }
    hero.pose(p); hero.setFace(f);
  }
  const rollAt = (ts) => lerp(PX0 + 0.3, PX1 - 0.1, smooth(seg(ts, T_GRASS0, T_GRASS1)));

  function neighbours(t, ts) {
    for (const n of [n1, n2]) n.group.visible = !(ts >= T_JUNK && ts < T_YARD);
    mug.visible = ts < T_STORM;
    const side = (n, sg) => { const P0 = sg < 0 ? N1P : N2P; place(n, P0.x, 0, P0.z, sg < 0 ? 0.85 : 1.05); };
    const pose = (n, sg, i) => { let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0], head: [0, 0, 0] }, f = { eyes: 'half', mouth: 'flat', brow: null }; side(n, sg);
      if (n === n1) { p.armL = [1.0, 0.15, 0]; p.elbowL = 1.6; }
      if (t < T_TEASE) { const sh = Math.sin(t * 22 + i) * 0.08 * smooth(seg(t, 1.3, 1.6)); p = { ...p, spine: [-0.2 + sh, 0, 0], head: [-0.3 + sh, 0, sh], armR: [0.5, 0.3, 0], elbowR: 1.9 }; if (n === n2) p.armL = [0.5, 0.3, 0], p.elbowL = 1.9; f = t > 1.3 ? { eyes: 'squeeze', mouth: 'grin', brow: null } : { eyes: 'open', mouth: 'smile' }; if (t > 1.3 && t < 2.2 && n === n1) { p.armR = [1.5, 0.1, 0]; p.elbowR = 0.1; } }
      else if (ts < T_CRANE) {
        if (n === n1 && ts > 9.35 && ts < 12.3) { const tk = ts < 11.2; p.armR = [1.45, 0.25, -0.3]; p.elbowR = 0.15; p.head = [0, 0.35, 0]; f = { eyes: 'open', mouth: talk(ts, tk), brow: 'angry' }; }
        if (n === n2 && ts > 12.3 && ts < 14.0) { p.armL = [0.9, 0.2, 0]; p.elbowL = 1.9; p.armR = [1.0, 0.4, 0.3]; p.elbowR = 0.6; p.head = [0, -0.3, 0]; f = { eyes: 'half', mouth: talk(ts, ts < 13.8), brow: 'angry' }; }
        if (n === n2 && ts >= 14.0 && ts < 15.3) { p.armR = [1.6, 0.15, 0]; p.elbowR = 2.2; p.spine = [-0.1, 0, 0]; p.head = [-0.15 + Math.sin(ts * 20) * 0.04, 0, 0.12]; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
        if (n === n1 && ts >= 13.44 && ts < 15.3) { f = { eyes: 'squeeze', mouth: 'grin' }; p.spine = [-0.2 + Math.sin(ts * 22) * 0.06, 0, 0]; }
        if (ts > T_NEXT && ts < T_CRANE) { f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      } else if (ts < T_STORM) {
        if (ts > T_CONF - 0.1 && ts < 27.2 || ts > 35.6 && ts < 36.9) { const sc = Math.sin(ts * 12 + i) * 0.2; p = { ...p, armR: [2.7, 0.5, 0], elbowR: 1.9 + sc, head: [0, 0, 0.25 * (i ? -1 : 1)] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; }
        else f = { eyes: 'open', mouth: 'o', brow: 'up' };
      }
      return [p, f]; };
    [[n1, -1, 0], [n2, 1, 1]].forEach(([n, sg, i]) => { let [p, f] = pose(n, sg, i);
      if (ts >= T_STORM) { // wind, run to the hatch and knock
        const hx = PIT.x + BUS.HX, hz = PIT.z; const dst = i ? V3(hx + 0.8, 0, hz + 0.5) : V3(hx - 0.8, 0, hz + 0.5); const P0 = i ? N2P : N1P;
        const u = smooth(seg(ts, T_RUN, T_KNOCK - 0.2)); const pos = P0.clone().lerp(dst, u); const ry = u > 0 && u < 1 ? Math.atan2(dst.x - P0.x, dst.z - P0.z) * 0.7 : 0.95;
        place(n, pos.x, 0, pos.z, ry); const g = gust(ts);
        if (u <= 0) { p = { armR: [2.5, 0.6, 0], armL: [2.5, 0.6, 0], elbowR: 1.4, elbowL: 1.4, spine: [0.25 * g, 0, 0.12 * g * (i ? -1 : 1)], head: [0.2, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
        else if (u < 1) { p = { ...walkPose(ts * 14, 0.7, 1), armR: [2.6, 0.6, 0], armL: [2.6, 0.6, 0], elbowR: 1.4, elbowL: 1.4 }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
        else { const kn = Math.abs(Math.sin((ts - T_KNOCK) * 9 + i * 1.3)); p = { legR: [1.5, 0.15], legL: [0.2, 0.15], kneeR: 2.6, kneeL: 1.9, hipY: -0.55, spine: [0.45, 0, 0], armR: [1.0 + kn * 0.6, -0.15, 0], elbowR: 0.9 - kn * 0.5, armL: [0.6, 0.3, 0], elbowL: 1.4, head: [0.35, 0, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; n.group.rotation.y = i ? -0.55 : 0.55; } }
      n.pose(p); n.setFace(f); });
  }

  function crew(t, ts) {
    dealer.group.visible = ts >= T_JUNK && ts < T_YARD; place(dealer, JX + 1.5, 0, -1.45, -0.55);
    { let p = { armR: [0.15, 0.1, 0], armL: [0.3, 0.2, 0], elbowL: 1.8, head: [0, -0.4, 0] }, f = { eyes: 'half', mouth: 'smile', brow: 'flat' };
      if (ts > 6.3 && ts < 7.2) { p.armL = [1.2, 0.1, 0]; p.elbowL = 0.5; p.armR = [1.0, 0.1, 0]; p.elbowR = 0.9; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > 7.3 && ts < 8.2) { const k = smooth(seg(ts, 7.3, 7.5)); const sh = Math.sin((ts - 7.5) * 16) * 0.12 * smooth(seg(ts, 7.5, 7.6)); p.armR = [1.25 * k + sh, 0.0, 0]; p.elbowR = 0.3; f = { eyes: 'happy', mouth: 'grin' }; }
      dealer.pose(p); dealer.setFace(f); }
    const dig = ts > T_WORK - 0.1 && ts < T_CRANE; const dt = digTopAt(ts);
    workers.forEach((w, i) => { w.group.visible = dig; if (!dig) return; const sw = Math.sin((ts - 18.9) * 6 + i * 2); place(w, i ? -1.3 : -3.3, dt, i ? -0.85 : -1.1, i ? -0.2 : 0.35);
      let p = { spine: [0.35 + sw * 0.15, 0, 0], armR: [0.9 + sw * 0.4, 0.1, 0], elbowR: 0.5, armL: [0.7 + sw * 0.4, -0.1, 0], elbowL: 0.6, kneeR: 0.3, kneeL: 0.3, hipY: -0.06, legR: [0.2, 0.05], legL: [0.3, 0.05] }, f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
      if (ts < T_DIG0) { place(w, i ? -2.2 : -3.6, 0, i ? -1.6 : -0.95, i ? 0.2 : -0.7); p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: 'smile' }; if (i === 0 && ts > 18.3 && ts < 19.0) { p.armL = [1.3, 0.05, 0]; p.elbowL = 0.4; f = { eyes: 'happy', mouth: 'grin' }; } }
      w.pose(p); w.setFace(f); });
  }

  return {
    render(t) {
      const ts = stateT(t); const st = storm(ts), lt = lightning(ts), g = gust(ts);
      const tease = t >= T_TEASE && t < T_JUNK;
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5a9ee0).lerp(new THREE.Color(0x0a0c12), st); skyMat.uniforms.hor.value.setHex(0xdbe8f0).lerp(new THREE.Color(0x1e232c), st); skyMat.uniforms.storm.value = st; skyMat.uniforms.time.value = t;
      scene.fog.color.copy(skyMat.uniforms.hor.value); scene.fog.near = lerp(45, 18, st); scene.fog.far = lerp(200, 70, st);
      sun.intensity = lerp(2.5, 0.35, st) + lt * 3; hemi.intensity = lerp(1.15, 0.4, st) + lt * 1.5; hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0x5a6a90), st); bolt.intensity = lt * 6;
      const underground = cam.position.y < 0 || camAt(t)[1][1] < 0.2;
      pitFill.intensity = underground ? lerp(1.4, 0.4, st) : 0;
      // ---- bus ----
      const bs = busState(ts); bus.position.copy(bs.p); bus.rotation.set(0, 0, bs.rz); bus.updateMatrixWorld(true);
      BU.price.visible = ts < T_YARD && ts >= T_JUNK;
      const cozyOn = ts >= T_COZY - 0.3; BU.cozy.visible = cozyOn; BU.inM.map = BU.inTex[cozyOn ? 1 : 0]; BU.floorM.map = cozyOn ? BU.lamT : BU.floorOld;
      BU.near.visible = !(cozyOn && underground); BU.front.visible = true;
      const plugOff = ts > 28.5; BU.plug.visible = !plugOff || ts < T_CUT; if (ts > 28.5 && ts < 29.1) { BU.plug.visible = true; const k = seg(ts, 28.5, 29.1); BU.plug.position.set(BUS.HX + k * 1.2, (BUS.roof0 + BUS.roof1) / 2 + Math.sin(k * Math.PI) * 1.2 + k * 0.3, k * 0.6); BU.plug.rotation.set(k * 3, 0, k * 2); } else { BU.plug.position.set(BUS.HX, (BUS.roof0 + BUS.roof1) / 2, 0); BU.plug.rotation.set(0, 0, 0); }
      if (ts > 29.1 && ts < 30.8) BU.plug.visible = false;
      { const a = seg(ts, T_CUT, 28.5) * 4; BU.cuts.forEach((c, k) => { const fr = clamp(a - k); c.visible = ts > T_CUT && ts < 28.55 && fr > 0; c.scale.x = Math.max(0.001, fr * BUS.HS); }); BU.cutM.color.setHex(0xffa030).lerp(new THREE.Color(0xffe0a0), 0.5 + 0.5 * Math.sin(ts * 40)); }
      BU.hatch.visible = ts > T_PRESS - 0.25; BU.hatch.position.y = -(1 - smooth(seg(ts, T_PRESS - 0.25, T_PRESS + 0.15))) * 1.3;
      BU.ribs.forEach((r, i) => { const t0 = T_RIBS + i * 0.22; r.visible = ts > t0 - 0.35; const k = easeOutBack(seg(ts, t0 - 0.35, t0), 1.4); r.position.y = (1 - k) * 2.6; });
      const ribGlow = ts > 31.6 && ts < 32.4 ? 0.5 + 0.5 * Math.sin(ts * 14) : 0; BU.ribs.forEach((r) => r.children.forEach((m) => { if (m.material.emissive) { m.material.emissive.setHex(0x2a8a2a); m.material.emissiveIntensity = ribGlow * 0.8; } }));
      // lid: closed; opens a crack at the very end
      BU.lid.rotation.x = ts > 46.8 ? -smooth(seg(ts, 46.8, 47.3)) * 0.5 : (ts > T_KNOCK && ts < 46.6 ? Math.abs(Math.sin(ts * 9)) * 0.02 : 0);
      // bumper falls off
      if (ts > T_EZDIT && ts < T_LIFT) { const k = seg(ts, T_EZDIT, T_EZDIT + 0.35); bumperW.position.set(BUS.hx + 0.06 + k * 0.25, lerp(0.6, 0.12, easeIn(k)), 0); bumperW.rotation.set(k * 0.3, 0, -k * 1.3); }
      else { bumperW.position.set(BUS.hx + 0.06, 0.6, 0); bumperW.rotation.set(0, 0, 0); }
      bumperW.visible = !(ts > T_CRANE && ts < T_COZY) || true;
      // exhaust puff
      puffs.forEach((p, i) => { const t0 = 13.0 + i * 0.08; const u = seg(ts, t0, t0 + 0.9); p.visible = u > 0 && u < 1 && ts < 14.5; if (!p.visible) return; p.position.set(bs.p.x + BUS.x0 - 0.2 - u * 1.2 - i * 0.1, 0.4 + u * 0.9 + i * 0.05, bs.p.z + 0.9); p.scale.setScalar(0.4 + u * 1.6); p.material.opacity = 0.75 * (1 - u); });
      // landing dust (hook + crane landing)
      dust.forEach((d, i) => { const a = i / dust.length * Math.PI * 2; let u = -1, base = null; if (t < 1.0) { u = seg(t, 0.03, 1.0); base = PARK; } else if (ts > T_LAND - 0.02 && ts < T_LAND + 1.0) { u = seg(ts, T_LAND - 0.02, T_LAND + 1.0); base = V3(0, PY, PIT.z); }
        d.visible = u > 0 && u < 1; if (!d.visible) return; const r = 3.0 + easeOut(u) * 2.2; d.position.set(base.x + Math.cos(a) * r * 1.1, base.y + 0.2 + u * 0.5, base.z + Math.sin(a) * 1.6); d.scale.setScalar(0.6 + u * 1.4); d.material.opacity = 0.7 * (1 - u); });
      // ---- pit ----
      const dt = digTopAt(ts); setBox(digFill, PX0, PX1, PY, dt, PZ0, 0); pitCap.visible = ts < T_DIG0; pitGrass.visible = ts < T_DIG0;
      const fk = ts < T_FILL0 ? 0 : smooth(seg(ts, T_FILL0, T_FILL1)); const roofW = PY + BUS.roof1 + 0.18; const fy = lerp(roofW, -0.02, fk); const showF = fk > 0;
      if (showF) { const FZ = underground && cozyOn ? -0.42 : 0; setBox(bf[0], PX0, SHX0, roofW, fy, PZ0, FZ); setBox(bf[1], SHX1, PX1, roofW, fy, PZ0, FZ); setBox(bf[2], SHX0, SHX1, roofW, fy, PZ0, SHZ0); setBox(bf[3], PX0, PX1, PY, roofW, PZ0, PZ0 + 0.35); } else bf.forEach((m) => (m.visible = false));
      const gk = ts < T_GRASS0 ? 0 : seg(ts, T_GRASS0, T_GRASS1); const rx = rollAt(ts); turf.visible = gk > 0; if (turf.visible) { turf.position.set(PX0, 0.0, (PZ0 + 0) / 2); turf.scale.set(Math.max(0.01, rx - PX0), 1, -PZ0); }
      roll.visible = ts > T_GRASS0 - 0.3 && ts < T_GRASS1 + 0.1; roll.position.set(rx, 0.26 * (1 - gk * 0.5), PZ0 / 2); roll.rotation.z = -(rx - PX0) / 0.28; roll.scale.set(1 - gk * 0.45, 1 - gk * 0.45, 1);
      pile.visible = ts > T_DIG0 && ts < T_FILL1 + 0.2; { const k = ts < T_FILL0 ? smooth(seg(ts, T_DIG0, T_DIG1)) : 1 - smooth(seg(ts, T_FILL0, T_FILL1)); pile.scale.set(1.3 * Math.max(0.05, k), 0.85 * Math.max(0.05, k), 0.85 * Math.max(0.05, k)); }
      // ---- excavator ----
      exc.visible = (ts > T_NEXT && ts < T_CRANE) || (ts > T_FILL0 - 0.4 && ts < T_FILL1 + 0.3); const EU = exc.userData; EU.dirtIn.visible = false;
      if (exc.visible) { if (ts < T_DIG0) EU.setPose(0, 2.6, 0.2, 0.4);
        else if (ts < T_CRANE && ts < T_DIG1 + 0.2) { const cyc = ((ts - T_DIG0) / 1.2) % 1; const depth = digTopAt(ts) - 1.4 + 0.3; let sl = 0, fwd = 3.4, up = depth, cu = 0; if (cyc < 0.3) { const k = smooth(cyc / 0.3); fwd = lerp(4.6, 3.2, k); up = depth; cu = k * 1.2; } else if (cyc < 0.55) { const k = smooth((cyc - 0.3) / 0.25); up = lerp(depth, 0.8, k); sl = -1.0 * k; fwd = 3.6; cu = 1.2; EU.dirtIn.visible = true; } else if (cyc < 0.75) { sl = -1.0; up = 0.8; fwd = 3.6; cu = lerp(1.2, -0.4, smooth((cyc - 0.55) / 0.2)); EU.dirtIn.visible = cyc < 0.62; } else { const k = smooth((cyc - 0.75) / 0.25); sl = -1.0 * (1 - k); up = lerp(0.8, depth, k); fwd = lerp(3.6, 4.6, k); }
          if (cyc > 0.3 && cyc < 0.62) EU.dirtIn.visible = true; EU.setPose(sl, fwd, up, cu); }
        else if (ts < T_CRANE) EU.setPose(0, 2.6, 0.2, 0.4);
        else { const k = seg(ts, T_FILL0 - 0.4, T_FILL1); const cyc = (k * 2.2) % 1; EU.setPose(-1.0 + smooth(clamp(cyc * 2)) * 1.0, 4.0, 0.6, cyc > 0.5 ? -0.5 : 1.2); EU.dirtIn.visible = cyc < 0.6; } }
      // clods falling during digging / backfill
      { let n = 0; const fillPhase = ts > T_FILL0 - 0.2 && ts < T_FILL1; const digPhase = ts > T_DIG0 && ts < T_DIG1; for (let i = 0; i < 60; i++) { let vis = false; if (fillPhase) { const u = ((ts - T_FILL0) * 1.6 + hash(i * 1.3)) % 1; tmp.set(-3.8 + hash(i * 2.1) * 7.6, lerp(1.6, fy, u * u), -2.8 + hash(i * 3.3) * 2.3); vis = true; } else if (digPhase && i < 20) { exc.updateMatrixWorld(true); EU.bucket.getWorldPosition(tmp); const u = ((ts * 2.5 + hash(i)) % 1); tmp.add(V3((hash(i * 4) - 0.5) * 0.5, -u * 1.5, (hash(i * 6) - 0.5) * 0.5)); vis = EU.dirtIn.visible; } m4.compose(tmp, qq.setFromEuler(new THREE.Euler(i, i * 2, 0)), vis ? V3(1, 1, 1) : V3(0, 0, 0)); clods.setMatrixAt(i, m4); } clods.instanceMatrix.needsUpdate = true; clods.visible = fillPhase || digPhase; }
      // ---- crane ----
      crane.visible = ts > T_CRANE - 0.1 && ts < T_CUT - 0.3; if (crane.visible) { const anchors = [[-2.9, -1.0], [-2.9, 1.0], [2.3, -1.0], [2.3, 1.0]].map(([x, z]) => bus.localToWorld(V3(x, BUS.roof1 + 0.02, z))); const hookW = bs.p.clone().add(V3(-0.3, BUS.roof1 + 2.3, 0)); const lifting = ts < T_LAND + 0.6; const tipW = (lifting ? hookW.clone() : PIT.clone().add(V3(-0.3, BUS.roof1 + 2.3, 0))).add(V3(0, 2.6, 0)); if (!lifting) hookW.y += smooth(seg(ts, T_LAND + 0.6, T_LAND + 1.4)) * 1.5; crane.userData.aim(tipW, hookW, lifting ? anchors : []); }
      // ---- sparks ----
      { let used = 0; const hW = bus.localToWorld(V3(BUS.HX, BUS.roof1 + 0.02, 0)); sparkLight.intensity = 0;
        if (ts > T_CUT && ts < 28.5) { const a = seg(ts, T_CUT, 28.5) * 4; const sd = Math.floor(a), fr = a - sd; const hs = BUS.HS / 2; const pts = [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs], [-hs, -hs]]; const pp = V3(lerp(pts[sd][0], pts[sd + 1][0], fr), 0, lerp(pts[sd][1], pts[sd + 1][1], fr)); const o = hW.clone().add(pp); used = sparkAt(o, ts, T_CUT, 28.5, 0, 80); sparkLight.position.copy(o).add(V3(0, 0.3, 0.3)); sparkLight.intensity = 3 + Math.sin(ts * 50) * 1; }
        if (ts > T_RIBS && ts < 30.8) { const i = Math.min(6, Math.floor(seg(ts, T_RIBS, 30.6) * 7)); const o = bus.localToWorld(V3(BUS.ribs[i], BUS.roof1 + 0.08, BUS.W / 2 + 0.15)); used = sparkAt(o, ts, T_RIBS, 30.8, 0, 70, 0.7); sparkLight.position.copy(o).add(V3(0, 0.3, 0.3)); sparkLight.intensity = 4 + Math.sin(ts * 60) * 2; }
        for (let i = used; i < 120; i++) { m4.makeScale(0, 0, 0); sparks.setMatrixAt(i, m4); } sparks.instanceMatrix.needsUpdate = true; sparks.visible = used > 0; }
      // ---- cozy lights / tv ----
      const lightOn = ts > T_LIGHT - 0.05 ? (ts < T_LIGHT + 0.25 ? (Math.sin(ts * 60) > 0 ? 1 : 0.2) : 1) : (tease ? 1 : 0);
      BU.lampM.emissiveIntensity = lightOn * 2.2; BU.bulbMats.forEach((m, i) => (m.emissiveIntensity = lightOn * (1.6 + Math.sin(t * 4 + i) * 0.6)));
      cozyA.intensity = cozyOn ? lerp(0.4, 5.0, lightOn) : 0; cozyB.intensity = cozyA.intensity; cozyA.position.copy(bus.localToWorld(V3(-2.0, 2.3, 0.3))); cozyB.position.copy(bus.localToWorld(V3(1.2, 2.3, 0.3)));
      const tvOn = ts > T_TV - 0.05 || tease; const flick = 0.75 + 0.25 * Math.sin(t * 13) * Math.sin(t * 7.3); BU.screen.color.setHex(tvOn ? 0x4a8adf : 0x111111); if (tvOn) BU.screen.color.offsetHSL(Math.sin(t * 2) * 0.08, 0, (flick - 0.75) * 0.4);
      tvLight.intensity = tvOn && cozyOn ? 2.5 * flick : 0; tvLight.position.copy(bus.localToWorld(V3(1.6, 1.8, -0.1))); BU.led.material.color.setHex(ts > T_CONSOLE - 0.05 || tease ? 0x2a8aff : 0x111111);
      // ---- characters ----
      heroUpdate(t, ts); neighbours(t, ts); crew(t, ts);
      if (pad.visible) { hero.group.updateMatrixWorld(true); const a = hero.hands[0].getWorldPosition(new THREE.Vector3()), b = hero.hands[1].getWorldPosition(new THREE.Vector3()); pad.position.copy(a).add(b).multiplyScalar(0.5).add(V3(0, 0.02, 0.02)); pad.rotation.set(-0.5, hero.group.rotation.y, 0); }
      // cash handoffs
      cash.visible = false; { const hand = (ch, i) => { ch.group.updateMatrixWorld(true); return ch.hands[i].getWorldPosition(new THREE.Vector3()); };
        if (ts > 5.8 && ts < 7.0) { cash.visible = true; const k = smooth(seg(ts, 6.35, 6.6)); cash.position.lerpVectors(hand(hero, 0), hand(dealer, 1), k).add(V3(0, 0.02, 0.03)); cash.rotation.set(0, 0.5, 0); }
        if (ts > 18.1 && ts < 18.95) { cash.visible = true; const k = smooth(seg(ts, 18.4, 18.62)); cash.position.lerpVectors(hand(hero, 0), hand(workers[0], 0), k).add(V3(0, 0.02, 0.03)); cash.rotation.set(0, 0.9, 0); } }
      // ---- storm FX: trees, flyers, leaves, roof of the neighbour's house ----
      trees.forEach((tr, i) => { tr.userData.crown.rotation.z = -g * (0.18 + 0.06 * Math.sin(t * 5 + i)); tr.userData.crown.position.x = g * 0.3; });
      { const rf = house1.userData.roof; const k = seg(ts, 42.5, 43.9); if (k > 0) { rf.position.set(easeIn(k) * 14, 3.0 + easeOut(k) * 7 + Math.sin(k * 7) * 0.5, k * 3); rf.rotation.set(k * 0.8, k * 0.5, -k * 2.2); } else { rf.position.set(0, 3.0, 0); rf.rotation.set(0, 0, 0); } }
      flyers.forEach((f, i) => { const t0 = 42.3 + i * 0.55; const u = seg(ts, t0, t0 + 2.2); f.visible = st > 0.2 && u < 1 && ts > t0; if (!f.visible) return; f.position.set(-12 + u * 26, 0.6 + Math.sin(u * 3 + i) * 1.2 + u * 2 + i * 0.5, -4 - i * 2.2); f.rotation.set(u * 9 + i, u * 6, u * 4); });
      leaves.visible = st > 0.05; if (leaves.visible) { for (let i = 0; i < 90; i++) { const u = (t * (0.5 + hash(i) * 0.4) + hash(i * 3)) % 1; m4.compose(tmp.set(-14 + u * 28, 0.2 + hash(i * 5) * 4 + Math.sin(t * 3 + i) * 0.4, -0.3 - hash(i * 7) * 9), qq.setFromEuler(new THREE.Euler(t * 5 + i, t * 3 + i, i)), V3(1, 1, 1)); leaves.setMatrixAt(i, m4); } leaves.instanceMatrix.needsUpdate = true; }
      // ---- rain ----
      rain.visible = st > 0.01; rain.material.opacity = 0.42 * st;
      if (rain.visible) { const [, cpos] = camAt(t); for (let i = 0; i < NR; i++) { const [a, b, c] = rainSeed[i]; const x = cpos[0] - 7 + a * 14, z = -8 + b * 7.9, y = 9 - ((c * 11 + t * 15) % 11); const yy = y < 0.4 ? -50 : y; rp[i * 6] = x; rp[i * 6 + 1] = yy; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x - 0.12 - g * 0.15; rp[i * 6 + 4] = yy - 0.38; rp[i * 6 + 5] = z; } rainG.attributes.position.needsUpdate = true; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const cozyK = cozyOn && underground ? 1 : 0;
      grade.uniforms.tint.value.set(1 - st * 0.1 + cozyK * 0.03, 1 - st * 0.04, 1 + st * 0.1 - cozyK * 0.03);
      grade.uniforms.flash.value = lt * 0.55 + Math.max(0, 1 - t / 0.12) * 0.4;
      grade.uniforms.fade.value = ts > T_NEXT - 0.15 && ts < 17.2 ? Math.max(0, 1 - Math.abs(ts - 16.9) / 0.22) * 0.85 : 0;
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (t < 0.6 ? wobble(t, 0.02, 9, 7) * 0.06 : 0) + (ts > T_LAND && ts < T_LAND + 0.6 ? wobble(ts, T_LAND, 9, 7) * 0.05 : 0) + (ts > T_EZDIT && ts < T_EZDIT + 0.4 ? wobble(ts, T_EZDIT + 0.3, 10, 9) * 0.02 : 0) + lt * 0.03 + g * Math.sin(t * 31) * 0.006;
      cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      const hatchTopW = PIT.clone().add(V3(BUS.HX, BUS.shaftTop + 0.1, 0));
      hud.draw(t, cam, { hero, n1, n2, dealer, workers, cash, JX, busPos: bs.p.clone(), digTop: dt, storm: st, rollX: rx, craneTip: crane.userData.tip.getWorldPosition(new THREE.Vector3()), hatchW: bus.localToWorld(V3(BUS.HX, BUS.roof1, 0)), ribW: bus.localToWorld(V3(BUS.ribs[4], BUS.roof1 + 0.2, BUS.W / 2 + 0.2)), hatchTopW });
    },
  };
}
