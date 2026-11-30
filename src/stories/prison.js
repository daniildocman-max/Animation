// «Пожизненный срок» — cutaway prison escape, smooth 3D characters, detailed textures. 9:16, 30 fps.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { PrisonHUD } from './prison_hud.js';

export const DURATION = 45.6;
const DBG = new URLSearchParams(location.search).get('cam')?.split(',').map(Number); // debug close-up camera
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- layout ----------
const CX = -40;                 // courtroom
const BX = 60;                  // beach
const XC = -2.7, TX0 = -3.1, TX1 = -2.3; // tunnel centre-line (side-section plane) and its x extent
const CELL = [-5.6, -1.0], OFF = [-13.0, -5.9], NB = [-0.7, 2.8];
const ZW = -2.4, ZWB = -3.2;   // back wall inner / outer face
const HCEIL = 3.2;
// tunnel (y,z rectangles) — union carved from back wall + ground for x in [TX0, TX1]
const T = [
  { y: [0.08, 0.82], z: [-2.56, -2.4] },
  { y: [-2.3, 0.82], z: [-3.05, -2.55] },
  { y: [-2.3, -1.6], z: [-7.9, -3.04] },
  { y: [-2.3, 0.0], z: [-8.6, -7.89] },
];
// tip path for the digging (centre points)
const PATH = [[0.45, -2.8], [-1.95, -2.8], [-1.95, -8.25], [0.05, -8.25]];
const SEGL = [2.4, 5.45, 2.0]; const PATHL = SEGL.reduce((a, b) => a + b, 0);
function tipAt(p) { let s = clamp(p) * PATHL; for (let i = 0; i < 3; i++) { if (s <= SEGL[i] || i === 2) { const k = clamp(s / SEGL[i]); return { seg: i, k, y: lerp(PATH[i][0], PATH[i + 1][0], k), z: lerp(PATH[i][1], PATH[i + 1][1], k) }; } s -= SEGL[i]; } }

// key times (voice-over)
const T_NIGHT1 = 12.02, T_BOOK = 15.7, T_POSTER = 18.44, T_GUARD = 20.44, T_YEARS = 22.44, T_SIDE = 26.1, T_DONE = 31.74, T_SAFE = 32.84, T_STORM = 37.62, T_MORNING = 40.44, T_BEACH = 42.72;

const sm = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
const metal = (color, r = 0.35) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0.75 });
const texM = (t, rep = 1, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.85, ...extra }); if (t.bump) { m.bumpMap = t.bump; m.bumpScale = extra.bumpScale ?? 1.2; } return m; };
const RB = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

// world-space UV box (seamless tiling across neighbouring blocks); colorFn gives vertex colours
function worldBox(x0, x1, y0, y1, z0, z1, mat, scale = 2, colorFn = null, vScale = null) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = colorFn ? new Float32Array(p.count * 3) : null; const vs = vScale ?? scale;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / vs); else uv.setXY(i, x / scale, y / vs);
    if (cols) { const c = colorFn(x, y, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; } }
  if (cols) g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m;
}

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.025 }, sat: { value: 1.08 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, vec3(0.92,0.95,1.0), flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const SX = XC + 18; // side-section camera x
const CK = [
  [0.0, [CX + 0.2, 1.75, 6.4], [CX - 0.3, 1.25, -1.0], 38],
  [1.6, [CX + 0.35, 1.7, 5.6], [CX - 0.2, 1.25, -1.0], 38],
  [2.2, [CX + 1.0, 1.6, 3.9], [CX + 0.6, 1.35, -0.6], 38],
  [3.8, [CX + 0.95, 1.6, 3.6], [CX + 0.6, 1.35, -0.6], 38],
  [5.2, [CX + 0.9, 1.65, 3.3], [CX + 0.65, 1.4, -0.6], 38],
  [6.3, [CX + 0.9, 1.65, 3.2], [CX + 0.65, 1.4, -0.6], 38],
  [7.0, [-8.7, 1.5, 4.7], [-8.7, 1.2, -1.0], 38, 'whip'],
  [8.0, [-8.75, 1.5, 4.4], [-8.75, 1.2, -1.0], 38],
  [8.6, [-9.2, 1.75, 4.6], [-9.2, 1.05, -1.4], 38],
  [10.4, [-9.35, 1.6, 3.6], [-9.35, 0.95, -1.4], 38],
  [11.6, [-9.45, 1.35, 2.4], [-9.45, 0.9, -1.4], 38],
  [12.6, [-3.3, 1.55, 5.0], [-3.3, 1.15, -1.4], 38, 'whip'],
  [14.2, [-2.9, 1.2, 3.3], [-2.75, 0.75, -2.0], 38],
  [15.5, [-2.85, 1.05, 2.6], [-2.72, 0.6, -2.2], 38],
  [16.3, [-1.5, 1.4, 0.75], [-1.6, 0.85, -1.05], 38],
  [18.2, [-1.52, 1.35, 0.6], [-1.6, 0.84, -1.05], 38],
  [19.0, [-2.45, 1.25, 2.6], [-2.6, 0.95, -2.2], 38],
  [20.3, [-2.5, 1.3, 2.9], [-2.6, 0.95, -2.2], 38],
  [21.0, [-3.4, 1.55, 5.6], [-3.4, 1.2, -1.2], 38],
  [22.3, [-3.4, 1.55, 5.4], [-3.4, 1.2, -1.2], 38],
  [26.0, [-3.3, 1.6, 4.6], [-3.3, 1.2, -1.2], 38],
  [26.6, [SX, -0.7, -5.15], [XC, -0.8, -5.15], 38, 'whip'],
  [29.8, [SX - 2, -0.75, -5.3], [XC, -0.85, -5.3], 38],
  [32.6, [XC + 11, -0.4, -7.2], [XC, -0.6, -7.4], 38],
  [33.4, [-10.9, 1.5, 3.9], [-12.0, 0.85, -1.6], 38, 'whip'],
  [37.3, [-11.1, 1.4, 3.2], [-12.0, 0.8, -1.7], 38],
  [38.0, [XC + 12, -0.6, -4.6], [XC, -0.9, -4.6], 38, 'whip'],
  [39.2, [XC + 12, -0.8, -6.6], [XC, -0.9, -6.6], 38],
  [40.2, [XC + 12, 0.4, -9.6], [XC, 0.3, -9.6], 38],
  [41.0, [-2.9, 1.5, 4.6], [-2.85, 1.05, -1.5], 38, 'whip'],
  [42.5, [-2.85, 1.3, 3.4], [-2.75, 0.85, -1.8], 38],
  [43.3, [BX + 2.4, 1.6, 2.6], [BX + 0.05, 0.75, -0.25], 38, 'whip'],
  [45.6, [BX + 2.0, 1.45, 2.1], [BX + 0.05, 0.75, -0.25], 38],
];
function camAt(t) {
  if (t <= CK[0][0]) return CK[0];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const sideView = (t) => (t > 26.35 && t < 32.95) || (t > 37.8 && t < 40.7);

export async function init(renderer, W, H, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 40, 180);
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);
  const L = new THREE.Group(), R = new THREE.Group(); scene.add(L, R); // left/right of the side-section plane
  const put = (o, x) => { (x < XC ? L : R).add(o); return o; };

  // ---------- textures ----------
  const tBrick = TX.brick(1), tCell = TX.cellWall(2), tConc = TX.concrete(3), tFloor = TX.concrete(13, '#7a776f'), tPark = TX.planks(4, undefined, true), tOffW = TX.officeWall(5), tPanel = TX.woodPanel(6);
  const tSoil = TX.soil(7), tGrass = TX.grass(8), tGravel = TX.gravel(9), tSand = TX.sand(10), tPlank = TX.planks(12, ['#9a6a3e', '#8a5a32', '#a87444']);
  const brickM = texM(tBrick, 1, { bumpScale: 2 }), cellM = texM(tCell, 1, { bumpScale: 1 }), concM = texM(tConc, 1, { bumpScale: 1.5 }), floorM = texM(tFloor, 1, { bumpScale: 1.5 });
  const parkM = texM(tPark, 1, { bumpScale: 0.8, roughness: 0.55 }), offWM = texM(tOffW), panelM = texM(tPanel, 1, { roughness: 0.6 }), plankM = texM(tPlank, 1, { bumpScale: 0.8 });
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = texM(tGrass), gravelM = texM(tGravel, 1, { bumpScale: 2 }), sandM = texM(tSand, 1, { bumpScale: 1.2 });
  const depthCol = (x, y) => { const k = clamp(-y / 6); const c = new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x9a6a48), k); return c; };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xdbe8f0) }, storm: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float storm; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); float cl = fbm(vP.xz/(vP.y+0.25)*2.0); c = mix(c, mix(vec3(1.0), vec3(0.12,0.13,0.16), storm), smoothstep(0.55,0.8,cl)*smoothstep(0.0,0.3,vP.y)*(0.55+storm*0.4)); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(-12, 16, 14); sun.target.position.set(-4, 0, -3); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 20, top: 14, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5); fill.position.set(8, 4, 20); scene.add(fill);
  const sideFill = new THREE.DirectionalLight(0xfff0e0, 0); sideFill.position.set(30, 8, 4); sideFill.target.position.set(XC, -1, -5); scene.add(sideFill, sideFill.target);
  const cellLamp = new THREE.PointLight(0xffd8a0, 4, 7, 1.4); cellLamp.position.set(-3.3, 2.9, -1.0); scene.add(cellLamp);
  const offLamp = new THREE.PointLight(0xffd090, 5, 9, 1.4); offLamp.position.set(-9.4, 2.9, -1.0); scene.add(offLamp);
  const deskLamp = new THREE.PointLight(0xfff0c0, 0, 3.5, 1.5); deskLamp.position.set(-10.3, 1.25, -1.6); scene.add(deskLamp);
  const safeLight = new THREE.PointLight(0xffe0a0, 0, 4, 1.4); safeLight.position.set(-12.0, 0.85, -1.15); scene.add(safeLight);
  const moonSpot = new THREE.SpotLight(0x8fb0ff, 0, 12, 0.6, 0.6, 1.2); moonSpot.position.set(-4.6, 3.0, -2.2); moonSpot.target.position.set(-3.0, 0, -0.6); scene.add(moonSpot, moonSpot.target);
  const candle = new THREE.PointLight(0xffa850, 0, 3.0, 1.5); scene.add(candle);
  const tunnelLight = new THREE.PointLight(0xffb060, 0, 3.5, 1.6); scene.add(tunnelLight);
  const alarm = new THREE.PointLight(0xff2a2a, 0, 9, 1.4); alarm.position.set(-2.0, 2.7, -0.3); scene.add(alarm);
  const bolt = new THREE.DirectionalLight(0xcfe0ff, 0); bolt.position.set(10, 20, -10); scene.add(bolt);
  const courtLight = new THREE.PointLight(0xffe0b0, 6, 12, 1.3); courtLight.position.set(CX, 3.3, 0.5); scene.add(courtLight);
  const courtFill = new THREE.PointLight(0xffe8c8, 3, 8, 1.4); courtFill.position.set(CX + 1.5, 2.0, 2.0); scene.add(courtFill);

  // ---------- carved blocks ----------
  const carve = (x0, x1, y0, y1, z0, z1, mat, scale, colFn, vScale) => {
    const xs = [x0, x1, ...[TX0, XC, TX1].filter((v) => v > x0 && v < x1)].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1], mx = (a + b) / 2; const inT = mx > TX0 && mx < TX1;
      if (!inT) { put(worldBox(a, b, y0, y1, z0, z1, mat, scale, colFn, vScale), mx); continue; }
      const ys = [...new Set([y0, y1, ...T.flatMap((h) => h.y).filter((v) => v > y0 && v < y1)])].sort((p, q) => p - q);
      const zs = [...new Set([z0, z1, ...T.flatMap((h) => h.z).filter((v) => v > z0 && v < z1)])].sort((p, q) => p - q);
      for (let yi = 0; yi < ys.length - 1; yi++) for (let zi = 0; zi < zs.length - 1; zi++) { const my = (ys[yi] + ys[yi + 1]) / 2, mz = (zs[zi] + zs[zi + 1]) / 2;
        if (T.some((h) => my > h.y[0] && my < h.y[1] && mz > h.z[0] && mz < h.z[1])) continue;
        put(worldBox(a, b, ys[yi], ys[yi + 1], zs[zi], zs[zi + 1], mat, scale, colFn, vScale), mx); } }
  };
  // ground (section face at z = 0)
  carve(-34, 44, -7, -0.3, -16, 0, soilM, 2.4, depthCol);
  carve(-34, -13.3, -0.3, 0, -3.2, 0, soilM, 2.4, depthCol); carve(3.1, 44, -0.3, 0, -3.2, 0, soilM, 2.4, depthCol);
  carve(-34, 44, -0.3, 0, -16, -3.2, soilM, 2.4, depthCol);
  { const linM = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 1 }); for (const h of T) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.01, h.y[1] - h.y[0], h.z[1] - h.z[0]), linM); m.position.set(TX0 + 0.006, (h.y[0] + h.y[1]) / 2, (h.z[0] + h.z[1]) / 2); put(m, TX0 + 0.01); } }
  { const sh = new THREE.Mesh(new THREE.PlaneGeometry(TX1 - TX0, 3.12), new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 1 })); sh.position.set(XC, -0.74, -3.048); put(sh, XC - 0.01); } // dark back of the shaft seen through the hole
  // yard gravel (inside the perimeter) and grass outside
  const skin = (x0, x1, z0, z1, m, sc) => carve(x0, x1, 0, 0.025, z0, z1, m, sc);
  skin(-34, 44, -6.1, -3.2, gravelM, 2.5); skin(-34, -13.3, -3.2, 0, gravelM, 2.5); skin(3.1, 44, -3.2, 0, gravelM, 2.5);
  // grass outside the wall: leave a patch over the exit that disappears when the tunnel breaks through
  const gS = [[-34, TX0], [TX1, 44]]; for (const [a, b] of gS) skin(a, b, -40, -6.6, grassM, 3);
  skin(TX0, TX1, -40, -8.6, grassM, 3); skin(TX0, TX1, -7.89, -6.6, grassM, 3);
  const exitPatch = [worldBox(TX0, XC, 0, 0.025, -8.6, -7.89, grassM, 3), worldBox(XC, TX1, 0, 0.025, -8.6, -7.89, grassM, 3)]; put(exitPatch[0], TX0 + 0.1); put(exitPatch[1], TX1 - 0.1);
  // far grass field & hills, trees
  const far = new THREE.Mesh(new THREE.PlaneGeometry(600, 400), new THREE.MeshStandardMaterial({ map: (() => { const t = tGrass.map.clone(); t.repeat.set(120, 80); t.needsUpdate = true; return t; })(), roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.set(0, 0.0, -220); scene.add(far);
  for (let i = 0; i < 8; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(40 + hash(i) * 20, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), sm(new THREE.Color(0x6f9a55).offsetHSL(0, -0.1, (hash(i * 3) - 0.5) * 0.08))); hl.position.set(-150 + i * 45, -8, -170 - hash(i * 5) * 50); hl.scale.y = 0.4; scene.add(hl); }
  const leafMats = [];
  const treeAt = (x, z, h, seed) => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * h / 4, 0.22 * h / 4, h * 0.6, 10), sm(0x5b3b24)); tr.position.y = h * 0.3; tr.castShadow = true; g.add(tr); const r = rng(seed); for (let k = 0; k < 5; k++) { const s = h * (0.22 + r() * 0.12); const lm = sm(new THREE.Color(0x4f7d3a).offsetHSL(0, 0, (r() - 0.5) * 0.08), { flatShading: true }); lm.userData.v = (r() - 0.5) * 0.08; leafMats.push(lm); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), lm); b.position.set((r() - 0.5) * h * 0.35, h * (0.6 + r() * 0.28), (r() - 0.5) * h * 0.25); b.castShadow = true; g.add(b); } g.position.set(x, 0, z); put(g, x); return g; };
  [[-22, -11, 6], [-12, -13, 7], [-4, -12, 5.5], [8, -12.5, 6.5], [16, -11, 6], [24, -13, 7]].forEach(([x, z, h], i) => treeAt(x, z, h, 30 + i));

  // ---------- prison building ----------
  // floor slabs
  carve(-13.3, 3.1, -0.3, 0, -2.4, 0, concM, 2.4);
  const floorTop = (x0, x1, m, sc) => put(worldBox(x0, x1, 0, 0.015, -2.4, 0, m, sc), (x0 + x1) / 2);
  floorTop(OFF[0], OFF[1], parkM, 2.0); floorTop(CELL[0], XC, floorM, 2.4); floorTop(XC, CELL[1], floorM, 2.4); floorTop(NB[0], NB[1], floorM, 2.4);
  // back wall (outer, carved by the tunnel): cell part painted, office part wallpaper, outside face brick
  carve(-13.3, 3.1, -0.3, 3.5, ZWB, ZW, brickM, 2.0);
  const wallFace = (x0, x1, m) => { const a = worldBox(x0, Math.min(x1, XC), 0, HCEIL, ZW, ZW + 0.012, m, HCEIL, null, HCEIL); const b = x1 > XC ? worldBox(Math.max(x0, XC), x1, 0, HCEIL, ZW, ZW + 0.012, m, HCEIL, null, HCEIL) : null; if (x0 < XC) put(a, x0); if (b) put(b, x1); };
  // cell back wall face has a hole cut for the tunnel opening (A); build face around it
  const cellFace = (x0, x1, y0, y1) => { const ok = (a, b) => b - a > 1e-3; const segs = [[x0, Math.min(x1, XC)], [Math.max(x0, XC), x1]]; for (const [a, b] of segs) if (ok(a, b)) put(worldBox(a, b, y0, y1, ZW, ZW + 0.012, cellM, HCEIL, null, HCEIL), (a + b) / 2); };
  cellFace(CELL[0], TX0, 0, HCEIL); cellFace(TX1, CELL[1], 0, HCEIL); cellFace(TX0, TX1, 0, 0.08); cellFace(TX0, TX1, 0.82, HCEIL);
  wallFace(NB[0], NB[1], cellM); wallFace(OFF[0], OFF[1], offWM);
  // side & divider walls
  const wall = (x0, x1, m, faceM = null) => { put(worldBox(x0, x1, -0.3, 3.5, ZW, 0, m, 2.0), (x0 + x1) / 2); };
  wall(-13.3, -13.0, brickM); wall(-5.9, -5.6, concM); wall(-1.0, -0.7, concM); wall(2.8, 3.1, brickM);
  // face finishes on the side walls (inner faces)
  const sideFace = (x, dir, m) => { const b = worldBox(x, x + dir * 0.012, 0, HCEIL, ZW, 0, m, HCEIL, null, HCEIL); put(b, x); };
  sideFace(-13.0, 1, offWM); sideFace(-5.9, -1, offWM); sideFace(-5.6, 1, cellM); sideFace(-1.0, -1, cellM); sideFace(-0.7, 1, cellM); sideFace(2.8, -1, cellM);
  // ceiling + roof
  carve(-13.3, 3.1, HCEIL, 3.5, ZWB, 0, concM, 2.4);
  carve(-13.6, 3.4, 3.5, 3.65, ZWB - 0.2, 0.0, sm(0x5a5652, { roughness: 0.9 }), 2.4);
  // perimeter wall with barbed wire + watchtower
  carve(-34, 44, -1.3, 4.6, -6.6, -6.1, brickM, 2.0);
  const wireM = metal(0x5a5a5a, 0.5);
  for (const yy of [4.75, 5.0]) { for (const [a, b] of [[-34, XC], [XC, 44]]) { const pts = []; for (let i = 0; i <= (b - a) * 10; i++) { const x = a + i / 10; const ang = i * 0.9; pts.push(V3(x, yy + Math.sin(ang) * 0.12, -6.35 + Math.cos(ang) * 0.12)); } const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.008, 4), wireM); put(c, (a + b) / 2); } }
  for (let x = -34; x <= 44; x += 2.5) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), wireM); p.position.set(x, 4.85, -6.35); put(p, x); }
  const tower = new THREE.Group(); { const legM = sm(0x5a4a3a); for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.5, 0.18), legM); l.position.set(dx, 3.25, dz); tower.add(l); } const cab = new THREE.Mesh(RB(2.2, 1.6, 2.2, 0.05), texM(tPlank)); cab.position.y = 7.2; tower.add(cab); const win = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.5, 1.6), new THREE.MeshStandardMaterial({ color: 0x223040, emissive: 0xffd080, emissiveIntensity: 0 })); win.position.y = 7.4; tower.add(win); tower.userData.win = win; const roof = new THREE.Mesh(new THREE.ConeGeometry(1.8, 0.9, 4), sm(0x3a3a3a)); roof.position.y = 8.45; roof.rotation.y = Math.PI / 4; tower.add(roof); tower.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  tower.position.set(9, 0, -7.8); put(tower, 9);
  const searchSpot = new THREE.SpotLight(0xfff2d0, 0, 40, 0.18, 0.5, 1); searchSpot.position.set(9, 7.6, -7.0); scene.add(searchSpot, searchSpot.target);

  // ---------- cell interior ----------
  const cellG = new THREE.Group(); scene.add(cellG);
  const addC = (o, x) => put(o, x);
  // bars across the front of the cell (+ sliding door)
  const barM = metal(0x3a3c40, 0.45);
  const bars = []; for (let x = CELL[0] + 0.12; x < CELL[1] - 0.05; x += 0.2) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, HCEIL, 10), barM); b.position.set(x, HCEIL / 2, -0.04); b.castShadow = true; addC(b, x); bars.push(b); }
  const barRails = []; for (const y of [0.12, 1.1, 2.2, HCEIL - 0.08]) { for (const [a, b] of [[CELL[0], XC], [XC, CELL[1]]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.05, 0.04), barM); r.position.set((a + b) / 2, y, -0.04); addC(r, (a + b) / 2); barRails.push(r); } }
  const doorBars = bars.filter((b) => b.position.x > -2.45 && b.position.x < -1.25);
  // bed
  const bed = new THREE.Group(); { const fr = new THREE.Mesh(RB(2.0, 0.08, 0.85, 0.02), metal(0x4a4e52, 0.5)); fr.position.y = 0.42; bed.add(fr); for (const [dx, dz] of [[-0.95, -0.38], [0.95, -0.38], [-0.95, 0.38], [0.95, 0.38]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), metal(0x4a4e52, 0.5)); l.position.set(dx, 0.21, dz); bed.add(l); }
    const mat = new THREE.Mesh(RB(1.95, 0.12, 0.8, 0.05), sm(0x8a8a7a, { roughness: 0.95 })); mat.position.y = 0.52; bed.add(mat); const blanket = new THREE.Mesh(RB(1.3, 0.06, 0.84, 0.03), texM({ map: TX.stripes(5, '#5a6a8a', '#3a4a6a') })); blanket.position.set(0.3, 0.6, 0); bed.add(blanket); const pillow = new THREE.Mesh(RB(0.45, 0.12, 0.6, 0.06), sm(0xe8e2d0)); pillow.position.set(-0.7, 0.63, 0); bed.add(pillow); }
  bed.position.set(-4.6, 0, -1.95); bed.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); addC(bed, -4.6);
  // high window with bars + moonlight glow
  // window view: one painted texture per season (spring, summer, autumn, winter)
  const seasonTex = [0, 1, 2, 3].map((si) => canvasTex(512, 340, (g, w, h) => {
    const sky = [['#9fd4ff', '#e4f4ff'], ['#5aa8f0', '#cfe8ff'], ['#9ab0c8', '#e6dccc'], ['#b8c4d4', '#eef2f6']][si];
    const gr = g.createLinearGradient(0, 0, 0, h * 0.7); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = ['#7fbf5a', '#5f9a3c', '#b08a4a', '#f4f6fa'][si]; g.beginPath(); g.moveTo(0, h * 0.75); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.72 + Math.sin(x * 0.02) * 10); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#8a7a6a'; g.fillRect(0, h * 0.62, w, h * 0.06); g.fillStyle = si === 3 ? '#ffffff' : '#9a8a7a'; g.fillRect(0, h * 0.6, w, h * 0.025); // outer wall + snow cap
    const tree = (x, y, sc) => { g.strokeStyle = '#4a3020'; g.lineWidth = 12 * sc; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 110 * sc); g.stroke(); g.lineWidth = 6 * sc; for (const [dx, dy] of [[-40, -150], [40, -150], [0, -175]]) { g.beginPath(); g.moveTo(x, y - 80 * sc); g.lineTo(x + dx * sc, y + dy * sc); g.stroke(); }
      const cols = [['#8fd06a', '#ffc0d8', '#ffffff'], ['#3f8a35', '#4f9a3c', '#2f7a2f'], ['#e8902a', '#d8602a', '#f0b83a'], null][si];
      if (cols) for (let k = 0; k < 26; k++) { g.fillStyle = cols[k % 3]; g.beginPath(); g.arc(x + (Math.sin(k * 7.3) * 65) * sc, y - (150 + Math.cos(k * 3.1) * 45) * sc, (16 + (k % 4) * 5) * sc, 0, 7); g.fill(); }
      else { g.strokeStyle = '#ffffff'; g.lineWidth = 4 * sc; for (const [dx, dy] of [[-40, -150], [40, -150], [0, -175]]) { g.beginPath(); g.moveTo(x + dx * sc * 0.5, y + (dy * 0.5 - 40) * sc); g.lineTo(x + dx * sc, y + dy * sc); g.stroke(); } } };
    tree(150, h * 0.9, 1.1); tree(390, h * 0.95, 0.85);
    if (si === 2) { g.fillStyle = '#e8902a'; for (let k = 0; k < 14; k++) { g.save(); g.translate((k * 97) % w, (k * 53) % (h * 0.7)); g.rotate(k); g.beginPath(); g.ellipse(0, 0, 7, 4, 0, 0, 7); g.fill(); g.restore(); } }
    if (si === 3) { g.fillStyle = '#ffffff'; for (let k = 0; k < 90; k++) { g.beginPath(); g.arc((k * 137) % w, (k * 71) % h, 2 + (k % 3), 0, 7); g.fill(); } }
    if (si === 0) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(300, 60, 50, 18, 0, 0, 7); g.ellipse(340, 50, 40, 20, 0, 0, 7); g.fill(); }
    if (si === 1) { g.fillStyle = '#fff2a0'; g.beginPath(); g.arc(440, 60, 30, 0, 7); g.fill(); }
  }));
  const winG = new THREE.Group(); { const fr = new THREE.Mesh(RB(1.05, 0.72, 0.08, 0.02), concM); winG.add(fr); const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.6), new THREE.MeshBasicMaterial({ map: seasonTex[1], toneMapped: false })); gl.position.z = 0.045; winG.add(gl); winG.userData.gl = gl; for (let i = -3; i <= 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.62, 8), barM); b.position.set(i * 0.13, 0, 0.07); winG.add(b); } const sill = new THREE.Mesh(RB(1.12, 0.05, 0.14, 0.01), concM); sill.position.set(0, -0.38, 0.05); winG.add(sill); }
  winG.position.set(-4.5, 2.35, ZW + 0.02); addC(winG, -4.5);
  // tally marks + scratched «ПОДПИШИСЬ» (texture we redraw as years pass)
  const tallyC = document.createElement('canvas'); tallyC.width = 1024; tallyC.height = 512; const tallyT = new THREE.CanvasTexture(tallyC); tallyT.colorSpace = THREE.SRGBColorSpace;
  const drawTally = (n) => { const g = tallyC.getContext('2d'); g.clearRect(0, 0, 1024, 512); g.strokeStyle = 'rgba(40,35,30,0.85)'; g.lineCap = 'round'; g.lineWidth = 7; const r = rng(5);
    for (let i = 0; i < n; i++) { const grp = Math.floor(i / 5), k = i % 5; const gx = 40 + (grp % 9) * 105, gy = 40 + Math.floor(grp / 9) * 110; if (k < 4) { g.beginPath(); g.moveTo(gx + k * 18 + (r() - 0.5) * 4, gy); g.lineTo(gx + k * 18 + (r() - 0.5) * 6, gy + 80); g.stroke(); } else { g.beginPath(); g.moveTo(gx - 8, gy + 70); g.lineTo(gx + 74, gy + 10); g.stroke(); } }
    g.font = '800 62px Mont'; g.fillStyle = 'rgba(50,45,40,0.7)'; g.save(); g.translate(560, 470); g.rotate(-0.05); g.fillText('ПОДПИШИСЬ', -10, 0); g.restore(); tallyT.needsUpdate = true; };
  drawTally(3);
  const tally = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: tallyT, transparent: true, roughness: 0.9 })); tally.position.set(-4.65, 1.3, ZW + 0.02); tally.scale.setScalar(0.9); addC(tally, -4.65);
  // poster (tropical beach), hinged at its top edge
  const posterT = canvasTex(512, 720, (g, w, h) => { const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#ff9a5a'); sky.addColorStop(1, '#ffd890'); g.fillStyle = sky; g.fillRect(0, 0, w, h * 0.6); g.fillStyle = '#ffef9a'; g.beginPath(); g.arc(w * 0.62, h * 0.42, 70, 0, 7); g.fill(); const sea = g.createLinearGradient(0, h * 0.55, 0, h * 0.78); sea.addColorStop(0, '#2aa6c8'); sea.addColorStop(1, '#3ad0c0'); g.fillStyle = sea; g.fillRect(0, h * 0.55, w, h * 0.25); g.fillStyle = '#f2d38a'; g.fillRect(0, h * 0.78, w, h * 0.22);
    g.strokeStyle = '#3a2412'; g.lineWidth = 16; g.beginPath(); g.moveTo(100, h * 0.86); g.quadraticCurveTo(80, h * 0.5, 150, h * 0.3); g.stroke(); g.fillStyle = '#2f7a3a'; for (let k = 0; k < 6; k++) { g.save(); g.translate(150, h * 0.3); g.rotate(-2.6 + k * 0.75); g.beginPath(); g.ellipse(70, 0, 80, 18, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = '#fff'; g.font = '800 58px Mont'; g.textAlign = 'center'; g.fillText('МЕКСИКА', w / 2, 90); g.font = '800 30px Mont'; g.fillText('ТЁПЛОЕ МОРЕ', w / 2, 132);
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20); const r = rng(9); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(80,60,40,${r() * 0.12})`; g.fillRect(r() * w, r() * h, 3, 3); } });
  const posterPivot = new THREE.Group(); posterPivot.position.set(XC, 1.48, ZW + 0.03); addC(posterPivot, XC - 0.01);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.42), new THREE.MeshStandardMaterial({ map: posterT, roughness: 0.6, side: THREE.DoubleSide })); poster.position.y = -0.71; poster.castShadow = true; posterPivot.add(poster);
  const pins = [-0.44, 0.44].map((x) => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), sm(0xc0392b)); p.position.set(x, -0.03, 0.01); posterPivot.add(p); return p; });
  // hole decal growing on the wall before the real opening exists
  const holeDecal = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x120c08 })); holeDecal.scale.y = 0.95; holeDecal.position.set(XC, 0.45, ZW + 0.016); addC(holeDecal, XC - 0.01);
  const wallPlug = [worldBox(TX0, XC, 0.08, 0.82, -2.56, ZW + 0.012, cellM, HCEIL, null, HCEIL), worldBox(XC, TX1, 0.08, 0.82, -2.56, ZW + 0.012, cellM, HCEIL, null, HCEIL)]; put(wallPlug[0], TX0 + 0.1); put(wallPlug[1], TX1 - 0.1);
  // rubble pile at the hole
  const rubble = new THREE.Group(); for (let i = 0; i < 22; i++) { const s = 0.025 + hash(i) * 0.05; const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), sm(0xb8b0a0, { flatShading: true })); m.position.set(XC + (hash(i * 3) - 0.5) * 0.7, s * 0.6, ZW + 0.1 + hash(i * 5) * 0.25); rubble.add(m); } addC(rubble, XC - 0.01);
  // table, stool, shelf with books, sink, toilet
  const table = new THREE.Group(); { const top = new THREE.Mesh(RB(0.7, 0.05, 0.5, 0.015), texM(tPlank)); top.position.y = 0.74; table.add(top); for (const [dx, dz] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.04), metal(0x4a4e52)); l.position.set(dx, 0.36, dz); table.add(l); } } table.position.set(-1.55, 0, -1.05); table.traverse((o) => { if (o.isMesh) o.castShadow = true; }); addC(table, -1.55);
  const stool = new THREE.Group(); { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20), texM(tPlank)); s.position.y = 0.45; stool.add(s); for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6), metal(0x4a4e52)); l.position.set(Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12); stool.add(l); } } stool.position.set(-1.45, 0, -1.65); addC(stool, -1.45);
  const shelf = new THREE.Group(); { const b = new THREE.Mesh(RB(0.85, 0.035, 0.24, 0.01), texM(tPlank)); shelf.add(b); const bc = [0x8a2a2a, 0x2a4a7a, 0x3a6a3a, 0x7a5a2a, 0x5a2a5a, 0xa0803a]; let x = -0.38; for (let i = 0; i < 9; i++) { const w = 0.04 + hash(i) * 0.03, h = 0.2 + hash(i * 3) * 0.08; const bk = new THREE.Mesh(RB(w, h, 0.17, 0.008), sm(bc[i % 6], { roughness: 0.7 })); bk.position.set(x + w / 2, h / 2 + 0.02, 0); bk.rotation.z = i === 8 ? -0.3 : 0; shelf.add(bk); x += w + 0.008; } }
  shelf.position.set(-1.55, 1.7, ZW + 0.13); addC(shelf, -1.55);
  const sink = new THREE.Mesh(RB(0.4, 0.15, 0.35, 0.05), sm(0xe8e8e2, { roughness: 0.3 })); sink.position.set(-5.4, 0.85, -0.8); addC(sink, -5.4);
  const toilet = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.4, 20), sm(0xe8e8e2, { roughness: 0.3 })); b.position.y = 0.2; toilet.add(b); const tk = new THREE.Mesh(RB(0.38, 0.32, 0.16, 0.03), sm(0xe8e8e2, { roughness: 0.3 })); tk.position.set(0, 0.55, -0.18); toilet.add(tk); } toilet.position.set(-5.25, 0, -0.35); toilet.rotation.y = Math.PI / 2; addC(toilet, -5.25);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd080, emissiveIntensity: 2 })); bulb.position.set(-3.3, 2.95, -1.0); addC(bulb, -3.3);
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 6), sm(0x222222)); wire.position.set(-3.3, 3.08, -1.0); addC(wire, -3.3);
  const alarmLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff0000, emissiveIntensity: 0 })); alarmLamp.position.set(-1.25, 2.85, -0.25); addC(alarmLamp, -1.25);
  // neighbour cell: sleeping inmate silhouette + stuff
  { const b2 = bed.clone(); b2.position.set(1.0, 0, -1.95); put(b2, 1.0); const t2 = table.clone(); t2.position.set(2.3, 0, -1.0); put(t2, 2.3); for (let x = NB[0] + 0.12; x < NB[1] - 0.05; x += 0.2) { const b = bars[0].clone(); b.position.x = x; put(b, x); } }

  // book with a hidden cavity (lies on the table)
  const BK = { L: 0.38, W: 0.27, back: 0.012, solid: 0.022, cut: 0.05 }; const BKY = BK.back + BK.solid; // cavity floor height
  const pageT = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(150,130,100,${0.15 + (y % 9 ? 0 : 0.15)})`; g.fillRect(0, y, w, 1); } });
  const pageM = new THREE.MeshStandardMaterial({ map: pageT, roughness: 0.9 }), cavM = new THREE.MeshStandardMaterial({ color: 0x4a3e30, roughness: 1 }), redM = sm(0x7a1f1f, { roughness: 0.6 });
  const book = new THREE.Group(); {
    const bc = new THREE.Mesh(RB(BK.L + 0.02, BK.back, BK.W + 0.015, 0.004), redM); bc.position.y = BK.back / 2; book.add(bc);
    const sp = new THREE.Mesh(RB(0.014, BKY + BK.cut + BK.back, BK.W + 0.015, 0.005), redM); sp.position.set(-BK.L / 2 - 0.007, (BKY + BK.cut + BK.back) / 2, 0); book.add(sp);
    const solid = new THREE.Mesh(new THREE.BoxGeometry(BK.L, BK.solid, BK.W), pageM); solid.position.y = BK.back + BK.solid / 2; book.add(solid);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(BK.L - 0.01, BK.W - 0.01), cavM); floor.rotation.x = -Math.PI / 2; floor.position.y = BKY + 0.0005; book.add(floor);
    // page block with a hammer-shaped hole (handle along +x, head across z at the +x end)
    const sh = new THREE.Shape(); sh.moveTo(-BK.L / 2, -BK.W / 2); sh.lineTo(BK.L / 2, -BK.W / 2); sh.lineTo(BK.L / 2, BK.W / 2); sh.lineTo(-BK.L / 2, BK.W / 2); sh.closePath();
    const hole = new THREE.Path(); const hx0 = -0.135, hx1 = 0.098, hr = 0.019, gx0 = 0.098, gx1 = 0.142, gr = 0.066;
    hole.moveTo(hx0, -hr); hole.lineTo(gx0, -hr); hole.lineTo(gx0, -gr); hole.lineTo(gx1, -gr); hole.lineTo(gx1, gr); hole.lineTo(gx0, gr); hole.lineTo(gx0, hr); hole.lineTo(hx0, hr); hole.closePath(); sh.holes.push(hole);
    const cg = new THREE.ExtrudeGeometry(sh, { depth: BK.cut, bevelEnabled: false }); cg.rotateX(-Math.PI / 2); cg.translate(0, BKY, 0);
    const cut = new THREE.Mesh(cg, [new THREE.MeshStandardMaterial({ color: 0xf2ead6, roughness: 0.9 }), pageM]); book.add(cut);
  }
  const coverPivot = new THREE.Group(); coverPivot.position.set(-BK.L / 2 - 0.007, BKY + BK.cut + BK.back / 2, 0); book.add(coverPivot); { const cov = new THREE.Mesh(RB(BK.L + 0.02, BK.back, BK.W + 0.015, 0.004), redM); cov.position.x = (BK.L + 0.02) / 2; coverPivot.add(cov); const tl = canvasTex(256, 192, (g, w, h) => { g.fillStyle = '#7a1f1f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8b04a'; g.lineWidth = 5; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#d8b04a'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.fillText('БИБЛИЯ', w / 2, 90); g.font = '800 18px Mont'; g.fillText('ПОДПИШИСЬ', w / 2, 140); }); const lab = new THREE.Mesh(new THREE.PlaneGeometry(BK.L - 0.02, BK.W - 0.02), new THREE.MeshStandardMaterial({ map: tl })); lab.rotation.x = -Math.PI / 2; lab.position.set((BK.L + 0.02) / 2, BK.back / 2 + 0.0008, 0); coverPivot.add(lab); }
  // hammer resting pose inside the cavity (book local): handle along +x, head across z
  const HAMMER_IN_BOOK = { pos: V3(-0.08, BKY + 0.019, 0), rot: new THREE.Euler(Math.PI / 2, 0, Math.PI / 2) };
  book.position.set(-1.6, 0.765, -1.02); book.rotation.y = 0.1; book.traverse((o) => { if (o.isMesh) o.castShadow = true; }); addC(book, -1.62);
  // rock hammer
  const makeHammer = () => { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.24, 10), sm(0x8a5a30)); h.position.y = -0.08; g.add(h); const hd = new THREE.Mesh(RB(0.11, 0.035, 0.035, 0.01), metal(0x9aa0a6, 0.3)); hd.position.y = -0.2; g.add(hd); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g; };
  const hammerHand = makeHammer(); const hammerWorld = makeHammer(); scene.add(hammerWorld);

  // ---------- warden office ----------
  const off = new THREE.Group(); scene.add(off);
  const desk = new THREE.Group(); { const top = new THREE.Mesh(RB(1.9, 0.06, 0.9, 0.02), texM(TX.planks(21, ['#5a3218', '#4a2a14', '#62381c']), 1, { roughness: 0.4 })); top.position.y = 0.78; desk.add(top); for (const sx of [-1, 1]) { const ped = new THREE.Mesh(RB(0.5, 0.75, 0.85, 0.02), sm(0x4a2a14, { roughness: 0.5 })); ped.position.set(sx * 0.68, 0.375, 0); desk.add(ped); for (let k = 0; k < 3; k++) { const kn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), metal(0xc9a13a)); kn.position.set(sx * 0.68, 0.15 + k * 0.23, 0.43); desk.add(kn); } } const front = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.6, 0.02), sm(0x4a2a14)); front.position.set(0, 0.45, 0.42); desk.add(front);
    const lamp = new THREE.Group(); const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.02, 16), metal(0xc9a13a)); lamp.add(lb); const ls = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.35, 8), metal(0xc9a13a)); ls.position.y = 0.17; lamp.add(ls); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.1, 20, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x1f6a3a, emissive: 0x0a3a1a, roughness: 0.3, side: THREE.DoubleSide })); sh.rotation.set(0, 0, Math.PI / 2); sh.position.set(0.06, 0.33, 0); lamp.add(sh); lamp.position.set(-0.75, 0.81, -0.2); desk.add(lamp);
    const calc = new THREE.Mesh(RB(0.26, 0.08, 0.3, 0.02), sm(0x3a3a3a)); calc.position.set(0.55, 0.85, 0.0); calc.rotation.x = -0.15; desk.add(calc); for (let k = 0; k < 12; k++) { const key = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10), sm(0xe8e0c8)); key.position.set(0.48 + (k % 4) * 0.045, 0.9, -0.05 + Math.floor(k / 4) * 0.055); desk.add(key); }
    const ledger = new THREE.Mesh(RB(0.35, 0.03, 0.26, 0.005), sm(0x2a3a5a)); ledger.position.set(-0.2, 0.825, 0.15); ledger.rotation.y = 0.2; desk.add(ledger); const nameT = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#2a1a0a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8b04a'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.fillText('НАЧАЛЬНИК', w / 2, 42); }); const np = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.06), [sm(0x2a1a0a), sm(0x2a1a0a), sm(0x2a1a0a), sm(0x2a1a0a), new THREE.MeshStandardMaterial({ map: nameT }), sm(0x2a1a0a)]); np.position.set(0.0, 0.85, 0.35); np.rotation.x = -0.3; desk.add(np);
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.03, 16), sm(0x8a8a8a, { roughness: 0.2, metalness: 0.4 })); ash.position.set(0.25, 0.825, -0.25); desk.add(ash); }
  desk.position.set(-9.5, 0, -1.55); desk.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); off.add(desk);
  const chair = new THREE.Group(); { const s = new THREE.Mesh(RB(0.55, 0.12, 0.5, 0.05), sm(0x5a1a14, { roughness: 0.5 })); s.position.y = 0.5; chair.add(s); const b = new THREE.Mesh(RB(0.55, 0.75, 0.1, 0.05), sm(0x5a1a14, { roughness: 0.5 })); b.position.set(0, 0.95, -0.22); chair.add(b); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8), metal(0x333333)); p.position.y = 0.22; chair.add(p); } chair.position.set(-9.5, 0, -2.13); off.add(chair);
  // safe
  const safe = new THREE.Group(); const safeM = sm(0x2f3a34, { roughness: 0.4, metalness: 0.5 }); { const body = new THREE.Mesh(RB(0.8, 1.05, 0.7, 0.03), safeM); body.position.y = 0.525; safe.add(body); const inner = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.9, 0.05), sm(0x1a1a1a)); inner.position.set(0, 0.53, 0.33); safe.add(inner); const sh1 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.02, 0.5), metal(0x777777)); sh1.position.set(0, 0.55, 0.12); safe.add(sh1); }
  const safeDoor = new THREE.Group(); safeDoor.position.set(-0.4, 0.525, 0.36); safe.add(safeDoor); { const d = new THREE.Mesh(RB(0.8, 1.02, 0.08, 0.02), safeM); d.position.x = 0.4; safeDoor.add(d); const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 24), metal(0xb0b4b8, 0.3)); dial.rotation.x = Math.PI / 2; dial.position.set(0.4, 0.12, 0.055); safeDoor.add(dial); safeDoor.userData.dial = dial; const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 8), metal(0xb0b4b8, 0.3)); hd.rotation.z = Math.PI / 2; hd.position.set(0.4, -0.12, 0.06); safeDoor.add(hd); const st = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#2f3a34'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8b04a'; g.font = '800 34px Mont'; g.textAlign = 'center'; g.fillText('СЕЙФ', w / 2, 44); }); const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshStandardMaterial({ map: st })); pl.position.set(0.4, 0.38, 0.045); safeDoor.add(pl); }
  safe.position.set(-12.35, 0, -1.85); safe.rotation.y = 0.35; safe.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); off.add(safe);
  // money: stacks on the desk + inside the safe
  const moneyT = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#6aa05a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#5a9050' : '#78ae66'; g.fillRect(0, i * h / 12, w, h / 12); } g.fillStyle = '#e8e0c0'; g.fillRect(w * 0.42, 0, w * 0.16, h); g.fillStyle = '#2a5a2a'; g.font = '800 22px Mont'; g.fillText('$', w * 0.18, h * 0.65); });
  const moneyM = new THREE.MeshStandardMaterial({ map: moneyT, roughness: 0.8 });
  const stackGeo = RB(0.16, 0.05, 0.075, 0.006);
  const deskMoney = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(stackGeo, moneyM.clone()); m.position.set(-9.5 + -0.35 + (i % 3) * 0.18, 0.83 + Math.floor(i / 3) * 0.052, -1.45 + (hash(i) - 0.5) * 0.04); m.rotation.y = (hash(i * 3) - 0.5) * 0.2; m.castShadow = true; off.add(m); deskMoney.push(m); }
  const safeMoney = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(stackGeo, moneyM); safe.add(m); m.position.set(-0.2 + (i % 3) * 0.18, i < 6 ? 0.6 + Math.floor(i / 3) * 0.052 : 0.15 + Math.floor((i - 6) / 3) * 0.052, 0.1); m.castShadow = true; safeMoney.push(m); }
  const flyMoney = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(stackGeo, moneyM); m.visible = false; scene.add(m); return m; });
  // decor: filing cabinet, portrait, clock, plant, window with blinds, coat rack
  { const fc = new THREE.Mesh(RB(0.5, 1.3, 0.55, 0.02), sm(0x6a7268, { metalness: 0.4, roughness: 0.5 })); fc.position.set(-6.4, 0.65, -2.05); off.add(fc); for (let k = 0; k < 3; k++) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.03), metal(0xc9a13a)); h.position.set(-6.4, 0.3 + k * 0.4, -1.76); off.add(h); }
    const pT = canvasTex(256, 320, (g, w, h) => { g.fillStyle = '#c8b890'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a2a1a'; g.beginPath(); g.ellipse(w / 2, h * 0.42, 60, 76, 0, 0, 7); g.fill(); g.fillRect(w / 2 - 90, h * 0.68, 180, 120); g.strokeStyle = '#d8b04a'; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18); }); const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7), new THREE.MeshStandardMaterial({ map: pT })); pic.position.set(-9.5, 2.25, ZW + 0.02); off.add(pic);
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 32), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f4f0e4'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#2a2a2a'; g.lineWidth = 6; g.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.fillStyle = '#2a2a2a'; g.fillRect(64 + Math.cos(a) * 50 - 2, 64 + Math.sin(a) * 50 - 2, 5, 5); } g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 28); g.moveTo(64, 64); g.lineTo(90, 70); g.stroke(); }) })); clock.rotation.x = Math.PI / 2; clock.position.set(-7.4, 2.4, ZW + 0.03); off.add(clock);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 16), sm(0xa0522d)); pot.position.set(-12.5, 0.15, -0.5); off.add(pot); for (let k = 0; k < 9; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6), sm(0x3a7a3a)); lf.scale.set(0.4, 1.4, 0.15); lf.position.set(-12.5 + Math.cos(k) * 0.1, 0.5 + hash(k) * 0.3, -0.5 + Math.sin(k) * 0.1); lf.rotation.set(Math.cos(k) * 0.5, k, Math.sin(k) * 0.5); off.add(lf); }
    const ow = new THREE.Group(); const wf = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 0.06), sm(0xe8e0cc)); ow.add(wf); const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.95), new THREE.MeshStandardMaterial({ color: 0x9ac8ff, emissive: 0x9ac8ff, emissiveIntensity: 0.5 })); gl.position.z = 0.035; ow.add(gl); ow.userData.gl = gl; for (let k = 0; k < 10; k++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.04, 0.01), sm(0xd8d0b8)); sl.position.set(0, 0.42 - k * 0.095, 0.05); sl.rotation.x = 0.5; ow.add(sl); } ow.position.set(-11.6, 1.9, ZW + 0.02); off.add(ow); off.userData.win = ow;
    const rack = new THREE.Group(); const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.8, 10), sm(0x3a2412)); rp.position.y = 0.9; rack.add(rp); const coat = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.6, 6, 12), sm(0x27344d)); coat.position.set(0.1, 1.25, 0); rack.add(coat); const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.1, 16), sm(0x27344d)); cap.position.set(0, 1.85, 0); rack.add(cap); rack.position.set(-6.7, 0, -0.6); off.add(rack);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshStandardMaterial({ map: canvasTex(512, 288, (g, w, h) => { g.fillStyle = '#7a1f22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8b04a'; g.lineWidth = 10; g.strokeRect(20, 20, w - 40, h - 40); g.lineWidth = 4; g.strokeRect(44, 44, w - 88, h - 88); for (let k = 0; k < 6; k++) { g.fillStyle = '#1f3a5a'; g.beginPath(); g.arc(w / 2, h / 2, 90 - k * 14, 0, 7); g.fill(); g.fillStyle = k % 2 ? '#d8b04a' : '#7a1f22'; g.beginPath(); g.arc(w / 2, h / 2, 82 - k * 14, 0, 7); g.fill(); } }), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-9.4, 0.02, -1.1); off.add(rug); }
  off.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // ---------- courtroom (separate set) ----------
  const court = new THREE.Group(); scene.add(court);
  { court.add(worldBox(CX - 5, CX + 5, -0.3, 0, -3.2, 0, plankM, 2.0)); court.add(worldBox(CX - 7, CX + 7, -4, -0.3, -3.4, 0, soilM, 2.4, depthCol)); court.add(worldBox(CX - 5, CX + 5, 0, 4.2, -3.4, -3.2, panelM, 2.6, null, 2.6)); court.add(worldBox(CX - 5.2, CX - 5, -0.3, 4.2, -3.4, 0, panelM, 2.6, null, 2.6)); court.add(worldBox(CX + 5, CX + 5.2, -0.3, 4.2, -3.4, 0, panelM, 2.6, null, 2.6)); court.add(worldBox(CX - 5.2, CX + 5.2, 4.2, 4.4, -3.4, 0, concM, 2.4));
    const bench = new THREE.Group(); const bf = new THREE.Mesh(RB(3.0, 1.25, 0.9, 0.03), texM(TX.planks(22, ['#5a3218', '#4a2a14']), 1, { roughness: 0.45 })); bf.position.y = 0.625; bench.add(bf); const bt = new THREE.Mesh(RB(3.2, 0.08, 1.0, 0.02), sm(0x3a2010, { roughness: 0.35 })); bt.position.y = 1.29; bench.add(bt);
    const plq = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#d8b04a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a1a'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#3a2412'; g.font = '800 72px Mont'; g.textAlign = 'center'; g.fillText('СУД', w / 2, 92); }); const pq = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshStandardMaterial({ map: plq, metalness: 0.5, roughness: 0.35 })); pq.position.set(0, 0.95, 0.455); bench.add(pq);
    const block = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.05, 20), sm(0x3a2010)); block.position.set(0.5, 1.355, -0.32); bench.add(block);
    bench.position.set(CX - 0.6, 0, -2.0); bench.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); court.add(bench);
    const emb = new THREE.Group(); const gold = metal(0xd8b04a, 0.3); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 10, 40), gold); emb.add(ring); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 8), gold); emb.add(pole); const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 8), gold); beam.rotation.z = Math.PI / 2; beam.position.y = 0.2; emb.add(beam); for (const sx of [-1, 1]) { const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.03, 16), gold); pan.position.set(sx * 0.28, -0.05, 0); emb.add(pan); } emb.position.set(CX - 0.6, 3.1, -3.15); court.add(emb);
    const rail = new THREE.Group(); const rt = new THREE.Mesh(RB(1.4, 0.07, 0.1, 0.02), sm(0x4a2a14, { roughness: 0.4 })); rt.position.y = 1.0; rail.add(rt); for (let k = 0; k < 7; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 10), sm(0x4a2a14, { roughness: 0.4 })); p.position.set(-0.65 + k * 0.217, 0.48, 0); rail.add(p); } rail.position.set(CX + 0.75, 0, -0.1); rail.rotation.y = -0.35; court.add(rail);
    for (const sx of [-1, 1]) { const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8), gold); fl.position.set(CX + sx * 2.6 - 0.6, 1.3, -2.9); court.add(fl); } }
  court.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const gavel = new THREE.Group(); { const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 16), sm(0x3a2010, { roughness: 0.35 })); hd.rotation.z = Math.PI / 2; hd.position.y = -0.2; gavel.add(hd); const hnd = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.24, 8), sm(0x3a2010)); hnd.position.y = -0.08; gavel.add(hnd); } gavel.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // ---------- beach (separate set) ----------
  const beach = new THREE.Group(); scene.add(beach);
  const LOUNGE = { A: 0.95, hip: V3(BX, 0.53, -0.3), seatTop: 0.415 };
  const seaMat = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, fog: false,
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float time; varying vec2 vW; void main(){ float d = clamp((-vW.y - 2.0)/40.0, 0.0, 1.0); vec3 c = mix(vec3(0.25,0.85,0.8), vec3(0.08,0.45,0.75), pow(d,0.6)); float w = sin(vW.x*1.3 + time*1.5 + sin(vW.y*0.7)) * sin(vW.y*2.1 - time*1.1); c += vec3(0.25)*smoothstep(0.75,1.0,w)*(1.0-d*0.7); float foam = smoothstep(0.35, 0.0, abs(-vW.y - 2.3 - sin(vW.x*0.8 + time*1.2)*0.25)); c = mix(c, vec3(1.0), foam*0.8); gl_FragColor = vec4(c,1.0); }` });
  { const sandG = worldBox(BX - 30, BX + 30, -0.4, 0, -2.2, 6, sandM, 3); beach.add(sandG); const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 300, 1, 1), seaMat); sea.rotation.x = -Math.PI / 2; sea.position.set(BX, -0.05, -152); beach.add(sea); scene.userData.sea = seaMat;
    const palm = (x, z, h, lean) => { const g = new THREE.Group(); let px = 0, py = 0; for (let k = 0; k < 9; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.13 - k * 0.008, 0.16 - k * 0.008, h / 9 + 0.02, 12), sm(k % 2 ? 0x8a6a44 : 0x7a5a38, { roughness: 0.9 })); px = Math.pow(k / 9, 2) * lean; s.position.set(px, py + h / 18, 0); s.rotation.z = -lean * 0.25 * k / 9; g.add(s); py += h / 9; } for (let k = 0; k < 8; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), sm(new THREE.Color(0x3a8a3a).offsetHSL(0, 0, (hash(k) - 0.5) * 0.1), { side: THREE.DoubleSide })); lf.scale.set(1.5, 0.06, 0.32); lf.geometry.translate(1, 0, 0); lf.position.set(px, py, 0); lf.rotation.set(0, k / 8 * Math.PI * 2, -0.45 - hash(k) * 0.3); g.add(lf); } for (let k = 0; k < 3; k++) { const cn = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), sm(0x5a3a1a)); cn.position.set(px + Math.cos(k * 2) * 0.12, py - 0.15, Math.sin(k * 2) * 0.12); g.add(cn); } g.position.set(x, 0, z); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); beach.add(g); };
    palm(BX - 1.6, -0.8, 4.6, 1.2); palm(BX + 2.4, -1.4, 5.2, -1.4); palm(BX - 4.5, 0.5, 4.0, 0.8);
    const lounger = new THREE.Group(); const strM = texM({ map: TX.stripes(8, '#ffffff', '#2a8ac8') }); const frM = sm(0xf2f2ee);
    { const A = LOUNGE.A, u = V3(0, Math.cos(A), -Math.sin(A)), bk = V3(0, -Math.sin(A), -Math.cos(A)); const hip = LOUNGE.hip.clone().sub(V3(BX, 0, 0));
      const fr = new THREE.Mesh(RB(0.7, 0.05, 1.95, 0.02), frM); fr.position.set(0, 0.3, 0.25); lounger.add(fr);
      const cu = new THREE.Mesh(RB(0.66, 0.07, 1.3, 0.03), strM); cu.position.set(0, LOUNGE.seatTop - 0.035, hip.z + 0.55); lounger.add(cu);
      const back = new THREE.Mesh(RB(0.66, 0.95, 0.07, 0.03), strM); back.position.copy(hip).addScaledVector(u, 0.47).addScaledVector(bk, 0.215); back.rotation.x = -A; lounger.add(back);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), frM); strut.position.set(0, 0.55, hip.z - 0.75); strut.rotation.x = 0.35; lounger.add(strut);
      for (const [dx, dz] of [[-0.3, -0.65], [0.3, -0.65], [-0.3, 1.15], [0.3, 1.15]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), frM); l.position.set(dx, 0.15, dz); lounger.add(l); } }
    lounger.position.set(BX, 0, 0.0); lounger.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); beach.add(lounger);
    const umb = new THREE.Group(); const up = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 8), sm(0xd8d0c0)); up.position.y = 1.2; umb.add(up); const can = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 16, 1, true), texM({ map: (() => { const t = TX.stripes(8, '#ff5a4a', '#ffffff'); t.rotation = Math.PI / 2; return t; })() }, 1, { side: THREE.DoubleSide })); can.position.y = 2.4; umb.add(can); umb.position.set(BX - 0.8, 0, -0.6); umb.rotation.z = 0.12; umb.traverse((o) => { if (o.isMesh) o.castShadow = true; }); beach.add(umb);
    const table2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24), sm(0xf2f2ee)); table2.position.set(BX + 0.65, 0.45, 0.2); beach.add(table2); const tl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8), sm(0xf2f2ee)); tl2.position.set(BX + 0.65, 0.22, 0.2); beach.add(tl2);
    for (let i = 0; i < 14; i++) { const sh = new THREE.Mesh(new THREE.SphereGeometry(0.03 + hash(i) * 0.03, 10, 6), sm(0xfff0e0)); sh.scale.y = 0.5; sh.position.set(BX - 3 + hash(i * 3) * 6, 0.01, 0.5 + hash(i * 7) * 3); beach.add(sh); }
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(14, 32), new THREE.MeshBasicMaterial({ color: 0xfff4c0, fog: false })); sunDisc.position.set(BX + 30, 60, -400); beach.add(sunDisc); }
  // mojito glass
  const mojito = new THREE.Group(); { const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.15, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xe0fff0, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide })); mojito.add(gl); const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.036, 0.11, 20), new THREE.MeshStandardMaterial({ color: 0xc8ffb0, transparent: true, opacity: 0.6, emissive: 0x2a5a1a, emissiveIntensity: 0.3 })); liq.position.y = -0.015; mojito.add(liq); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), sm(0x2f9a3a)); m.scale.set(1, 0.3, 0.6); m.position.set(Math.cos(k * 1.6) * 0.02, 0.03 + k * 0.01, Math.sin(k * 1.6) * 0.02); mojito.add(m); } const lime = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 16, 1, false, 0, Math.PI), sm(0x9adf3a)); lime.rotation.set(Math.PI / 2, 0, 0.3); lime.position.set(0.04, 0.07, 0); mojito.add(lime); const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 6), sm(0xff4a6a)); straw.position.set(0.01, 0.08, 0); straw.rotation.z = 0.25; mojito.add(straw); }
  scene.add(mojito);

  // ---------- characters ----------
  const stripeT = TX.stripes(7, '#ece6d6', '#2f2f36'); stripeT.repeat.set(1, 1);
  const mkHero = () => { const h = new Char3D({ smooth: true, coat: '#ffffff', pants: '#ffffff', shoes: '#2a2a2a', sole: '#141414', coatLen: 0.0, hair: '#4a2a1c', cuff: '#2f2f36' }); h.M.coat.map = stripeT; h.M.pants.map = stripeT; h.M.coat.needsUpdate = true;
    const nT = canvasTex(128, 64, (g, w, hh) => { g.fillStyle = '#f4f0e4'; g.fillRect(0, 0, w, hh); g.fillStyle = '#1a1a1a'; g.font = '800 34px Mont'; g.textAlign = 'center'; g.fillText('37105', w / 2, 44); });
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.075), new THREE.MeshStandardMaterial({ map: nT })); num.position.set(0.09, 0.5, 0.166); h.spine.add(num);
    const coll = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 24), sm(0x2f2f36)); coll.rotation.x = Math.PI / 2; coll.position.y = 0.66; h.spine.add(coll); return h; };
  const hero = mkHero(); scene.add(hero.group);
  hero.hands[1].add(hammerHand); hammerHand.rotation.set(-Math.PI / 2, 0, 0); hammerHand.position.set(0, -0.045, -0.02);
  const sack = new THREE.Group(); { const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), sm(0x8a6a44, { roughness: 1 })); b.scale.set(1, 1.15, 0.8); sack.add(b); const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.12, 12), sm(0x8a6a44, { roughness: 1 })); tie.position.y = 0.27; sack.add(tie); const t2 = canvasTex(64, 64, (g) => { g.fillStyle = '#8a6a44'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#2a5a2a'; g.font = '800 44px Mont'; g.textAlign = 'center'; g.fillText('$', 32, 48); }); const lab = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshStandardMaterial({ map: t2 })); lab.position.set(0, 0, 0.18); sack.add(lab); sack.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  scene.add(sack);
  const readBook = new THREE.Group(); { for (const sx of [-1, 1]) { const pg = new THREE.Mesh(RB(0.16, 0.22, 0.02, 0.005), sm(0xf0e8d4)); pg.position.x = sx * 0.085; pg.rotation.y = -sx * 0.25; readBook.add(pg); const cv = new THREE.Mesh(RB(0.17, 0.23, 0.012, 0.004), sm(0x2a4a7a)); cv.position.set(sx * 0.09, 0, -0.015); cv.rotation.y = -sx * 0.25; readBook.add(cv); } } scene.add(readBook);
  const judge = new Char3D({ smooth: true, coat: '#1c1c22', skirt: '#1c1c22', coatLen: 0, hair: '#d8d8d8', skin: '#eab896', cuff: '#e8e8e8' }); scene.add(judge.group);
  { const coll = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.02), sm(0xffffff)); coll.position.set(0, 0.62, 0.165); judge.spine.add(coll); }
  const glasses = (ch, dark = false) => { const g = new THREE.Group(); const fm = dark ? sm(0x111111) : metal(0x333333); for (const sx of [-1, 1]) { const rim = new THREE.Mesh(dark ? new THREE.CylinderGeometry(0.08, 0.08, 0.02, 20) : new THREE.TorusGeometry(0.07, 0.008, 6, 20), dark ? new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.5 }) : fm); if (dark) rim.rotation.x = Math.PI / 2; rim.position.set(sx * 0.12, 0, 0); g.add(rim); } const br = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.012), fm); g.add(br); g.position.set(0, 0.29, 0.29); ch.head.add(g); return g; };
  glasses(judge); judge.hands[1].add(gavel); gavel.rotation.set(Math.PI / 2, 0, 0); gavel.position.set(0, -0.045, -0.02);
  const warden = new Char3D({ smooth: true, coat: '#2f3a4f', pants: '#2f3a4f', shoes: '#1a1a1a', coatLen: 0.28, hair: '#2a2a2a', mustache: '#2a1a10', buttons: '#d8b04a', skin: '#e8b090', cuff: '#2f3a4f' }); scene.add(warden.group);
  { const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.015), sm(0x8a1a1a)); tie.position.set(0, 0.48, 0.17); warden.spine.add(tie); const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.012), sm(0xf0f0f0)); shirt.position.set(0, 0.5, 0.163); warden.spine.add(shirt); glasses(warden); warden.spine.children[0].scale.set(1.12, 1, 0.85); }
  const cigar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8), sm(0x5a3a1a)); cigar.rotation.z = Math.PI / 2; cigar.position.set(0.09, 0.17, 0.27); warden.head.add(cigar); const ember = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6a20, toneMapped: false })); ember.position.set(0.155, 0.17, 0.27); warden.head.add(ember);
  const guards = [0, 1].map((i) => { const g = new Char3D({ smooth: true, coat: '#3a4a3a', pants: '#2a2a2a', shoes: '#141414', hat: 'peaked', hatColor: '#3a4a3a', coatLen: 0.2, hair: i ? '#6a4a2a' : '#2a2a2a', mustache: i ? null : '#2a2a2a', buttons: '#d8b04a', cuff: '#3a4a3a' }); scene.add(g.group); const belt = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.03, 10, 30), sm(0x1a1a1a)); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.74, 1); belt.position.y = 0.07; g.hips.add(belt); const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), sm(0x111111)); baton.position.set(-0.25, -0.1, 0.05); g.hips.add(baton); return g; });
  const flashlight = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.2, 12), metal(0x333333)); b.rotation.x = Math.PI / 2; flashlight.add(b); } guards[0].hands[1].add(flashlight); flashlight.position.set(0, -0.08, 0.08);
  const torch = new THREE.SpotLight(0xfff4d0, 0, 7, 0.35, 0.5, 1.3); scene.add(torch, torch.target);
  const hero2 = new Char3D({ smooth: true, coat: '#ffffff', pants: '#e8d8b0', shoes: '#c89a5a', coatLen: 0, hair: '#4a2a1c', skin: '#e8a878' }); scene.add(hero2.group);
  hero2.M.coat.map = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#1fa6b8'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 24; i++) { const x = r() * w, y = r() * h; g.fillStyle = ['#ff5a7a', '#ffd23f', '#ffffff'][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.26) * 10, y + Math.sin(k * 1.26) * 10, 9, 5, k * 1.26, 0, 7); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } for (let i = 0; i < 16; i++) { g.fillStyle = '#2f8a3a'; g.beginPath(); g.ellipse(r() * w, r() * h, 16, 5, r() * 3, 0, 7); g.fill(); } }); hero2.M.coat.needsUpdate = true;
  glasses(hero2, true);
  hero2.knees.forEach((k) => k.children.forEach((m) => { if (m.isMesh && m.material === hero2.M.pants) m.material = new THREE.MeshStandardMaterial({ color: 0xe8a878, roughness: 0.7 }); }));

  // ---------- rain ----------
  const NR = 1400; const rainG = new THREE.BufferGeometry(); const rp = new Float32Array(NR * 6); rainG.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: 0xaac4e8, transparent: true, opacity: 0.55 })); rain.frustumCulled = false; scene.add(rain);
  const rainSeed = Array.from({ length: NR }, (_, i) => [hash(i * 1.3), hash(i * 2.7), hash(i * 4.1)]);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.3, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, H); composer.addPass(grade);
  const hud = new PrisonHUD(renderer, W, H);
  const tmp = new THREE.Vector3();

  // ---------- helpers ----------
  const SIT = { legR: [1.25, 0.05], legL: [1.25, 0.05], kneeR: 1.25, kneeL: 1.25, hipY: -0.32 };      // hips at ~0.66 (chair seat 0.56)
  const SIT_BED = { legR: [1.18, 0.05], legL: [1.18, 0.05], kneeR: 1.18, kneeL: 1.18, hipY: -0.28 };  // hips at ~0.70 (mattress top 0.58)
  const place = (ch, x, z, ry, y = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const allChars = [hero, judge, warden, ...guards, hero2];
  const nightK = (t) => { // 0 day .. 1 night
    if (t < T_NIGHT1) return 0; if (t < T_GUARD) return t < 12.3 ? smooth(seg(t, 12.0, 12.3)) : 1; if (t < T_YEARS) return 0;
    if (t < T_SIDE + 0.3) { const ph = ((t - T_YEARS) / 0.42) % 1; return smooth(clamp((Math.sin(ph * Math.PI * 2) + 0.2) * 2 + 0.5)); }
    if (t < 31.6) { const ph = ((t - T_SIDE) / 0.5) % 1; return smooth(clamp((Math.sin(ph * Math.PI * 2)) * 2 + 0.5)); }
    if (t < T_MORNING) return 1; return 0; };
  const seasonAt = (t) => (t > T_YEARS + 0.2 && t < 31.6 ? Math.floor(seg(t, T_YEARS + 0.2, 31.6) * 18 * 4) % 4 : 1);
  const storm = (t) => smooth(seg(t, T_STORM - 0.4, T_STORM + 0.2)) * (1 - smooth(seg(t, 40.6, 40.9)));
  const lightning = (t) => { let v = 0; for (const t0 of [38.4, 38.62, 39.95]) v = Math.max(v, Math.max(0, 1 - Math.abs(t - t0) / 0.07)); return v * storm(t); };
  const progress = (t) => { if (t < T_SIDE) return 0; if (t < 31.7) return Math.pow(seg(t, T_SIDE + 0.3, 31.7), 1.15); return 1; };

  function heroUpdate(t) {
    let p = {}, f = { eyes: 'open', mouth: 'flat' }; hero.group.visible = true; hammerHand.visible = false; sack.visible = false; hero.hair.visible = true; readBook.visible = false;
    hero.group.rotation.set(0, 0, 0);
    if (t < 7.0) { // courtroom
      place(hero, CX + 0.75, -0.55, -0.45);
      p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0], elbowR: 0.4, elbowL: 0.4, head: [0, -0.1, 0] };
      if (t < 1.9) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
      else if (t < 3.86) { const sh = Math.sin((t - 2.6) * 11) * smooth(seg(t, 2.6, 2.8)) * (1 - smooth(seg(t, 3.5, 3.8))); p.head = [0, sh * 0.35, 0]; p.armR = [0.6, 0.35, 0]; p.armL = [0.6, 0.35, 0]; p.elbowR = 1.3; p.elbowL = 1.3; f = { eyes: 'wide', mouth: 'open', brow: 'worried' }; }
      else if (t < 5.25) { p.head = [0.35, -0.1, 0]; p.spine = [0.15, 0, 0]; p.armR = [0.05, 0.05, 0]; p.armL = [0.05, 0.05, 0]; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
      else { const k = smooth(seg(t, 5.25, 5.6)); p.head = [-0.1 * k, 0.1, 0.1 * k]; p.armL = [1.6 * k, 0.4, 0]; p.elbowL = 2.0 * k; p.armR = [0.1, 0.1, 0]; f = { eyes: 'half', mouth: 'smile', brow: 'angry' }; }
    } else if (t < 8.15) { // handshake in the office
      const u = seg(t, 6.95, 7.35); place(hero, -8.2, -0.75, -1.2);
      const k = smooth(seg(t, 7.2, 7.45)); const shake = Math.sin((t - 7.45) * 16) * 0.1 * smooth(seg(t, 7.45, 7.55));
      p = { armR: [1.2 * k + shake, 0.05, 0], elbowR: 0.35, armL: [0.1, 0.1, 0], head: [0, 0.2, 0] }; f = { eyes: 'open', mouth: 'grin' };
    } else if (t < T_NIGHT1) { // laundering: sits at the desk, counts money
      place(hero, -9.5, -2.12, 0, 0.0);
      const cnt = Math.sin(t * 14) * 0.08; p = { ...SIT, armR: [1.2 + cnt, 0.1, 0], armL: [1.15 - cnt, 0.1, 0], elbowR: 0.9, elbowL: 0.9, spine: [0.15, 0, 0], head: [0.25, 0, 0] };
      f = t < 10.5 ? { eyes: 'half', mouth: 'smile', brow: 'flat' } : { eyes: 'happy', mouth: 'grin' };
      if (t > 10.9 && t < 11.6) { p.head = [-0.1, 0.4, 0]; f = { eyes: 'half', mouth: 'smile', brow: 'angry' }; }
    } else if (t < T_BOOK) { // night: chipping the wall (hole grows)
      place(hero, XC + 0.55, -1.75, -2.25); hammerHand.visible = true;
      const sw = Math.abs(Math.sin((t - 12.3) * 7.5));
      p = { legR: [0.15, 0.05], legL: [0.55, 0.05], kneeR: 1.6, kneeL: 1.3, hipY: -0.48, spine: [0.35, 0, 0], armL: [0.9 + sw * 0.9, 0.25, 0], elbowL: 1.2 - sw * 0.6, armR: [0.9, -0.1, 0], elbowR: 0.6, head: [0.15, -0.15, 0] };
      f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    } else if (t < T_POSTER) { // hides the hammer in the book
      place(hero, -1.55, -1.72, 0);
      const reach = smooth(seg(t, 15.9, 16.4)) * (1 - smooth(seg(t, 17.7, 18.1)));
      p = { armL: [0.9 * reach + 0.1, 0.05, 0], elbowL: 0.7 * reach + 0.2, armR: [0.75 * reach + 0.1, 0.1, 0], elbowR: 0.6, spine: [0.35 * reach, 0, 0], head: [0.4 * reach, 0, 0] };
      hammerHand.visible = t <= 16.7; f = t < 17.8 ? { eyes: 'half', mouth: 'smile', brow: 'angry' } : { eyes: 'happy', mouth: 'smile' };
    } else if (t < T_GUARD) { // poster
      place(hero, XC + 0.75, -1.85, -1.6);
      const hold = 1 - smooth(seg(t, 19.95, 20.25));
      p = { armR: [2.1 * hold + 0.1, 0.05, 0], armL: [2.2 * hold + 0.1, 0.2, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.2 * hold, 0, 0] };
      if (t > 20.0) { hero.group.rotation.y = lerp(-1.6, -0.3, smooth(seg(t, 20.0, 20.3))); p.armR = [1.2, 0.3, 0]; p.elbowR = 1.5; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (t < T_SIDE + 0.35) { // reading on the bed (guard check + years)
      place(hero, -4.4, -1.68, 0.1);
      p = { ...SIT_BED, armR: [1.0, 0.15, 0], armL: [1.0, 0.15, 0], elbowR: 1.0, elbowL: 1.0, head: [0.35, 0, 0], spine: [0.08, 0, 0] };
      readBook.visible = true;
      f = { eyes: 'half', mouth: 'smile', brow: null };
      if (t > T_GUARD + 0.5 && t < 21.9) { p.head = [0.1, 0.3, 0]; f = { eyes: 'happy', mouth: 'smile' }; }
      if (t > T_YEARS) { const n = nightK(t); if (n > 0.5) { place(hero, -3.9, -1.25, 0); p = { armR: [0.0, 0.05, 0], armL: [0.0, 0.05, 0] }; hero.group.visible = false; } }
    } else if (t < 32.95) { // inside the tunnel (side section)
      const pr = progress(t); const tp = tipAt(pr); const night = nightK(t) > 0.5 || t > 31.6;
      hero.group.visible = night || t > 31.6; hammerHand.visible = t < 31.75;
      const sw = Math.sin(t * 22);
      if (tp.seg === 0) { place(hero, XC - 0.05, tp.z, -Math.PI / 2, tp.y - 0.95 + 0.35); p = { armL: [1.2 + sw * 0.5, 0.2, 0], elbowL: 0.6, armR: [0.4, 0.1, 0], spine: [0.5, 0, 0], head: [0.4, 0, 0], kneeR: 0.4, kneeL: 0.4, legR: [0.3, 0.05], legL: [0.3, 0.05], hipY: -0.2 }; }
      else if (tp.seg === 1) { hero.group.position.set(XC - 0.05, tp.y - 0.12, tp.z + 1.15); hero.group.rotation.set(-Math.PI / 2, Math.PI, 0); p = { armL: [2.6 + sw * 0.4, 0.15, 0], elbowL: 0.4, armR: [2.2, 0.2, 0], elbowR: 0.8, head: [-0.9, 0, 0], kneeR: 0.3, kneeL: 0.6 }; }
      else { place(hero, XC - 0.05, tp.z + 0.1, Math.PI, Math.min(-0.65, tp.y - 1.75)); p = { armL: [2.7 + sw * 0.3, 0.15, 0], elbowL: 0.4, armR: [2.4, 0.2, 0], elbowR: 0.5, head: [-0.5, 0, 0] }; if (t > 31.75) { p = { armL: [2.9, 0.3, 0], armR: [2.9, 0.3, 0], elbowR: 0.2, elbowL: 0.2, head: [-0.3, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
      if (f.eyes !== 'happy') f = { eyes: 'squeeze', mouth: 'flat', brow: 'angry' };
    } else if (t < T_STORM + 0.35) { // empties the safe
      place(hero, -11.15, -0.9, -1.2); sack.visible = true;
      const grab = Math.sin((t - 33.6) * 9);
      p = { armL: [1.0 + grab * 0.25, 0.2, 0], elbowL: 0.6, armR: [0.4, 0.4, 0], elbowR: 1.3, spine: [0.2, 0, 0], head: [0.2, 0, 0] };
      if (t < 33.6) { p = { armL: [1.0, 0.2, 0], elbowL: 0.9, armR: [0.4, 0.4, 0], elbowR: 1.3 }; }
      f = t < 35.0 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'half', mouth: 'grin', brow: 'angry' };
      hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); sack.position.copy(tmp).add(V3(0, -0.22, 0.02)); sack.rotation.set(0, 0, 0);
    } else if (t < 40.7) { // escape through the tunnel in the storm
      sack.visible = true; const u = seg(t, 38.0, 40.2); const sw = Math.sin(t * 16);
      if (u < 0.2) { const k = u / 0.2; place(hero, XC - 0.05, -2.8, -Math.PI / 2, lerp(0.0, -2.2, k)); p = { armL: [2.6 + sw * 0.3, 0.2, 0], armR: [2.6 - sw * 0.3, 0.2, 0], elbowL: 0.5, elbowR: 0.5 }; }
      else if (u < 0.75) { const k = (u - 0.2) / 0.55; const z = lerp(-3.0, -7.9, k); hero.group.position.set(XC - 0.05, -2.07, z + 1.1); hero.group.rotation.set(-Math.PI / 2, Math.PI, 0); p = { armL: [2.4 + sw * 0.5, 0.15, 0], armR: [2.4 - sw * 0.5, 0.15, 0], elbowL: 0.5, elbowR: 0.5, head: [-0.9, 0, 0], kneeR: 0.4 + sw * 0.4, kneeL: 0.4 - sw * 0.4 }; }
      else if (u < 0.9) { const k = (u - 0.75) / 0.15; place(hero, XC - 0.05, -8.2, Math.PI, lerp(-2.2, 0.05, k)); p = { armL: [2.7 + sw * 0.3, 0.15, 0], armR: [2.7 - sw * 0.3, 0.15, 0], elbowL: 0.4, elbowR: 0.4, head: [-0.4, 0, 0] }; }
      else { const k = (u - 0.9) / 0.1; const run = seg(t, 39.95, 40.7); place(hero, XC - 0.05, -8.6 - run * 5.5, Math.PI, 0.03); p = walkPose(run * 30, 0.6, 1); hero.group.visible = run < 0.85; }
      f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
      hero.group.updateMatrixWorld(true); hero.spine.localToWorld(tmp.set(0, 0.35, -0.3)); sack.position.copy(tmp); sack.quaternion.copy(hero.spine.getWorldQuaternion(new THREE.Quaternion()));
    } else hero.group.visible = false;
    hero.pose(p); hero.setFace(f);
    if (readBook.visible && hero.group.visible) { hero.group.updateMatrixWorld(true); const a = hero.hands[0].getWorldPosition(new THREE.Vector3()), b = hero.hands[1].getWorldPosition(new THREE.Vector3()); readBook.position.copy(a).add(b).multiplyScalar(0.5).add(V3(0, 0.1, 0.05)); readBook.rotation.set(-0.6, hero.group.rotation.y, 0); } else readBook.visible = false;
    // greying hair over the years
    const age = seg(t, T_YEARS, 31.7); hero.M.hair.color.setHex(0x4a2a1c).lerp(new THREE.Color(0x9a948c), age * 0.75);
    if (age > 0.5 && !hero.o.stubble) { hero.o.stubble = true; hero.setFace(f); }
    if (age < 0.5 && hero.o.stubble) { hero.o.stubble = false; hero.setFace(f); }
  }

  const SEASON_LEAF = [0x7fc85a, 0x4f7d3a, 0xd8822a, 0xeef2f8], SEASON_GRASS = [0xd8ffc8, 0xffffff, 0xf0d0a0, 0xfafcff], SEASON_GRAV = [0xffffff, 0xffffff, 0xfff0dc, 0xf4f8ff];
  const grassBase = grassM.map; const snowM = new THREE.Color();
  function applySeason(si) { if (applySeason.last === si) return; applySeason.last = si; leafMats.forEach((m) => m.color.setHex(SEASON_LEAF[si]).offsetHSL(0, 0, m.userData.v)); grassM.color.setHex(SEASON_GRASS[si]); grassM.map = si === 3 ? null : grassBase; grassM.needsUpdate = true; gravelM.color.setHex(SEASON_GRAV[si]); }
  var darkPlugM = new THREE.MeshStandardMaterial({ color: 0x140d08, roughness: 1 });
  return {
    render(t) {
      const night = nightK(t), st = storm(t), lt = lightning(t), side = sideView(t);
      R.visible = !side; sideFill.intensity = side ? lerp(2.2, 1.1, night) + lt * 2 : 0; sideFill.color.setHex(night > 0.5 ? 0xb8c8ff : 0xfff0e0);
      { const [, cpp] = camAt(t); const showBars = cpp[2] > 4.3 && cpp[0] < 0; bars.forEach((b) => (b.visible = showBars)); barRails.forEach((b) => (b.visible = showBars)); }
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5a9ee0).lerp(new THREE.Color(0x0b1430), night).lerp(new THREE.Color(0x0a0c12), st);
      skyMat.uniforms.hor.value.setHex(0xdbe8f0).lerp(new THREE.Color(0x24345a), night).lerp(new THREE.Color(0x1a1e26), st); skyMat.uniforms.storm.value = st;
      scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.intensity = lerp(2.4, 0.45, night) + lt * 3; sun.color.setHex(0xfff0d8).lerp(new THREE.Color(0x8aa0ff), night);
      hemi.intensity = lerp(1.15, 0.45, night) + lt * 1.5; hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0x5a70b0), night);
      cellLamp.intensity = lerp(4, 0, night) * (t > T_SIDE + 0.35 && t < T_MORNING ? 0 : 1); bulb.material.emissiveIntensity = cellLamp.intensity > 0.5 ? 2 : 0.05;
      offLamp.intensity = t > T_SAFE ? 0 : 5; deskLamp.intensity = t > T_SAFE && t < T_STORM ? 4 : 0; safeLight.intensity = t > T_SAFE && t < T_STORM ? 5 : 0;
      moonSpot.intensity = night * 8 * (t < T_SAFE ? 1 : 0); { const si = seasonAt(t); winG.userData.gl.material.map = seasonTex[si]; const nl = 1 - night * 0.45 + lt * 0.8; winG.userData.gl.material.color.setRGB(nl * (night > 0.5 ? 0.7 : 1), nl * (night > 0.5 ? 0.8 : 1), nl); applySeason(si); }
      off.userData.win.userData.gl.material.emissive.setHex(t > T_SAFE ? 0x23305a : 0x9ac8ff);
      tower.userData.win.material.emissiveIntensity = night * 1.5; searchSpot.intensity = side ? 0 : night * 60 * (1 - st * 0.4); searchSpot.target.position.set(-6 + Math.sin(t * 0.7) * 8, 0, -4 + Math.cos(t * 0.5) * 2);
      bolt.intensity = lt * 6;
      candle.intensity = (t > T_NIGHT1 && t < T_POSTER) ? 2.2 : 0; if (t < T_BOOK) candle.position.set(XC + 0.6, 0.3, -1.6); else candle.position.set(-1.25, 1.1, -0.75);
      // ---- cell props ----
      const holeK = t < 12.6 ? 0 : t < T_BOOK ? smooth(seg(t, 12.6, 15.2)) : 1;
      holeDecal.visible = t >= 12.6 && t < T_BOOK; holeDecal.scale.set(Math.max(0.001, holeK), Math.max(0.001, holeK * 0.95), 1);
      wallPlug.forEach((w) => (w.visible = t < T_BOOK));
      rubble.visible = t > 13.2 && !(t > T_POSTER && t < T_STORM) || (t > T_MORNING); rubble.scale.setScalar(t < T_BOOK ? Math.max(0.001, holeK) : 1);
      rubble.visible = (t > 13.2 && t < T_BOOK) || t > T_MORNING;
      // poster: unrolls from the top at 19.9, torn down in the morning
      const pUn = t < T_POSTER ? 0 : t < T_MORNING ? smooth(seg(t, 19.55, 20.0)) : 1;
      posterPivot.visible = t > T_POSTER - 0.1 || t < 12.0; posterPivot.scale.y = Math.max(0.001, t < 12 ? 1 : pUn);
      posterPivot.rotation.x = t > 41.5 ? -easeIn(seg(t, 41.5, 41.95)) * 1.5 : 0;
      if (t > 41.95) { posterPivot.rotation.x = -1.5; posterPivot.position.y = lerp(1.48, 0.05, smooth(seg(t, 41.95, 42.2))); } else posterPivot.position.y = 1.48;
      // hide poster during early hole scenes (before it is hung)
      if (t >= 12.0 && t < T_POSTER) posterPivot.visible = false;
      // tally marks over the years
      const years = t < T_YEARS ? 0 : Math.min(18, Math.floor(seg(t, T_YEARS + 0.2, 31.6) * 18) + 1);
      const marks = t < T_YEARS ? 3 : Math.min(42, 3 + Math.floor(seg(t, T_YEARS, T_SIDE) * 39));
      if (marks !== drawTally.last) { drawTally(marks); drawTally.last = marks; }
      // book: cover opens, hammer goes in, cover closes
      const open = smooth(seg(t, 15.85, 16.2)) * (1 - smooth(seg(t, 17.35, 17.7)));
      coverPivot.rotation.z = open * 2.6;
      hammerWorld.visible = t > 16.7;
      if (hammerWorld.visible) { const k = smooth(seg(t, 16.7, 17.15)); hero.group.updateMatrixWorld(true); book.updateMatrixWorld(true);
        const hp = hammerHand.getWorldPosition(new THREE.Vector3()), hq = hammerHand.getWorldQuaternion(new THREE.Quaternion());
        const bp = book.localToWorld(HAMMER_IN_BOOK.pos.clone()), bq = book.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromEuler(HAMMER_IN_BOOK.rot));
        if (t < 17.15) { hammerWorld.position.lerpVectors(hp, bp, k); hammerWorld.position.y += Math.sin(k * Math.PI) * 0.06; hammerWorld.quaternion.slerpQuaternions(hq, bq, k); } else { hammerWorld.position.copy(bp); hammerWorld.quaternion.copy(bq); } }
      // cell door + bars: door slides open in the morning
      const dOpen = t > T_MORNING ? smooth(seg(t, 40.5, 40.9)) : 0; doorBars.forEach((b) => (b.position.x = b.userData.x0 ?? (b.userData.x0 = b.position.x), b.position.x = b.userData.x0 - dOpen * 1.0));
      // tunnel plugs: rebuilt as simple meshes each frame
      updatePlugs(progress(t), t, side);
      exitPatch.forEach((m) => (m.visible = t < 31.6));
      // alarm
      const al = t > 41.6 ? (Math.sin(t * 14) > 0 ? 1 : 0.2) : 0; alarm.intensity = al * 10; alarmLamp.material.emissiveIntensity = al * 3;
      // office: money dirty -> clean while laundering
      const clean = smooth(seg(t, 10.6, 11.4)); deskMoney.forEach((m, i) => { m.material.color.setHex(0x8a7a50).lerp(new THREE.Color(0xffffff), clean); m.visible = t < T_SAFE; });
      safeDoor.rotation.y = -easeOutBack(seg(t, 33.5, 34.0), 1.2) * 1.9; safeDoor.userData.dial.rotation.y = t < 33.5 ? Math.sin(t * 6) * 2 : 0;
      safeMoney.forEach((m, i) => (m.visible = !(t > 34.3 + i * 0.22)));
      flyMoney.forEach((m, i) => { const t0 = 34.3 + i * 0.22; const u = seg(t, t0, t0 + 0.35); m.visible = u > 0 && u < 1 && t < T_STORM; if (!m.visible) return; const a = safe.localToWorld(safeMoney[i].position.clone()); hero.group.updateMatrixWorld(true); const b = sack.position.clone().add(V3(0, 0.15, 0)); m.position.lerpVectors(a, b, u); m.position.y += Math.sin(u * Math.PI) * 0.35; m.rotation.set(u * 6, u * 4, 0); });
      // ---- characters ----
      heroUpdate(t);
      // judge
      judge.group.visible = t < 7.2; place(judge, CX - 0.6, -2.78, 0.1);
      { const strike = (t0) => { const u = (t - t0) / 0.35; return u < 0 || u > 1 ? 0 : u < 0.45 ? smooth(u / 0.45) : 1 - smooth((u - 0.45) / 0.55); };
        const s = Math.max(strike(0.46), strike(1.21)); const up = 1 - s; judge.pose({ armL: [1.45 + up * 0.35, 0.12, 0], elbowL: 0.1 + up * 1.25, armR: [0.55, 0.1, 0], elbowR: 1.15, head: [0.15, 0.1, 0], spine: [0.12, 0, 0] }); judge.setFace(t < 3 ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : { eyes: 'half', mouth: 'frown', brow: 'flat' }); }
      // warden
      warden.group.visible = t > 6.6 && t < T_SAFE;
      if (t < 8.15) { place(warden, -9.35, -0.85, 1.1); const k = smooth(seg(t, 7.2, 7.45)); const shake = Math.sin((t - 7.45) * 16) * 0.1 * smooth(seg(t, 7.45, 7.55)); warden.pose({ armR: [1.2 * k + shake, 0.05, 0], elbowR: 0.35, head: [0, -0.15, 0] }); warden.setFace({ eyes: 'half', mouth: 'smile', brow: 'angry' }); }
      else { place(warden, -8.25, -1.6, -0.25); warden.pose({ armR: [0.6, 0.2, 0], elbowR: 1.9, armL: [0.25, 0.35, 0], elbowL: 1.3, spine: [-0.05, 0, 0], head: [0.05, -0.35, 0] }); warden.setFace(t < 10.6 ? { eyes: 'half', mouth: 'smile', brow: 'angry' } : { eyes: 'happy', mouth: 'grin' }); }
      ember.material.color.setHex(Math.sin(t * 5) > 0 ? 0xff7a30 : 0xff4a10);
      // guards: night patrol (20.4–22.4) and morning discovery
      const g0 = guards[0], g1 = guards[1];
      g0.group.visible = (t > T_GUARD && t < T_YEARS) || t > T_MORNING - 0.1 && t < T_BEACH;
      g1.group.visible = t > T_MORNING - 0.1 && t < T_BEACH;
      torch.intensity = 0;
      if (t > T_GUARD && t < T_YEARS) { const u = seg(t, T_GUARD, 21.4); const x = lerp(0.5, -3.3, smooth(u)); place(g0, x, 0.55, u < 1 ? -Math.PI / 2 : lerp(-Math.PI / 2, -2.7, smooth(seg(t, 21.4, 21.65)))); let p = u < 1 ? walkPose((0.5 - x) / 0.5 * Math.PI, 0.4) : { armL: [0.9, 0.1, 0], elbowL: 0.5 }; if (t > 21.9) { g0.group.rotation.y = lerp(-2.7, -Math.PI / 2, smooth(seg(t, 21.9, 22.2))); p = walkPose((t - 21.9) * 7, 0.4); g0.group.position.x = -3.3 - (t - 21.9) * 1.4; }
        g0.pose(p); g0.setFace(t > 21.4 && t < 21.9 ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : { eyes: 'open', mouth: 'flat' }); }
      if (t > T_MORNING - 0.1 && t < T_BEACH) { const u = seg(t, 40.6, 41.3); place(g0, lerp(-1.9, -2.2, u), lerp(0.6, -1.5, smooth(u)), Math.PI + 0.15); let p = u < 1 ? walkPose(u * 8, 0.4) : {}; if (t > 41.3) { p = { armL: [2.0 - smooth(seg(t, 41.5, 41.8)) * 1.6, 0.2, 0], elbowL: 0.3, armR: [0.2, 0.1, 0] }; } if (t > 42.0) { g0.group.rotation.y = lerp(Math.PI + 0.15, 0.3, smooth(seg(t, 42.0, 42.25))); p = { armR: [1.6, 0.5, 0], armL: [1.6, 0.5, 0], elbowR: 1.0, elbowL: 1.0 }; } g0.pose(p); g0.setFace(t > 42.0 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'open', mouth: 'flat', brow: 'angry' });
        place(g1, lerp(-0.9, -1.7, smooth(seg(t, 40.7, 41.4))), lerp(0.7, -0.35, smooth(seg(t, 40.7, 41.4))), -0.3); g1.pose(t > 41.9 ? { armR: [1.0, 0.3, 0], armL: [1.0, 0.3, 0], elbowR: 1.8, elbowL: 1.8, head: [-0.1, 0, 0] } : walkPose(t * 7, 0.35)); g1.setFace(t > 41.9 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'half', mouth: 'flat' }); }
      // hero 2 on the beach
      hero2.group.visible = t > 42.9; if (hero2.group.visible) { const A = LOUNGE.A, hh = 0.98 - 0.02; const hip = LOUNGE.hip;
        hero2.group.rotation.set(-A, 0, 0); hero2.group.position.set(hip.x, hip.y - hh * Math.cos(A), hip.z + hh * Math.sin(A)); const sip = smooth(seg(t, 44.0, 44.4)) * (1 - smooth(seg(t, 45.0, 45.4)));
        hero2.pose({ armR: [2.3, 0.95, 0], elbowR: 1.9, armL: [0.9 + sip * 0.8, 0.3, 0], elbowL: 1.7 + sip * 0.4, legR: [Math.PI / 2 - A, 0.04], legL: [Math.PI / 2 - A + 0.1, 0.12], kneeR: 0.05, kneeL: 0.25, hipY: -0.02, head: [0.45 - sip * 0.15, 0.25, 0] }); hero2.setFace(sip > 0.4 ? { eyes: 'closed', mouth: 'blow' } : { eyes: 'happy', mouth: 'grin' });
        hero2.group.updateMatrixWorld(true); hero2.hands[1].getWorldPosition(tmp); mojito.position.copy(tmp).add(V3(0.0, 0.06, 0.02)); mojito.visible = true; } else mojito.visible = false;
      seaMat.uniforms.time.value = t;
      // ---- rain ----
      rain.visible = st > 0.01; rain.material.opacity = 0.6 * st;
      if (rain.visible) { const [, cpos] = camAt(t); for (let i = 0; i < NR; i++) { const [a, b, c] = rainSeed[i]; const x = XC - 0.1 - a * 1.5, z = -12 + b * 13, y = 8 - ((c * 10 + t * 14) % 10); rp[i * 6] = x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x + 0.01; rp[i * 6 + 4] = y - 0.35; rp[i * 6 + 5] = z + 0.06; } rainG.attributes.position.needsUpdate = true; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      grade.uniforms.tint.value.set(1 - night * 0.08 + (t > T_BEACH ? 0.04 : 0), 1 - night * 0.03, 1 + night * 0.08 - (t > T_BEACH ? 0.04 : 0));
      grade.uniforms.flash.value = lt * 0.55 + Math.max(0, 1 - Math.abs(t - 0.62) / 0.08) * 0.15 + Math.max(0, 1 - Math.abs(t - 1.37) / 0.08) * 0.15;
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 30; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (t > 0.55 && t < 0.9 ? wobble(t, 0.62, 10, 9) * 0.02 : 0) + (t > 1.3 && t < 1.7 ? wobble(t, 1.37, 10, 9) * 0.02 : 0) + lt * 0.03;
      cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // close-up fill
      composer.render();
      hud.draw(t, cam, { mojito, hero, judge, warden, guards, hero2, book, safe, sack, poster: posterPivot, years, night, side, lt, XC, T, progress: progress(t), tipAt });
    },
  };

  // ---------- tunnel plugs (unexcavated rock/soil) ----------
  function updatePlugs(pr, t, side) {
    if (!updatePlugs.m) { updatePlugs.m = []; for (const half of [[TX0, XC], [XC, TX1]]) for (let k = 0; k < 3; k++) { const mat = k === 0 ? brickM : soilM; const m = worldBox(half[0], half[1], 0, 1, 0, 1, mat, 2.4, k ? depthCol : null); m.geometry.translate(-(half[0] + half[1]) / 2, -0.5, -0.5); m.geometry.computeBoundingSphere(); put(m, (half[0] + half[1]) / 2); m.position.x = (half[0] + half[1]) / 2; updatePlugs.m.push(m); } }
    const tip = tipAt(pr); const dug = t >= T_SIDE;
    for (const h of [0, 3]) updatePlugs.m[h].material = side ? brickM : darkPlugM;
    const set = (k, y0, y1, z0, z1) => { for (const h of [0, 3]) { const m = updatePlugs.m[h + k]; const ok = y1 - y0 > 0.005 && z1 - z0 > 0.005; m.visible = ok; if (ok) { m.scale.set(1, y1 - y0, z1 - z0); m.position.y = (y0 + y1) / 2; m.position.z = (z0 + z1) / 2; } } };
    // B shaft (in the wall / ground): excavated from the top down
    const bTop = !dug ? 0.82 : tip.seg === 0 ? tip.y - 0.4 : -2.31;
    set(0, -2.3, Math.min(0.82, bTop), -3.05, -2.55);
    // C: excavated from z=-3.04 towards -7.9
    const cFront = !dug ? -3.04 : tip.seg === 0 ? -3.04 : tip.seg === 1 ? tip.z - 0.42 : -7.9;
    set(1, -2.3, -1.6, -7.9, Math.min(-3.04, cFront));
    // D: excavated from the bottom up
    const dBot = !dug || tip.seg < 2 ? -2.3 : t > 31.6 ? 0.01 : tip.y + 0.42;
    set(2, Math.max(-2.3, dBot), 0.0, -8.6, -7.89);
  }
}
