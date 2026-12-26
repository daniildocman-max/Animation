// «Зыбучий песок. Гайд» — wild beach with a quicksand pit in a cutaway, a couple on a date, three steps to get out. 9:16, 30 fps.
// Times = voice-over times (audio/quicksand_voice.mp3). Debug: --extra "cam=x,y,z,tx,ty,tz,fov", "st=<story time>", "full=1".
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, track } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { makeSmoothHair, makeSoftHighlights, STYLE1_BLOOM } from '../style1.js';
import { applyMatte, makeMatteSmooth } from '../matte.js';
import { QuicksandHUD } from './quicksand_hud.js';
import { makePalm, makeStarfish, makeShell, makeCrab } from './raft_models.js';
import { makeStone, makeMessageBottle } from './help_models.js';
import { makeCowboyHat } from './duel_models.js';
import { V3, sm, shadowAll, clay, dressGirl, makeBouquet, makeSign, makePicnic, makeAmmonite } from './quicksand_models.js';

export const DURATION = 42;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number), DBT = +QS.get('st') || 0, POSTER = !!QS.get('poster'); // poster=1: 9:16 thumbnail (own title, the girl right behind the hero)

// ---------- layout: pit = half-ellipsoid bowl of quicksand, cut by the plane z = ZC ----------
const S = 0.8, ZC = 0.55, HZ = -0.15; // character scale, cutaway plane, hero's z
const PIT = { x: 0, z: -0.05, rx: 2.15, rz: 1.65, d: 1.8 };
const GIRL_X = -2.55, DATE = [-6.4, -0.6];
const rPit = (x, z) => Math.hypot((x - PIT.x) / PIT.rx, (z - PIT.z) / PIT.rz);
const SEA = -7.5;
function ground(x, z) { // without the pit
  const far = smooth(seg(Math.hypot(x, z), 5, 16)); let y = 0.012 * Math.sin(x * 3.1 + z * 1.3) + 0.01 * Math.sin(x * 1.1 - z * 3.7) + far * (0.16 * Math.sin(x * 0.33 + 1) * Math.cos(z * 0.21) + 0.1);
  if (z < SEA + 3) y -= (SEA + 3 - z) * 0.1; y += Math.max(0, z - 5) * 0.09; return Math.max(-4, y);
}
const terrain = (x, z) => { const r = rPit(x, z); return ground(x, z) - (r < 0.97 ? PIT.d * Math.pow(1 - (r / 0.97) ** 2, 0.62) + 0.05 : 0); };
const fullMode = (t) => (t >= 4.86 && t < 8.75) || (t >= 22.72 && t < 24.05) || t >= 31.54;

// ---------- hero state: hips position, yaw, tilt (lying back), legs angle φ from the vertical ----------
const L1 = [[25.1, 0.42], [27.0, 0.78, smooth], [28.35, 0.98, smooth], [29.95, 1.5, smooth]], L2 = [[29.9, 0.42], [31.2, 1.5, smooth]], FILL = [[28.45, 0.42], [30.4, 1.42, smooth]], FILL2 = [[30.35, 0.42], [31.45, 1.42, smooth]];
const rockK = (t) => Math.sin((t - 27.05) * 9) * 0.13 * smooth(seg(t, 27.05, 27.3)) * (1 - smooth(seg(t, 28.2, 28.5)));
const STROKES = [33.88, 34.48, 35.08, 35.66];
const swimX = (t) => 0.3 - STROKES.reduce((a, q) => a + 0.78 * easeOut(seg(t, q + 0.08, q + 0.62)), 0);
const HX = -0.2;

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.24 }, sat: { value: 1.08 }, contrast: { value: 1.04 }, tint: { value: new THREE.Vector3(1, 1, 1) }, fade: { value: 0 }, film: { value: 0 } },
  vertexShader: BlurShader.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, sat, contrast, fade, film; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv + film * vec2(0.0, 0.0012 * sin(time * 50.0))).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (film > 0.0) { vec3 sep = vec3(l*1.05+0.04, l*0.9+0.02, l*0.7); c = mix(c, sep, film*0.82); float sc = step(0.998, h(vec2(floor(vUv.x*res.x*0.5), floor(time*24.0)))); c = mix(c, vec3(0.95,0.9,0.8), sc*film*0.5); c += (h(vUv*res)-0.5)*0.05*film; }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target | 'H' (hero's head) | 'B' (body centre), fov, ease] ----------
const CK = [
  // hook: the pit is visible under the couple -> step -> dive after the legs -> whip to the face
  [0.0, [-0.2, 0.55, 5.5], [-1.0, 0.42, 0], 52],
  [0.36, [0.1, 0.5, 4.5], [-0.4, 0.4, 0], 52],
  [0.74, [0.35, -0.1, 3.7], [-0.18, -0.12, HZ], 52, 'glide'],
  [1.5, [-0.05, -0.2, 3.3], [-0.18, -0.18, HZ], 52],
  [1.8, [0.75, 0.75, 2.05], 'H', 50, 'whip'],
  [2.85, [0.45, 0.62, 1.75], 'H', 50],
  [3.45, [-0.9, 0.9, 6.5], [-1.35, 0.35, 0], 50, 'glide'],
  [4.05, [-0.9, 0.9, 6.4], [-1.35, 0.35, 0], 50],
  [4.35, [0.35, 0.65, 1.85], 'H', 50, 'glide'],
  [4.84, [0.35, 0.65, 1.75], 'H', 50],
  // movie
  [4.86, [0.5, 1.15, 4.7], [-0.35, 0.45, HZ], 48, 'cut'],
  [6.6, [0.3, 1.0, 3.6], [-0.2, 0.4, HZ], 48],
  [8.74, [0.1, 0.9, 3.0], [-0.25, 0.25, HZ], 48],
  // reality
  [8.75, [0.8, 0.45, 4.2], [0.2, -0.08, HZ], 48, 'cut'],
  [10.4, [0.7, 0.4, 3.8], [0.25, -0.06, HZ], 48],
  [10.9, [0.9, 0.05, 5.1], [0.3, -0.08, HZ], 48, 'glide'],
  [14.0, [0.4, 0.05, 4.9], [0.3, -0.08, HZ], 48],
  [14.6, [0.7, 0.15, 5.25], [0.3, -0.52, HZ], 48, 'glide'],
  [16.9, [0.5, 0.15, 5.1], [0.3, -0.52, HZ], 48],
  [17.4, [-0.6, 0.8, 8.3], [-0.95, 0.65, 0], 48, 'glide'],
  [18.75, [-0.7, 0.8, 8.1], [-0.95, 0.65, 0], 48],
  // step 1: side section, then from above
  [19.3, [0.0, 0.35, 4.7], [0.1, -0.15, HZ], 48, 'glide'],
  [22.45, [-0.1, 0.3, 4.4], [0.05, -0.27, HZ], 48],
  [22.95, [-0.1, 5.0, 1.0], [-0.05, 0, HZ - 0.05], 46, 'glide'],
  [23.85, [-0.1, 4.7, 0.9], [-0.05, 0, HZ - 0.05], 46],
  // step 2: legs in the section
  [24.3, [0.4, 0.1, 4.7], [0.12, -0.1, HZ], 48, 'glide'],
  [28.3, [0.35, 0.0, 4.4], [0.14, -0.15, HZ], 48],
  [31.4, [0.3, 0.15, 4.6], [0.1, -0.05, HZ], 48],
  // step 3: swimming, follow the body
  [32.0, [0.4, 2.2, 4.1], 'B', 50, 'glide'],
  [33.7, [0.0, 2.3, 4.1], 'B', 50],
  [36.3, [-3.0, 2.3, 4.5], 'B', 50],
  // saved
  [36.42, [-3.0, 1.1, 4.9], [-3.55, 0.76, 0], 48, 'cut'],
  [38.05, [-3.4, 1.1, 4.3], [-3.55, 0.8, 0], 48],
  // the date goes on: sunset
  [38.4, [DATE[0] + 0.3, 1.05, 3.9], [DATE[0], 0.4, DATE[1]], 46, 'glide'],
  [39.9, [DATE[0] + 0.1, 1.1, 3.7], [DATE[0], 0.42, DATE[1]], 46],
  [42.0, [DATE[0] - 0.1, 1.7, 6.2], [DATE[0], 1.0, DATE[1]], 48],
];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  for (const [n, f] of [['Head', 'unbounded-cyrillic-800-normal'], ['Head', 'unbounded-latin-800-normal'], ['Sub', 'rubik-cyrillic-900-normal'], ['Sub', 'rubik-latin-900-normal']]) { const ff = new FontFace(n, `url(./fonts/${f}.woff2)`, f.includes('cyr') ? { unicodeRange: 'U+0400-052F, U+2116' } : { unicodeRange: 'U+0000-03FF, U+2000-206F, U+2200-22FF' }); await ff.load(); document.fonts.add(ff); }
  renderer.localClippingEnabled = true;
  const cutPlane = new THREE.Plane(V3(0, 0, -1), ZC); // ground is hidden in front of ZC in the cutaway shots
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xf6e2c4, 45, 190);
  const cam = new THREE.PerspectiveCamera(48, W / Hh, 0.05, 2000); const camPrev = cam.clone();

  // ---------- sky / lights: warm day -> sunset ----------
  const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color(0xfff0c0) }, sunP: { value: V3(0.1, 0.13, -1).normalize() }, sunK: { value: 0 } };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, sunC, sunP; uniform float sunK; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); s+=a*mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); p*=2.0; a*=0.5; } return s; }
      void main(){ vec3 d = normalize(vP); float h = clamp(d.y*1.5+0.04,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65)); vec2 q = d.xz/(d.y+0.25)*1.7; c = mix(c, mix(vec3(1.0), hor, 0.35*sunK), smoothstep(0.5,0.82,fbm(q))*smoothstep(0.0,0.25,d.y)*0.6);
        float a = dot(d, sunP); c += sunC * sunK * (0.35*pow(max(a,0.0),24.0)); c = mix(c, vec3(1.0,0.93,0.68), sunK*smoothstep(0.9955,0.9962,a)); gl_FragColor = vec4(c,1.0);
        #include <colorspace_fragment>
      }` })));
  const hemi = new THREE.HemisphereLight(0xeaf4ff, 0xc8a878, 1.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.setScalar(Q === 'final' ? 4096 : 2048); sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const fill = new THREE.DirectionalLight(0xd8e6ff, 0.75); fill.position.set(4, 2, 14); scene.add(fill);

  // ---------- ground ----------
  const tSand = TX.sand(10); const sandM = new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.6, vertexColors: true, roughness: 0.95, clippingPlanes: [cutPlane] });
  const C = (h) => new THREE.Color(h); const cDry = C(0xfff6e6), cWet = C(0xcfb18c), cDeep = C(0xa98a68);
  const sandCol = (x, z) => { const r = rPit(x, z); const c = cDry.clone(); if (r < 1) c.copy(cWet).lerp(cDeep, clamp((1 - r) * 1.3)); else c.lerp(cWet, (1 - smooth(seg(r, 1, 1.22))) * 0.75); if (z < SEA + 3) c.lerp(cWet, 0.7 * smooth(seg(z, SEA + 3, SEA))); return c; };
  const G = []; { // patches: fine around the pit, coarse outside
    const grid = (x0, x1, z0, z1, nx, nz, split = false, dy = 0) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), nr = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, terrain(x, z)); uv.setXY(i, x / 2.6, z / 2.6); sandCol(x, z).toArray(col, i * 3); const e = 0.02; nr.setXYZ(i, ...V3(terrain(x - e, z) - terrain(x + e, z), 2 * e, terrain(x, z - e) - terrain(x, z + e)).normalize().toArray()); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (dy) for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + dy);
      if (split) { const ix = g.index.array, A = [], B = []; for (let i = 0; i < ix.length; i += 3) { const q = ix[i], inn = [0, 1, 2].some((k) => rPit(p.getX(ix[i + k]), p.getZ(ix[i + k])) < 1.0); (inn ? B : A).push(ix[i], ix[i + 1], ix[i + 2]); } const g2 = g.clone(); g.setIndex(A); g2.setIndex(B); scene.add(new THREE.Mesh(g2, sandM)); } // the bowl takes no shadows (the hero's shadow lies on the sand surface)
      const m = new THREE.Mesh(g, sandM); m.receiveShadow = true; scene.add(m); G.push(m); };
    grid(-3, 3, -2, 2, 200, 134, true); for (const z of [-2, 2]) grid(-60, 60, z - 0.12, z + 0.12, 480, 2, false, -0.012); for (const x of [-3, 3]) grid(x - 0.12, x + 0.12, -2, 2, 2, 30, false, -0.012); grid(-60, -3, -2, 2, 114, 8); grid(3, 60, -2, 2, 114, 8); grid(-60, 60, -40, -2, 160, 76); grid(-60, 60, 2, 30, 160, 40); }
  // section face: from the ground (or the bowl) down
  const SEC = new THREE.Group(); scene.add(SEC);
  { const xs = []; for (let x = -24; x < -2.6; x += 0.2) xs.push(x); for (let x = -2.6; x <= 2.6; x += 0.02) xs.push(x); for (let x = 2.6; x <= 24; x += 0.2) xs.push(x); const rows = 7, pos = [], col = [], uv = [], idx = []; const a = C(0xfff0d2), b = C(0xd0a880), c2 = C(0x8a6a50);
    xs.forEach((x, i) => { const top = terrain(x, ZC); for (let k = 0; k < rows; k++) { const y = lerp(top, -6, Math.pow(k / (rows - 1), 1.6)); pos.push(x, y, ZC); uv.push(x / 2.4, y / 2.4); const d = clamp(-y / 3); const c = d < 0.4 ? a.clone().lerp(b, d / 0.4) : b.clone().lerp(c2, (d - 0.4) / 0.6); if (rPit(x, ZC) < 1 && k === 0) c.multiplyScalar(0.72); col.push(c.r, c.g, c.b); }
      if (i < xs.length - 1) for (let k = 0; k < rows - 1; k++) { const q = i * rows + k; idx.push(q, q + 1, q + rows, q + 1, q + rows + 1, q + rows); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tS = TX.soil(7, '#e6c896'); SEC.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tS.map, bumpMap: tS.bump, bumpScale: 1.5, vertexColors: true })));
    const r = rng(14); const free = (x, y) => y < terrain(x, ZC) - 0.22; const sM = [sm(0xcbb89a), sm(0xa8937a), sm(0xe0d0b4)];
    for (let i = 0; i < 230; i++) { const x = -9 + r() * 14, y = -0.25 - r() * 4; if (!free(x, y)) continue; const m = new THREE.Mesh(new THREE.SphereGeometry(0.03 + r() * 0.07, 12, 8), sM[i % 3]); m.position.set(x, y, ZC); m.scale.set(1.2, 0.8, 0.3); m.rotation.z = r() * 3; SEC.add(m); }
    for (let i = 0; i < 22; i++) { const x = -8 + r() * 12, y = -0.35 - r() * 2.5; if (!free(x, y)) continue; const m = makeShell(); m.rotation.set(Math.PI / 2, 0, r() * 6); m.position.set(x, y, ZC + 0.01); m.scale.setScalar(0.8); SEC.add(m); }
    const am = makeAmmonite(0.2); am.position.set(1.55, -1.75, ZC + 0.02); SEC.add(am); const bt = makeMessageBottle(); bt.position.set(-1.75, -1.5, ZC + 0.04); bt.rotation.z = -0.25; bt.scale.setScalar(1.35); SEC.add(bt); }

  // ---------- quicksand: animated surface + translucent section «curtain» ----------
  const NR = 34, NA = 110; const surfG = new THREE.BufferGeometry(); const sPos = new Float32Array((NR + 1) * (NA + 1) * 3), sCol = new Float32Array(sPos.length); { const uv = [], idx = []; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const r = i / NR * 1.05, a = j / NA * Math.PI * 2, q = (i * (NA + 1) + j) * 3; sPos[q] = PIT.x + Math.cos(a) * r * PIT.rx; sPos[q + 2] = PIT.z + Math.sin(a) * r * PIT.rz; uv.push(sPos[q] / 2.6, sPos[q + 2] / 2.6); if (i < NR && j < NA) { const k = i * (NA + 1) + j; idx.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); } }
    surfG.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); surfG.setAttribute('color', new THREE.BufferAttribute(sCol, 3)); surfG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); surfG.setIndex(idx); }
  const surfM = new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.2, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, clippingPlanes: [cutPlane] });
  const surf = new THREE.Mesh(surfG, surfM); surf.receiveShadow = true; surf.frustumCulled = false; scene.add(surf);
  const src = { x: HX, z: HZ, amp: 0, dim: 0, len: 0 }; // disturbance source (the hero)
  const surfY = (x, z, t) => { const dx = Math.max(0, Math.abs(x - src.x) - src.len), dz = z - src.z, d = Math.hypot(dx, dz), r = rPit(x, z), e = 1 - smooth(seg(r, 0.8, 1.0)); return ground(x, z) + 0.008 - 0.04 * e + e * (0.008 * Math.sin(x * 4 + t * 1.4) * Math.cos(z * 5 - t) + src.amp * 0.045 * Math.sin(d * 13 - t * 9) * Math.exp(-d * 1.5) - src.dim * 0.09 * Math.exp(-d * d / 0.06) + src.dim * 0.035 * Math.exp(-((d - 0.42) ** 2) / 0.02)); };
  const cEdge = sandCol(PIT.x + PIT.rx * 1.05, PIT.z); const cSurfA = C(0xdcc09c), cSurfB = C(0xa88a66);
  function updateSurf(t) { for (let i = 0; i < sPos.length; i += 3) { const x = sPos[i], z = sPos[i + 2]; const y = surfY(x, z, t); sPos[i + 1] = y; const d = Math.hypot(Math.max(0, Math.abs(x - src.x) - src.len), z - src.z); const k = clamp(0.35 + 0.35 * Math.sin(d * 13 - t * 2.2) * Math.exp(-d * 0.7) + 0.3 * Math.exp(-d * 3)); const w = smooth(seg(rPit(x, z), 0.8, 1.04)), e0 = cEdge; sCol[i] = lerp(lerp(cSurfA.r, cSurfB.r, k), e0.r, w); sCol[i + 1] = lerp(lerp(cSurfA.g, cSurfB.g, k), e0.g, w); sCol[i + 2] = lerp(lerp(cSurfA.b, cSurfB.b, k), e0.b, w); } surfG.attributes.position.needsUpdate = true; surfG.attributes.color.needsUpdate = true; surfG.computeVertexNormals(); }
  const CN = 120, CR = 6; const curG = new THREE.BufferGeometry(), cPos = new Float32Array((CN + 1) * CR * 3); const hw = PIT.rx * Math.sqrt(1 - ((ZC - PIT.z) / PIT.rz) ** 2); { const col = [], uv = [], idx = []; for (let i = 0; i <= CN; i++) for (let k = 0; k < CR; k++) { const u = k / (CR - 1); const c = C(0xe4c8a0).lerp(C(0x9a7a5a), u); col.push(c.r, c.g, c.b, lerp(0.42, 0.62, u)); uv.push(lerp(-hw, hw, i / CN) / 1.3, -u * 1.3); if (i < CN && k < CR - 1) { const q = i * CR + k; idx.push(q, q + 1, q + CR, q + 1, q + CR + 1, q + CR); } }
    curG.setAttribute('position', new THREE.BufferAttribute(cPos, 3)); curG.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); curG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); curG.setIndex(idx); }
  const curT = tSand.map.clone(); curT.needsUpdate = true; const curtain = new THREE.Mesh(curG, new THREE.MeshBasicMaterial({ map: curT, vertexColors: true, transparent: true, depthWrite: false })); curtain.renderOrder = 6; curtain.frustumCulled = false; SEC.add(curtain);
  const lipG = new THREE.BufferGeometry(), lPos = new Float32Array((CN + 1) * 6); { const idx = []; for (let i = 0; i < CN; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); lipG.setAttribute('position', new THREE.BufferAttribute(lPos, 3)); lipG.setIndex(idx); } const lip = new THREE.Mesh(lipG, new THREE.MeshBasicMaterial({ color: 0xffe6b4, transparent: true, opacity: 0.85 })); lip.renderOrder = 7; lip.frustumCulled = false; SEC.add(lip);
  function updateCurtain(t) { for (let i = 0; i <= CN; i++) { const x = PIT.x + lerp(-hw, hw, i / CN) * 0.999; const y0 = surfY(x, ZC, t), y1 = terrain(x, ZC); for (let k = 0; k < CR; k++) { const q = (i * CR + k) * 3; cPos[q] = x; cPos[q + 1] = lerp(y0, Math.min(y0, y1), k / (CR - 1)); cPos[q + 2] = ZC + 0.002; } lPos.set([x, y0 + 0.004, ZC + 0.006, x, y0 - 0.022, ZC + 0.006], i * 6); } curG.attributes.position.needsUpdate = true; lipG.attributes.position.needsUpdate = true; curT.offset.set(0.03 * Math.sin(t * 0.7), t * 0.035); }

  // ---------- sea ----------
  const seaU = { time: { value: 0 }, k: { value: 0 }, fogCol: { value: scene.fog.color } };
  { const g = new THREE.PlaneGeometry(400, 160, 200, 160); g.rotateX(-Math.PI / 2); g.translate(0, 0, SEA - 80 + 4); const p = g.attributes.position, gr = new Float32Array(p.count); for (let i = 0; i < p.count; i++) gr[i] = ground(p.getX(i), p.getZ(i)); g.setAttribute('gr', new THREE.BufferAttribute(gr, 1));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: seaU, transparent: true, depthWrite: false,
      vertexShader: `attribute float gr; uniform float time; varying float vD; varying vec3 vW; varying float vH; void main(){ vec3 p = position; float h = 0.05*sin(0.9*p.x+0.4*p.z-1.3*time)+0.05*sin(1.1*p.z+1.6*time); vH = h; p.y = -0.42 + h; vD = p.y - gr; vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }`,
      fragmentShader: `uniform float time, k; uniform vec3 fogCol; varying float vD, vH; varying vec3 vW; void main(){ if (vD < 0.0) discard; vec3 c = mix(vec3(0.42,0.86,0.82), vec3(0.08,0.5,0.68), smoothstep(0.0,1.6,vD)); vec3 s = mix(vec3(0.95,0.6,0.42), vec3(0.32,0.32,0.55), smoothstep(0.2,3.0,vD)); c = mix(c, s, k); c += vH * 0.9;
        float path = k * exp(-pow((vW.x - 6.0*0.0 + 6.4 + (vW.z + 10.0) * 0.1) / 5.0, 2.0)) * smoothstep(0.3, 0.9, sin(vW.z*2.3 + sin(vW.x*1.7+time)*1.4 + time*1.6)); c += vec3(1.0,0.75,0.4) * path * 0.8;
        float f = 1.0 - smoothstep(0.02, 0.13 + 0.05*sin(vW.x*1.3+time), vD); c = mix(c, vec3(1.0,0.99,0.95), f); c = mix(c, fogCol, smoothstep(50.0, 130.0, -vW.z)); gl_FragColor = vec4(c, max(0.8, f));
        #include <colorspace_fragment>
      }` })); m.renderOrder = 2; scene.add(m); }

  // ---------- decor ----------
  { const at = (o, x, z, dy = 0, ry = 0) => { o.position.set(x, ground(x, z) + dy, z); o.rotation.y = ry; scene.add(o); return o; };
    [[-4.6, -4.4, 4.6, 1, 0.35, 2.6], [4.4, -4.2, 4.9, 3, 0.35, 0.6], [6.4, -3.4, 4.2, 2, 0.4, -0.5], [-10.4, -3.4, 5.2, 4, 0.35, 0.3], [-12, -1.8, 4.4, 5, 0.4, 0.2], [10, -4.6, 5, 6, 0.3, 1.8], [1.4, -6.6, 3.9, 8, 0.4, 3.4], [-15, -5, 5, 7, 0.3, 1], [14, -3, 5, 9, 0.3, 2], [-9.6, 4.5, 4.8, 10, 0.3, 0], [4.6, 4.8, 4.8, 11, 0.3, 3]].forEach(([x, z, h, s, l, ry]) => at(makePalm(h, s, l), x, z, -0.05, ry));
    const r = rng(31); for (let i = 0; i < 46; i++) { const x = -16 + r() * 28, z = -6.5 + r() * 10; if (rPit(x, z) < 1.35 || (Math.abs(z) < 1.7 && x < 0)) continue; at(makeStone(0.07 + r() * 0.2, i), x, z, 0.03, r() * 6); }
    for (const [x, z, h] of [[3.0, -2.2, 0.45], [3.5, -1.8, 0.28], [-3.6, -3.3, 0.4]]) at(makeStone(h, 3), x, z, 0.08, x);
    const gM = [sm(0x86a24a), sm(0x6f9140), sm(0xa0b45c)]; for (const [x, z] of [[2.7, -1.9], [3.3, -2.7], [-3.9, -3.0], [-3.1, -3.6], [5.2, -2.6], [2.9, 0.9], [-8.9, -2.6], [-4.3, -2.6], [0.7, -4.4], [-1.2, -5]]) for (let k = 0; k < 15; k++) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.4 + r() * 0.35, 5), gM[k % 3]); const a = r() * 6.28; b.position.set(x + Math.cos(a) * 0.12 * r(), ground(x, z) + 0.2, z + Math.sin(a) * 0.12 * r()); b.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); b.castShadow = true; scene.add(b); }
    for (let i = 0; i < 7; i++) { const x = [-3.4, 2.6, -4.6, 3.6, -8.2, -7.8, 1.2][i], z = [-1.6, 1.4, 1.2, 0.2, 1.0, -2.4, -2.7][i]; at(makeStarfish([0xff7a5a, 0xffb84a, 0xff6a9a][i % 3]), x, z, 0.015, i); at(makeShell(), x + 0.3, z + 0.2, 0, i); }
    const sg = at(makeSign(), 1.75, -2.35, -0.05, -0.12); sg.rotation.z = -0.2; }
  const crab = makeCrab(); scene.add(crab); const picnic = makePicnic(); picnic.position.set(DATE[0], ground(...DATE), DATE[1] + 0.25); scene.add(picnic);

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#f2f0ea', pants: '#2f62b8', shoes: '#e8483a', sole: '#fff4e4', coatLen: 0, hair: '#7a4426', skin: '#f6c8a0' }); hero.group.scale.setScalar(S); scene.add(hero.group);
  { const vm = hero.M.coat.clone(); vm.color.set('#e8433a'); const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.247, 0.56, 48, 1, true, 0.35, Math.PI * 2 - 0.7), vm); vm.side = THREE.DoubleSide; vest.scale.z = 0.76; vest.position.y = 0.33; hero.spine.add(vest);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.241, 0.241, 0.05, 40), sm(0x6a4022)); belt.scale.z = 0.76; belt.position.y = -0.03; hero.hips.add(belt); const bk = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.02), sm(0xe8b83a)); bk.position.set(0, -0.03, 0.185); hero.hips.add(bk); }
  const girl = new Char3D({ smooth: true, coat: '#ff5f96', pants: '#f6c8a0', shoes: '#ffffff', sole: '#ffd2e0', coatLen: 0, skin: '#f8cfae' }); girl.group.scale.setScalar(S * 0.95); scene.add(girl.group); dressGirl(girl);
  for (const e of girl.elbows) e.children.forEach((o) => { if (o.isMesh) o.material = girl.M.skin; });
  clay(hero); clay(girl);
  const mkHat = () => makeCowboyHat(0xf2d89a, 0xe8433a); const hatH = mkHat(); hatH.position.set(0, 0.47, -0.02); hatH.rotation.x = -0.14; const hatHair = makeSmoothHair('#7a4426'); hero.head.add(hatH, hatHair);
  const hatFly = mkHat(); hatFly.scale.setScalar(S); scene.add(hatFly); const hatG = mkHat(); hatG.position.set(0, 0.49, -0.03); hatG.rotation.set(-0.16, 0.2, 0.06); girl.head.add(hatG);
  const bqH = makeBouquet(), bqG = makeBouquet(), bqP = makeBouquet(); hero.hands[0].add(bqH); girl.hands[1].add(bqG); scene.add(bqP); for (const b of [bqH, bqG]) { b.position.set(0, -0.05, 0.05); b.rotation.x = Math.PI / 2; }
  // wet sand stuck on the legs after the pit
  const lumps = []; { const lm = sm(0xcfa268); const r = rng(9); for (const L of [hero.legs, hero.knees]) for (const j of L) for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012 + r() * 0.018, 10, 8), lm); const a = r() * 6.28; m.position.set(Math.cos(a) * 0.092, -0.06 - r() * 0.34, Math.sin(a) * 0.092); m.scale.setScalar(1).multiplyScalar(0.8 + r() * 0.5); j.add(m); lumps.push(m); } }
  const pantsC0 = hero.M.pants.color.clone(), pantsC1 = C(0x8f8a78);

  // ---------- void under the leg being freed ----------
  const VN = 26; const voidG = new THREE.BufferGeometry(), vPos = new Float32Array((VN + 1) * 6); { const idx = []; for (let i = 0; i < VN; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); voidG.setAttribute('position', new THREE.BufferAttribute(vPos, 3)); voidG.setIndex(idx); } const voidM = new THREE.Mesh(voidG, new THREE.MeshBasicMaterial({ color: 0x8fd4dc, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })); voidM.frustumCulled = false; voidM.renderOrder = 8; scene.add(voidM);
  // ---------- grains ----------
  const NG = 420; const grains = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }), NG); grains.frustumCulled = false; grains.castShadow = true; { const r = rng(4); const cs = [C(0xf0cd8e), C(0xd9ab68), C(0xc08c50)]; for (let i = 0; i < NG; i++) grains.setColorAt(i, cs[Math.floor(r() * 3)]); } scene.add(grains);
  const fallG = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffdf9c, transparent: true }), 120); fallG.frustumCulled = false; fallG.renderOrder = 9; scene.add(fallG);
  const BURSTS = [[0.44, HX, 110, 3.6, 1.0], [0.62, HX, 60, 2.6, 0.9], [2.0, HX, 26, 1.6, 0.6], [2.5, HX, 26, 1.6, 0.6], [3.0, HX, 26, 1.6, 0.6], [6.6, HX, 30, 1.8, 0.7], [7.4, HX, 30, 1.8, 0.7], [8.82, 0.3, 80, 3.0, 0.9], [15.0, 0.3, 40, 2.0, 0.7], [15.72, 0.3, 80, 2.9, 0.9], ...STROKES.map((q, i) => [q + 0.1, 0.1 - i * 0.78, 26, 1.7, 0.6])];

  applyMatte(scene, { skip: (o, m) => m === hero.faceMat || m === girl.faceMat });

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh); composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: BlurShader.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); bool ok = c.r == c.r && c.g == c.g && c.b == c.b && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; gl_FragColor = ok ? vec4(clamp(c.rgb, 0.0, 8.0), 1.0) : vec4(0.6, 0.5, 0.35, 1.0); }' })); // clamp NaN/Inf
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM * 0.7, 0.5, 0.92)); const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  composer.addPass(makeMatteSmooth(W, Hh)); const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade); composer.addPass(makeSoftHighlights(0.78));
  const hud = new QuicksandHUD(renderer, W, Hh); const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();

  // ---------- helpers ----------
  const Y = V3(0, 1, 0), X = V3(1, 0, 0); const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const put = (ch, sc, hx, hy, hz, yaw, tilt = 0) => { qa.setFromAxisAngle(Y, yaw); qb.setFromAxisAngle(X, -tilt); ch.group.quaternion.copy(qa.multiply(qb)); ch.group.position.set(hx, hy, hz).sub(V3(0, 0.98 * sc, 0).applyQuaternion(ch.group.quaternion)); }; // by the hips
  const stand = (ch, x, z, yaw, dy = 0) => { ch.group.position.set(x, ground(x, z) + 0.1 * S + dy - 0.0, z); ch.group.rotation.set(0, yaw, 0); };
  // brows: in char3d.js 'angry' (inner ends up) reads as frightened, 'worried' (inner ends down) as determined
  const FLAIL = (t, k = 1) => ({ armR: [3.0 + Math.sin(t * 17) * 0.3 * k, -0.75 - Math.sin(t * 13) * 0.3 * k, 0], armL: [3.0 - Math.sin(t * 17) * 0.3 * k, -0.75 + Math.sin(t * 13) * 0.3 * k, 0], elbowR: 0.12, elbowL: 0.12, spine: [0.05, Math.sin(t * 11) * 0.12 * k, Math.sin(t * 9) * 0.12 * k], head: [-0.05, -0.3 + Math.sin(t * 12) * 0.18 * k, 0] });
  const KICK = (t, k = 1) => ({ legR: [Math.sin(t * 15) * 0.6 * k, 0.1], legL: [-Math.sin(t * 15) * 0.6 * k, 0.1], kneeR: 0.5 + Math.cos(t * 15) * 0.4 * k, kneeL: 0.5 - Math.cos(t * 15) * 0.4 * k });
  const R90 = Math.PI / 2; const SIT = { legR: [1.5, 0.12], legL: [1.5, 0.12], kneeR: 0.55, kneeL: 0.75 };
  const st = { hip: V3(), leg: [0, 0] };

  function heroUpdate(t) {
    let hx = HX, hy = 0.784, hz = HZ, yaw = 0.75, tilt = 0, p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hatH.visible = false; bqH.visible = false; src.amp = 0; src.dim = 1; src.len = 0; let phi = [0, 0], reach = 0;
    if (t < 0.36) { hx = lerp(-0.74, HX, t / 0.36); hy = 0.79; yaw = 1.2; p = { ...walkPose(3.2 + t * 10, 0.6, 0.15), armR: [1.0, 0.3, 0], elbowR: 0.55, head: [0, -0.75, 0] }; f = { eyes: 'happy', mouth: 'grin' }; hatH.visible = true; bqH.visible = true; src.dim = 0; }
    else if (t < 3.5) { const k = easeIn(seg(t, 0.36, 0.62)); hy = lerp(0.79, -0.1, k) - 0.24 * smooth(seg(t, 1.6, 3.3)) + wobble(t, 0.62, 3, 5) * 0.1 + Math.sin(t * 8) * 0.012; src.amp = seg(t, 0.4, 0.5) * (1.6 - seg(t, 0.6, 1.4) * 0.7); src.dim = k;
      p = mixPose({ ...FLAIL(t), ...KICK(t) }, { armR: [3.0, -0.9, 0], armL: [3.0, -0.9, 0], legR: [0.7, 0.2], legL: [-0.4, 0.2], kneeR: 0.8, kneeL: 0.9, head: [-0.1, -0.3, 0] }, 1 - seg(t, 0.6, 0.85)); f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; bqH.visible = t < 0.62; }
    else if (t < 4.86) { hy = -0.34; const q = t < 4.08 ? 3.5 : t, k = smooth(seg(t, 4.08, 4.4)); const br = Math.sin((t - 4.1) * 4); p = mixPose({ ...FLAIL(q), ...KICK(q) }, { armR: [1.15, 0.7, 0], armL: [1.15, 0.7, 0], elbowR: 0.5, elbowL: 0.5, spine: [-0.03 * br, 0, 0], head: [-0.05, -0.3, 0] }, k); f = t < 4.08 ? { eyes: 'wide', mouth: 'scream', brow: 'angry' } : { eyes: 'closed', mouth: 'blow', brow: null }; src.amp = (1 - k) * 0.9 + 0.1; }
    else if (t < 8.75) { hatH.visible = t < 7.55; bqH.visible = true; const k = smooth(seg(t, 5.3, 8.1)); yaw = 0.55; hy = lerp(-0.02, -1.24, k) - 0.5 * smooth(seg(t, 8.15, 8.65)); reach = 0.52 * smooth(seg(t, 7.0, 7.9)); p = { ...FLAIL(t, 0.8), ...KICK(t), armR: [3.05, -0.45 + 0.35 * seg(t, 6.8, 7.6) + Math.sin(t * 9) * 0.12, 0], elbowR: 0.05, head: [-0.25, -0.35, 0] }; f = { eyes: t < 7 ? 'wide' : 'squeeze', mouth: 'scream', brow: 'angry' }; src.amp = 1; }
    else { hx = 0.3; yaw = R90 - 0.35;
      if (t < 14.75) { const u = easeOutBack(seg(t, 8.75, 9.15), 2); hy = lerp(-0.6, -0.02, u) + Math.sin(t * 2.5) * 0.012; src.amp = 1.3 * (1 - seg(t, 8.8, 10)) + 0.12; const sh = win(t, 9.5, 10.5); p = mixPose({ armR: [1.0, 0.75, 0], armL: [1.0, 0.75, 0], elbowR: 0.5, elbowL: 0.5, head: [0, -0.7, 0] }, { armR: [0.7, 0.9, 0.5], armL: [0.7, 0.9, -0.5], elbowR: 1.5, elbowL: 1.5, head: [0, -0.7, 0.16] }, sh); f = t < 9.4 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'open', mouth: 'smile', brow: 'up' };
        if (t > 11) { p.head = [0.1 * Math.sin(t * 2), -0.6 + 0.15 * Math.sin(t * 1.4), 0]; } if (t > 12.1) f = { eyes: 'happy', mouth: 'smile', brow: null }; }
      else if (t < 17) { const dn = track([[14.75, 0], [15.35, 1, smooth], [15.65, 1], [15.9, -0.45, easeOut], [16.2, 0.15, smooth], [16.5, 0, smooth]], t); hy = -0.02 - 0.42 * dn; const k = smooth(seg(t, 14.75, 15.0)) * (1 - smooth(seg(t, 15.65, 15.85))), up = win(t, 15.7, 16.95), R3 = 3.0; p = mixPose({ armR: [1.0, 0.75, 0], armL: [1.0, 0.75, 0], elbowR: 0.5, elbowL: 0.5, head: [0, -0.7, 0] }, { armR: [0.35, 0.6, 0], armL: [0.35, 0.6, 0], elbowR: 0.1, elbowL: 0.1, head: [0.15, -0.7, 0] }, k); p = mixPose(p, { armR: [R3, -0.8, 0], armL: [R3, -0.8, 0], elbowR: 0.1, elbowL: 0.1 }, up); f = k > 0.5 ? { eyes: 'squeeze', mouth: 'wavy', brow: null } : up > 0.2 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'open', mouth: 'smile', brow: 'up' }; src.amp = 0.15 + 0.9 * win(t, 14.9, 16.6); }
      else { yaw = lerp(R90 - 0.35, R90, smooth(seg(t, 17, 18.8))); const lean = smoother(seg(t, 19.65, 20.75)), s2 = smoother(seg(t, 26, 31.2)); tilt = 1.08 * lean + 0.4 * s2; hy = -0.02 - 0.12 * lean + 0.155 * s2 + Math.sin(t * 2.3) * 0.01; hx = t < 33.8 ? 0.3 : swimX(t); src.amp = 0.12 + 0.35 * win(t, 19.7, 21) + 0.25 * win(t, 27, 28.6); src.len = 0.6 * lean; src.dim = 1 - 0.5 * lean;
        phi = [0.42 * lean, 0.42 * lean]; if (t > 25.1) phi = [track(L1, t) + rockK(t), track(L2, t)];
        const kn = t > 25.1 && t < 30 ? 0.35 * Math.sin(Math.PI * seg(t, 25.1, 30)) : 0, kn2 = 0.35 * Math.sin(Math.PI * seg(t, 29.9, 31.2));
        p = mixPose({ armR: [1.0, 0.75, 0], armL: [1.0, 0.75, 0], elbowR: 0.5, elbowL: 0.5, head: [0, -0.95, 0], spine: [0, 0, 0] }, { armR: [0, 1.95, 0], armL: [0, 1.95, 0], elbowR: 0.12, elbowL: 0.12, spine: [-0.08, 0, 0], head: [0.42, -0.72, 0] }, lean);
        p.legR = [phi[0] - tilt + kn * 0.5, 0.02]; p.legL = [phi[1] - tilt + kn2 * 0.5, 0.02]; p.kneeR = kn; p.kneeL = kn2;
        f = t < 19.6 ? { eyes: 'open', mouth: 'flat', brow: 'worried' } : t < 24 ? { eyes: 'open', mouth: 'smile', brow: null } : t < 31.1 ? { eyes: t < 27 ? 'half' : 'open', mouth: t < 27 ? 'flat' : 'blow', brow: null } : { eyes: 'happy', mouth: 'grin' };
        if (t > 33.7) { let a = 1.95; for (const q of STROKES) { if (t >= q - 0.16) a = t < q + 0.08 ? lerp(q === STROKES[0] ? 1.95 : 0.25, 2.7, smooth(seg(t, q - 0.16, q + 0.08))) : lerp(2.7, 0.25, smooth(seg(t, q + 0.08, q + 0.42))); } p.armR = [0, a, 0]; p.armL = [0, a, 0]; const kk = Math.sin(t * 14) * 0.09; p.legR = [kk, 0.06]; p.legL = [-kk, 0.06]; p.kneeR = 0.15 - kk; p.kneeL = 0.15 + kk; src.amp = 0.9; src.len = 0.7; const e = smooth(seg(hx, -1.35, -2.1)); hy = lerp(0.035, 0.17, e); if (hx < -1.5) src.dim = 0.5 * (1 - e); f = { eyes: 'squeeze', mouth: 'grin', brow: null }; } }
    }
    if (t >= 36.4 && t < 38.22) { const j = Math.abs(Math.sin((t - 36.5) * 7)) * 0.16 * (1 - seg(t, 37.3, 37.6)); hug: { const h = smooth(seg(t, 37.3, 37.6)); stand(hero, lerp(-3.05, -3.3, h), 0, lerp(-0.35, -R90 + 0.45, h), j); p = mixPose({ armR: [3.0, -0.6, 0], armL: [3.0, -0.6, 0], elbowR: 0.1, elbowL: 0.1 }, { armR: [1.1, 0.1, 0], armL: [0.95, 0.05, 0], elbowR: 0.6, elbowL: 0.5, head: [0, 0.35, -0.1] }, h); f = { eyes: 'happy', mouth: 'grin' }; } hx = -3.05; }
    else if (t >= 38.22) { put(hero, S, DATE[0] + 0.52, ground(...DATE) + 0.18, DATE[1] - 0.15, -0.28); const ch = Math.sin(t * 2.2) * 0.04; p = { ...SIT, armR: [0.55, 0.12, 0], elbowR: 0.5, armL: [-0.35, 0.35, 0], elbowL: 0.05, spine: [-0.06, 0, 0.1 + ch * 0.4], head: [0, -0.3, 0.1 + ch] }; f = { eyes: 'happy', mouth: 'grin' }; }
    else put(hero, S, hx, hy, hz, yaw, tilt);
    hero.pose(p); hero.setFace(f); hero.arms[0].position.y = 0.58 + reach; hero.hair.visible = !hatH.visible; hatHair.visible = hatH.visible; src.x = hx; if (t >= 36.4) { src.x = -9; src.amp = 0; src.dim = 0; }
    const wet = t > 31.5; lumps.forEach((l) => (l.visible = wet)); hero.M.pants.color.copy(pantsC0).lerp(pantsC1, wet ? 0.45 : 0);
    st.hip.set(hx, hy, hz); st.phi = phi; st.tilt = tilt;
  }
  function win(t, a, b, f = 0.2) { return t < a || t > b ? 0 : smooth(Math.min(seg(t, a, a + f), 1 - seg(t, b - f, b))); }

  function girlUpdate(t) {
    let x = GIRL_X, z = -0.25, yaw = 1.0, dy = 0, p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; bqG.visible = false; hatG.visible = t > 1.55 && !(t > 4.86 && t < 8.75); const br = Math.sin(t * 2.4) * 0.02;
    if (t < 0.5) { x = lerp(-1.95, -1.75, t / 0.5) - 0.35; z = -0.45; yaw = 1.2; p = { ...walkPose(1 + t * 9, 0.4), armL: [1.0, 0.1, 0], head: [0, -0.4, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    else if (t < 3.5) { x = lerp(-2.2, GIRL_X, smooth(seg(t, 0.5, 0.9))); z = lerp(-0.45, -0.25, seg(t, 0.5, 0.9)); dy = Math.abs(wobble(t, 0.55, 2.5, 3)) * 0.2; p = { armR: [2.2, -0.12, 0.3], armL: [2.2, -0.12, -0.3], elbowR: 1.9, elbowL: 1.9, spine: [0.12, 0, 0], head: [0.1, -0.35, Math.sin(t * 16) * 0.05] }; f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; }
    else if (t < 4.86) { p = { armR: [1.5, 0.25, 0], elbowR: 0.7 + 0.2 * Math.sin(t * 9), armL: [0.3, 0.2, 0], head: [0.05, -0.35, 0] }; if (t < 4.08) p = { armR: [2.2, -0.12, 0.3], armL: [2.2, -0.12, -0.3], elbowR: 1.9, elbowL: 1.9, head: [0.1, -0.35, 0] }; f = t < 4.08 ? { eyes: 'wide', mouth: 'scream', brow: 'angry' } : { eyes: 'open', mouth: 'o', brow: 'up' }; }
    else if (t < 8.75) { x = -2.35; p = { armR: [1.5, 0.2, 0], armL: [1.5, 0.2, 0], elbowR: 0.2, elbowL: 0.2, spine: [0.3, 0, 0], head: [0.1, -0.3, Math.sin(t * 13) * 0.06] }; f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; if (t > 8.1) p = { armR: [2.3, -0.1, 0.3], armL: [2.3, -0.1, -0.3], elbowR: 1.9, elbowL: 1.9, head: [0.2, -0.3, 0] }; }
    else if (t < 31.6) { p = { armL: [0.75, 0.05, 0], elbowL: 0.85, armR: [0.2, 0.15, 0], spine: [0.05 + br, 0, 0], head: [0.12, -0.5, 0.06] }; bqG.visible = true; f = t < 10 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'open', mouth: 'smile', brow: null }; }
    else if (t < 36.4) { x = -4.2; z = -1.9; const j = Math.max(0, Math.sin(t * 9)); dy = j * 0.12 * (t > 33.8 ? 1 : 0); bqG.visible = true; p = { armR: [3.0, -0.9 + 0.2 * Math.sin(t * 9), 0], elbowR: 0.1, armL: [3.0, -0.9 - 0.2 * Math.sin(t * 9), 0], elbowL: 0.1, head: [0.2, -0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    else if (t < 38.22) { const h = smooth(seg(t, 37.3, 37.6)); x = lerp(-4.1, -3.82, h); z = 0; yaw = lerp(0.35, R90 - 0.45, h); dy = Math.abs(Math.sin((t - 36.4) * 7)) * 0.13 * (1 - seg(t, 37.3, 37.6)); bqG.visible = true; p = mixPose({ armR: [3.0, -0.95, 0], armL: [3.0, -0.95, 0], elbowR: 0.1, elbowL: 0.1 }, { armR: [0.85, 0.12, 0], armL: [1.2, 0.1, 0], elbowR: 0.55, elbowL: 0.8, head: [0, -0.35, 0.12] }, h); f = { eyes: 'happy', mouth: 'grin' }; }
    if (t >= 38.22) { put(girl, S * 0.95, DATE[0] - 0.5, ground(...DATE) + 0.17, DATE[1] - 0.15, 0.28); const ch = Math.sin(t * 2.2) * 0.04; p = { ...SIT, armR: [-0.3, 0.3, 0], elbowR: 0.05, armL: [0.55, 0.1, 0], elbowL: 0.5, spine: [-0.05, 0, -0.1 + ch * 0.4], head: [0, 0.28, -0.12 + ch] }; f = { eyes: 'happy', mouth: 'smile' }; girl.skirtMesh.rotation.x = -0.75; girl.skirtMesh.scale.set(1, 0.72, 0.8); } else { stand(girl, x, z, yaw, dy - 0.012); girl.skirtMesh.rotation.x = 0; girl.skirtMesh.scale.set(1, 1, 0.82); }
    if (POSTER) { put(girl, S * 0.95, -1.32, ground(-1.32, -1.85) + 0.25, -1.85, 0.6); p = { legR: [0.25, 0.05], legL: [0.25, 0.05], kneeR: 2.3, kneeL: 2.3, armR: [2.2, -0.12, 0.3], elbowR: 1.9, armL: [1.45, 0.1, 0], elbowL: 0.15, spine: [0.12, 0, 0], head: [0, -0.3, 0.08] }; f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; hatG.visible = false; }
    girl.pose(p); girl.setFace(f); girl.backHair.rotation.x = (p.head?.[0] || 0) * -0.8 + 0.06 + Math.sin(t * 5) * 0.03; girl.bow.visible = !hatG.visible;
  }

  function propsUpdate(t, full) {
    hatFly.visible = (t > 0.36 && t <= 1.55) || (t > 7.55 && t < 8.75);
    if (t < 2) { const u = seg(t, 0.36, 1.55); hatFly.position.set(lerp(HX, GIRL_X, smooth(u)), 1.4 + Math.sin(Math.PI * u) * 0.75 - 0.05 * u, HZ); hatFly.rotation.set(u * 12.4, u * 9, 0.2); }
    else { { const u = smooth(seg(t, 7.55, 8.2)), hx = HX - 0.15 - 0.45 * u, hz = HZ - 0.1 * u; hatFly.position.set(hx, surfY(hx, hz, t) + 0.04, hz); }; hatFly.rotation.set(0.12 * Math.sin(t * 5), t * 0.7, 0.12 * Math.cos(t * 4)); }
    bqP.visible = t >= 38.22; bqP.position.set(DATE[0] - 0.02, ground(...DATE) + 0.2, DATE[1] + 0.1); bqP.rotation.set(0.9, 0, 0.5);
    { const a = t * 0.9; crab.position.set(-1.9 + Math.sin(a) * 0.5, 0, -2.3 + Math.cos(a * 0.7) * 0.15); if (t > 38) crab.position.set(DATE[0] + 1.5 - (t - 38) * 0.16, 0, 0.75); crab.position.y = ground(crab.position.x, crab.position.z) + 0.1 + Math.abs(Math.sin(t * 14)) * 0.015; }
    // bursts of sand
    let n = 0; const s1 = V3(); for (const [t0, x0, cnt, v, sz] of BURSTS) { const u = t - t0; if (u < 0 || u > 1.3) continue; for (let i = 0; i < cnt && n < NG; i++) { const h = (k) => hash(i * 7.13 + k * 3.7 + t0 * 11); const a = h(1) * 6.283, vr = (0.25 + h(2)) * v * 0.36, vy = (0.4 + h(3) * 0.75) * v; const x = x0 + Math.cos(a) * (0.2 + vr * u), z = HZ + Math.sin(a) * (0.16 + vr * u) * 0.8, y = vy * u - 4.9 * u * u; if (y < -0.05) continue; const q = (0.014 + h(4) * 0.034) * sz * (1 - seg(u, 1.0, 1.3)); m4.compose(s1.set(x, y, z), q0, V3(q, q, q)); grains.setMatrixAt(n++, m4); } } grains.count = n; grains.instanceMatrix.needsUpdate = true;
    // void behind the moving leg, filled by sand
    const on = t > 25.3 && t < 31.45 && !full; voidM.visible = on; fallG.visible = on; if (!on) return;
    const second = t > 30.35, ph = st.phi[second ? 1 : 0], fi = track(second ? FILL2 : FILL, t), a0 = fi, a1 = Math.max(fi, ph - 0.1); const R0 = 0.16, R1 = 0.84 + 0.0;
    for (let i = 0; i <= VN; i++) { const a = lerp(a0, a1, i / VN), rr = R1, dx = Math.sin(a), dy = -Math.cos(a); vPos.set([st.hip.x + dx * R0, st.hip.y + dy * R0, 0.16, st.hip.x + dx * rr, st.hip.y + dy * rr, 0.16], i * 6); } voidG.attributes.position.needsUpdate = true;
    const am = (a0 + a1) / 2; st.voidP = V3(st.hip.x + Math.sin(am) * 0.6, st.hip.y - Math.cos(am) * 0.6, 0);
    const act = smooth(seg(t, 28.3, 28.6)); for (let i = 0; i < 120; i++) { const u = (t * (0.9 + hash(i) * 0.5) + hash(i * 3)) % 1, r = lerp(0.25, 0.86, hash(i * 5)), a = lerp(a1, a0, u * u); const q = act * (a1 - a0 > 0.05 ? 1 : 0) * (0.009 + hash(i * 9) * 0.012); m4.compose(s1.set(st.hip.x + Math.sin(a) * r, st.hip.y - Math.cos(a) * r, 0.18), q0, V3(q, q, q)); fallG.setMatrixAt(i, m4); } fallG.instanceMatrix.needsUpdate = true;
  }

  const wp = (o, y = 0) => o.localToWorld(V3(0, y, 0)); const headW = V3();
  const tgt = (k) => (k === 'H' ? [headW.x, headW.y + 0.02, headW.z] : k === 'B' ? [st.hip.x - 0.25, 0.0, HZ] : k);
  function camAt(t) { let i = 0; while (i < CK.length - 1 && t > CK[i + 1][0]) i++; const a = CK[i], b = CK[Math.min(i + 1, CK.length - 1)]; if (a === b || t <= a[0] || b[4] === 'cut') return [a[1], tgt(a[2]), a[3]];
    const u = seg(t, a[0], b[0]), k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : b[4] === 'glide' ? 0.5 - 0.5 * Math.cos(Math.PI * u) : smoother(u); const ta = tgt(a[2]), tb = tgt(b[2]); return [a[1].map((v, j) => lerp(v, b[1][j], k)), ta.map((v, j) => lerp(v, tb[j], k)), lerp(a[3], b[3], k)]; }
  const setCam = (c, t) => { const [p, q, f] = DBG ? [DBG.slice(0, 3), DBG.slice(3, 6), DBG[6] || 45] : camAt(t); c.position.set(...p); c.fov = f; c.lookAt(...q); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return q; };
  const smoothHead = (t) => { heroUpdate(t); hero.group.updateMatrixWorld(true); wp(hero.head, 0.3).toArray; headW.copy(wp(hero.head, 0.3)); }; void smoothHead;

  return {
    render(tv) {
      const t = DBT || tv, full = fullMode(t) || !!QS.get('full'); cutPlane.constant = full ? 1e4 : ZC; SEC.visible = !full;
      // head position smoothed over 5 samples (no camera jitter on flailing)
      const acc = V3(); if (t < 4.86) { for (let i = -2; i <= 2; i++) { heroUpdate(clamp(t + i * 0.09, 0, 4.85)); hero.group.updateMatrixWorld(true); acc.add(wp(hero.head, 0.3)); } acc.multiplyScalar(0.2); }
      heroUpdate(t); girlUpdate(t); hero.group.updateMatrixWorld(true); girl.group.updateMatrixWorld(true); headW.copy(t < 4.86 ? acc : wp(hero.head, 0.3));
      propsUpdate(t, full); updateSurf(t); if (!full) updateCurtain(t);
      const dusk = smooth(seg(t, 38.1, 38.5)); // sunset
      skyU.top.value.set(0x3f9be8).lerp(C(0x5a5aa8), dusk); skyU.hor.value.set(0xd9ecef).lerp(C(0xffb588), dusk); skyU.sunK.value = dusk; scene.fog.color.set(0xd9ecef).lerp(C(0xffb588), dusk); seaU.k.value = dusk; seaU.time.value = t;
      hemi.color.set(0xeaf4ff).lerp(C(0xffe0d0), dusk); hemi.intensity = lerp(1.55, 1.35, dusk); sun.color.set(0xfff0d8).lerp(C(0xffbe8c), dusk); sun.intensity = lerp(2.5, 2.2, dusk); fill.color.set(0xd8e6ff).lerp(C(0xffd8c0), dusk); fill.intensity = lerp(0.75, 1.3, dusk);
      const q = setCam(cam, t); sun.target.position.set(q[0], 0, 0); sun.position.set(q[0] - lerp(6, 11, dusk), lerp(18, 9, dusk), lerp(11, 5, dusk)); sun.target.updateMatrixWorld();
      // motion blur only on fast moves
      const cut = CK.some((k) => k[4] === 'cut' && t >= k[0] && t - 1 / 30 < k[0]); let vx = 0, vy = 0; if (!cut && t > 0.04 && !DBG) { setCam(camPrev, t - 1 / 30); const v = V3(...q); const a = v.clone().project(cam), b = v.clone().project(camPrev); vx = clamp((a.x - b.x) * 0.25, -0.05, 0.05); vy = clamp((a.y - b.y) * 0.25, -0.05, 0.05); if (Math.hypot(vx, vy) < 0.008) vx = vy = 0; } blur.uniforms.vel.value.set(vx, vy); blur.enabled = vx !== 0 || vy !== 0;
      const fz = smooth(seg(t, 3.5, 3.58)) * (1 - smooth(seg(t, 4.02, 4.15))), film = t >= 4.86 && t < 8.75 ? 1 : 0;
      grade.uniforms.time.value = t; grade.uniforms.film.value = film; grade.uniforms.sat.value = 1.08 - fz * 0.95; grade.uniforms.tint.value.set(1 + dusk * 0.03, 1 - fz * 0.03, 1 - dusk * 0.05); grade.uniforms.fade.value = smooth(seg(t, 41.6, 42)) * 0.0;
      composer.render();
      const toe = hero.feet.map((o) => wp(o)); hud[POSTER ? 'poster' : 'draw'](t, cam, { hero, girl, hip: st.hip, headP: wp(hero.head, 0.3), feetP: toe[0].clone().add(toe[1]).multiplyScalar(0.5), toe, voidP: st.voidP || st.hip });
    },
  };
}
