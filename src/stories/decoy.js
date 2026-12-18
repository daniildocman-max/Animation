// «Обманка солдата» — plasticine soldiers, WWII field with a ruined brick wall. 9:16, 30 fps. Times = voice-over times (audio/decoy_voice.mp3).
// Duel axis along x: the hero (Soviet soldier) ends at HP (x = 1.4) facing −x, three enemy soldiers at x ≈ −2.4 face +x.
// The hero's LEFT side looks to +z (main camera side), his RIGHT side to −z. His real right arm is hidden behind his back
// with a pistol; a fake raised right arm (clone of the Char3D arm on a harness) sits on his right shoulder.
// Hook: slow-motion draw + shot from behind, freeze, title, VHS rewind (stateT). Flashback (sepia) behind the wall: comrades
// strap the fake arm on. Reveal: camera orbits to the hero's back. Finale: three shots, enemies fall, comrades pop up.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, wobble, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { putHat, makeSoftHighlights, setSoftHighlights, makeStar, STYLE1_BLOOM } from '../style1.js';
import { DecoyHUD } from './decoy_hud.js';
import { steelHelmet, makeHair, makeSandbag } from './spy_models.js';
import { makeRifle } from './clip_models.js';
import { flashTex } from './duel_models.js';
import { puffTex } from './train_models.js';
import { V3, sm, metal, box, cyl, sph, shadowAll, makePistol, makeRuinWall, makeCrater, makeBarbedWire, makeBirch, makeStencilCrate, makeFakeArm } from './decoy_models.js';

export const DURATION = 30.2;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- key times (voice) ----------
const T_HOOK = 0.6, T_REW = 1.45, T_REW1 = 1.8;
const T_OUT = 2.6, T_STOP = 6.3, T_RAG0 = 6.42, T_RAG1 = 8.5, T_REL = 8.64, T_SAFE = 9.02, T_LOW0 = 10.22, T_LOW1 = 11.3, T_SUS = 12.26, T_TRAP = 13.52;
const T_FB0 = 14.08, T_COM = 14.78, T_ATT0 = 15.35, T_ATT1 = 16.3, T_MAC0 = 16.38, T_MAC1 = 17.95, T_FB1 = 18.0, T_UP = 18.88;
const T_REAL = 20.72, T_HID = 21.76, T_GUN = 23.08, T_RELAX = 23.62, T_DRAW = 25.6, SHOTS = [26.0, 26.5, 26.98], T_END = 27.7;
const stateT = (t) => (DBT ? DBT : t < T_HOOK ? 25.75 + t * 0.42 : t < T_REW ? 26.03 : t < T_REW1 ? lerp(26.03, T_REW1, smooth(seg(t, T_REW, T_REW1))) : t);
const isFB = (ts) => ts >= T_FB0 && ts < T_FB1;

// ---------- layout ----------
const CS = 0.85;
const HP = V3(1.4, 0, 0.3), YH = -Math.PI / 2;                     // hero: final spot
const H_PATH = [V3(5.15, 0, 1.1), V3(5.1, 0, 2.3), V3(3.3, 0, 1.55), HP]; // out from behind the wall
const HF = V3(6.35, 0, -0.45);                                        // hero in the flashback (faces +z)
const C1F = V3(5.2, 0, -0.25), C2F = V3(6.75, 0, -1.12);             // comrades in the flashback
const C1E = V3(4.95, 0, -1.12), C2E = V3(4.95, 0, -0.52);            // comrades in the finale (behind the gap in the wall)
const EP = [V3(-2.2, 0, -0.55), V3(-2.6, 0, 0.3), V3(-2.2, 0, 1.15)]; // enemies
const WX = 4.3, WZ0 = -2.4, WZ1 = 1.6;                                 // wall
const WPROF = [[-2.4, 1.2], [-1.8, 2.0], [-1.45, 1.85], [-1.3, 1.0], [-0.35, 0.95], [-0.1, 1.6], [0.5, 2.15], [1.1, 2.2], [1.6, 1.3]];
const wallH = (z) => { for (let i = 0; i < WPROF.length - 1; i++) { const a = WPROF[i], b = WPROF[i + 1]; if (z <= b[0]) return lerp(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]))); } return WPROF[WPROF.length - 1][1]; };

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, sepia: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, vhs, sepia; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (sepia > 0.0) { float s = dot(c, vec3(0.299,0.587,0.114)); vec3 sp = vec3(s * 1.08 + 0.04, s * 0.92 + 0.02, s * 0.7); c = mix(c, sp, sepia); }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08 + sepia * 0.03);
      c = mix(c, flashCol, flash); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, mode]; pos/target: array or (ts) => array; 'cut' hard cut, 'whip' fast move ----------
// functions are filled in init() (they track characters)
const F = {};
const CK = [
  [0.0, [3.75, 1.4, -1.75], [1.15, 1.2, 0.1], 40],
  [0.6, [3.35, 1.36, -1.5], [1.15, 1.2, 0.1], 38],
  [0.601, [-1.35, 1.45, -0.75], [1.4, 1.45, 0.15], 40, 'cut'],
  [1.45, [-1.1, 1.46, -0.65], [1.4, 1.48, 0.15], 39],
  [1.451, [-4.4, 2.45, 1.0], [4.4, 0.7, 0.45], 46, 'cut'],
  [1.8, [-4.4, 2.45, 1.0], [4.4, 0.7, 0.45], 46],
  [2.7, [-4.15, 2.35, 0.9], [4.4, 0.75, 0.45], 44],
  [3.05, 'B', 'Bt', 40, 'whip'],
  [3.3, 'B', 'Bt', 40],
  [3.9, 'C', 'Ct', 33],
  [4.62, 'C2', 'Ct', 32],
  [4.95, [-4.3, 1.95, 2.75], [1.0, 1.05, 0.3], 46, 'whip'],
  [6.25, [-4.0, 1.9, 2.55], [1.2, 1.1, 0.3], 45],
  [6.55, [-0.65, 1.6, 1.65], [1.4, 1.5, 0.3], 40, 'whip'],
  [8.55, [-0.45, 1.58, 1.45], [1.4, 1.52, 0.3], 39],
  [8.85, [1.0, 1.7, 0.95], [-2.4, 1.35, 0.3], 46, 'whip'],
  [10.15, [0.8, 1.68, 0.9], [-2.4, 1.33, 0.3], 45],
  [10.4, [0.45, 1.55, 2.95], [-2.4, 0.95, 0.3], 46, 'whip'],
  [11.45, [0.3, 1.52, 2.8], [-2.4, 0.95, 0.3], 45],
  [11.75, 'H', 'Ht', 34, 'whip'],
  [13.95, 'H2', 'Ht', 32],
  [14.3, [6.05, 1.75, 3.4], [5.9, 1.25, -0.6], 46, 'whip'],
  [16.2, [6.0, 1.68, 3.0], [5.95, 1.35, -0.6], 44],
  [16.55, 'J', 'Jt', 34, 'whip'],
  [17.999, 'J2', 'Jt', 33],
  [18.001, [-2.1, 1.55, 0.65], [1.4, 1.62, 0.22], 40, 'cut'],
  [18.25, [-1.95, 1.55, 0.6], [1.4, 1.62, 0.22], 40],
  [20.1, 'L', 'Lt', 39],
  [23.55, 'L', 'Lt', 40],
  [23.85, [3.5, 1.3, -0.4], [-2.3, 1.15, 0.6], 44, 'whip'],
  [25.5, [3.3, 1.28, -0.35], [-2.3, 1.15, 0.6], 43],
  [25.7, [-0.95, 1.35, -1.45], [1.3, 1.35, 0.1], 44, 'whip'],
  [26.3, [-0.8, 1.35, -1.3], [1.3, 1.35, 0.1], 43],
  [26.5, [0.9, 2.15, 3.3], [-2.35, 0.6, 0.3], 46, 'whip'],
  [27.65, [1.0, 2.2, 3.5], [-2.35, 0.6, 0.3], 46],
  [27.95, [-1.6, 1.7, 2.4], [2.3, 1.35, 0.15], 46, 'whip'],
  [30.2, [-1.95, 1.85, 2.75], [2.3, 1.4, 0.15], 46],
];
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
const isWhip = (t) => { for (let i = 1; i < CK.length; i++) if (CK[i][4] === 'whip' && t > CK[i - 1][0] && t <= CK[i][0]) return true; return false; };
const ev = (v, ts) => (typeof v === 'string' ? F[v](ts) : v);
function camAt(t, ts) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'cut' ? 1 : b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      const ap = ev(a[1], ts), bp = ev(b[1], ts), at = ev(a[2], ts), bt = ev(b[2], ts);
      return [ap.map((v, j) => lerp(v, bp[j], k)), at.map((v, j) => lerp(v, bt[j], k)), lerp(a[3], b[3], k)]; } }
  const z = CK[CK.length - 1]; return [ev(z[1], ts), ev(z[2], ts), z[3]];
}
const BEATS = [0.0, T_HOOK, T_OUT + 0.2, T_SAFE, T_TRAP, T_FB0, T_ATT1, T_REAL, T_GUN, T_DRAW, ...SHOTS];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd6e4ee, 30, 140);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.1, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee6) }, hor: { value: new THREE.Color(0xdeecf6) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.78,cl)*smoothstep(0.0,0.3,vP.y)*0.75); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xf0f4ff, 0x8a7a60, 0.7); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4); sun.position.set(-6, 14, 9); sun.target.position.set(1.5, 0, 0); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const fill = new THREE.DirectionalLight(0xe8f0ff, 0.6); fill.position.set(8, 5, -6); fill.target.position.set(1, 1, 0); scene.add(fill, fill.target);
  const front = new THREE.DirectionalLight(0xfff2e4, 0.55); front.position.set(-8, 4, 3); front.target.position.set(1.4, 1.2, 0.3); scene.add(front, front.target);
  const fT = flashTex(); const flashSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: fT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); flashSpr.visible = false; scene.add(flashSpr);
  const flashLight = new THREE.PointLight(0xffc860, 0, 8, 1.6); scene.add(flashLight);
  const puffT = puffTex(); const puffs = []; for (let i = 0; i < 50; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xe8e8e8, transparent: true, opacity: 0.7, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }

  // ---------- world: field, ruined wall, crater, wire, trees ----------
  const G = new THREE.Group(); scene.add(G);
  const tGr = TX.grass(8); tGr.map.repeat.set(90, 90);
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 160, 160), new THREE.MeshStandardMaterial({ map: tGr.map, color: 0xa8cc78, roughness: 0.95 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; G.add(g); }
  // bare earth (enemies' clearing, the hero's trail, rubble by the wall, craters, sandbags): one soft-edged dirt layer; grass grows only outside it
  const DIRT_PATH = [V3(-2.6, 0, 0.3), HP, V3(3.3, 0, 1.55), V3(5.1, 0, 2.3)];
  const segD = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z; const u = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a.x - dx * u, z - a.z - dz * u); };
  const nz = (x, z) => 0.5 + 0.25 * Math.sin(x * 3.1 + z * 1.7) + 0.25 * Math.sin(x * 1.3 - z * 4.2 + 1.5);
  const dirtMask = (x, z) => { let m = smooth(clamp((1 - Math.hypot((x + 3.0) / 2.6, (z - 0.35) / 2.3)) * 4));
    for (let i = 0; i < DIRT_PATH.length - 1; i++) m = Math.max(m, smooth(clamp((0.62 - segD(x, z, DIRT_PATH[i], DIRT_PATH[i + 1])) * 4)));
    m = Math.max(m, smooth(clamp((1.45 - Math.abs(x - WX)) * 3)) * smooth(clamp((Math.min(z - WZ0, WZ1 + 0.3 - z) + 0.3) * 3)));
    m = Math.max(m, smooth(clamp((0.45 - Math.max(Math.abs(x + 6.3) - 0.3, Math.abs(z + 0.35) - 1.7, 0)) * 4)));
    for (const [cx, cz, R] of [[-0.6, -2.6, 1.0], [2.6, 3.6, 0.8]]) m = Math.max(m, smooth(clamp((R * 1.75 - Math.hypot(x - cx, z - cz)) * 3)));
    return clamp(m * (0.85 + 0.3 * nz(x, z))); };
  { const X0 = -7.5, X1 = 6.8, Z0 = -4.2, Z1 = 5.2, PPM = 70; const cw = Math.round((X1 - X0) * PPM), ch = Math.round((Z1 - Z0) * PPM);
    const am = canvasTex(cw, ch, (g, w, h) => { const img = g.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = Math.round(255 * dirtMask(X0 + (i + 0.5) / PPM, Z0 + (j + 0.5) / PPM)); const o = (j * w + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255; } g.putImageData(img, 0, 0); }, [1, 1], false);
    const ts = TX.soil(7, '#9a7a52'); ts.map.repeat.set((X1 - X0) / 2.2, (Z1 - Z0) / 2.2);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ map: ts.map, alphaMap: am, color: 0xc8b090, roughness: 1, transparent: true, depthWrite: false }));
    p.rotation.x = -Math.PI / 2; p.position.set((X0 + X1) / 2, 0.012, (Z0 + Z1) / 2); p.receiveShadow = true; G.add(p); }
  { const r = rng(3); const bladeG = new THREE.ConeGeometry(0.02, 0.18, 3); bladeG.translate(0, 0.09, 0); const NB = 9000; const im = new THREE.InstancedMesh(bladeG, sm(0x6aa83a, { roughness: 0.9 }), NB); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let i = 0; i < NB; i++) { let x, z; do { x = -9 + r() * 20; z = -7 + r() * 13; } while (dirtMask(x, z) > 0.12); q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5)); const s = 0.6 + r() * 0.9; m4.compose(V3(x, 0, z), q, V3(s, s * (0.8 + r() * 0.6), s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.24 + r() * 0.06, 0.55, 0.3 + r() * 0.18)); }
    im.receiveShadow = true; G.add(im); }
  const wall = makeRuinWall(WZ0, WZ1, { thick: 0.38, prof: wallH, nLoose: 16, avoid: (x, z) => (x > 0 ? z > -1.75 : z > 0.75 || (z > -2.15 && z < -1.05)) }); wall.position.x = WX; G.add(wall);
  const crater = makeCrater(1.0, 4); crater.position.set(-0.6, 0, -2.6); G.add(crater);
  const crater2 = makeCrater(0.8, 7); crater2.position.set(2.6, 0, 3.6); G.add(crater2);
  G.add(makeBarbedWire(-7, 9, -4.2));
  { const r = rng(9); for (const [x, z, h] of [[-6, -9, 5.5], [-3.5, -11, 6.2], [0.5, -10, 5.2], [3.5, -12, 6.5], [7.5, -9.5, 5.8], [10, -6, 5], [-9, -7, 5], [12, -11, 6], [-11, 2, 5.5], [-8, 6, 6]]) { const b = makeBirch(h, (x * 7 + z) | 0); b.position.set(x, 0, z); G.add(b); }
    const hM = new THREE.MeshStandardMaterial({ color: 0x8ab860, roughness: 1 }); for (let i = 0; i < 8; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-70 + i * 22 + r() * 6, -4, -55 - r() * 25); hl.scale.set(18 + r() * 12, 8 + r() * 6, 10); G.add(hl); } }
  // sandbags at the enemies' side, crates by the wall (easter egg «ПОДПИШИСЬ»)
  { const r = rng(12); for (let i = 0; i < 7; i++) { const sb = makeSandbag(); const row = i < 4 ? 0 : 1; sb.position.set(-6.3 - (i % 2) * 0.04, 0.12 + row * 0.235, -1.6 + (row ? (i - 4) * 0.86 + 0.43 : i * 0.86)); sb.rotation.y = Math.PI / 2 + (r() - 0.5) * 0.12; sb.castShadow = sb.receiveShadow = true; G.add(sb); } }
  const crate = makeStencilCrate(0.7, 0.42, 0.45, 'ПОДПИШИСЬ'); crate.position.set(3.75, 0, -1.6); crate.rotation.y = -Math.PI / 2 + 0.12; G.add(crate);
  const crate2 = makeStencilCrate(0.55, 0.36, 0.4, null); crate2.position.set(3.8, 0.423, -1.55); crate2.rotation.y = -Math.PI / 2 - 0.1; G.add(crate2);
  // smoke column far away
  const smokeCol = []; for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0x6a6460, transparent: true, opacity: 0.45, depthWrite: false })); scene.add(s); smokeCol.push(s); }

  // ---------- characters ----------
  const KH = '#8f8b5a', KH2 = '#6b6846';
  const GREY = '#878b85', GREY2 = '#6c706a', COLLAR = '#3f4a3c';
  const mkSov = (o, { rifle = false, tilt = 1 } = {}) => {
    const s = new Char3D({ smooth: true, coat: KH, pants: KH2, shoes: '#1c1a18', sole: '#100f0e', coatLen: 0.16, cuff: KH, skin: '#f0c098', hair: '#5a3a22', ...o });
    s.group.scale.setScalar(CS); scene.add(s.group);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.09, 24, 1, true), sm(KH, { side: THREE.DoubleSide })); col.position.y = 0.66; col.scale.z = 0.85; s.spine.add(col);
    for (const sx of [-1, 1]) { box(s.spine, 0.11, 0.1, 0.022, sm(KH), sx * 0.1, 0.44, 0.156, 0.008); box(s.spine, 0.12, 0.035, 0.028, sm(KH), sx * 0.1, 0.49, 0.16, 0.008); sph(s.spine, 0.014, metal(0xc8a040, 0.3), sx * 0.1, 0.475, 0.176); }
    for (let i = 0; i < 3; i++) sph(s.spine, 0.014, metal(0xc8a040, 0.3), 0, 0.6 - i * 0.07, 0.168);
    box(s.hips, 0.5, 0.07, 0.37, sm(0x5a3418, { roughness: 0.55 }), 0, 0.08, 0, 0.02); box(s.hips, 0.09, 0.075, 0.03, metal(0xc8a040, 0.3), 0, 0.08, 0.185, 0.008); { const st = makeStar(0.022, 0xb08a30); st.position.set(0, 0.08, 0.2); s.hips.add(st); }
    for (let i = 0; i < 2; i++) { box(s.arms[i], 0.08, 0.025, 0.13, sm(KH), 0, 0.085, 0, 0.008); box(s.arms[i], 0.082, 0.026, 0.02, sm(0xb8281e), 0, 0.087, 0.05); const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.112, 0.3, 24, 1), sm('#1c1a18', { roughness: 0.45 })); bt.position.y = -0.29; s.knees[i].add(bt); }
    putHat(s, 'pilotka', { color: KH, hair: o.hair || '#5a3a22' });
    if (rifle) { const r = makeRifle(); r.position.set(0.04, 0.05, -0.21); r.position.x *= tilt; r.rotation.set(0.12, 0, -0.38 * tilt); s.spine.add(r); const sl = box(s.spine, 0.04, 0.72, 0.015, sm(0x6a5a3a), 0.0, 0.33, 0.168, 0.005); sl.rotation.z = 0.62 * tilt; }
    shadowAll(s.group); s.group.traverse((m) => { if (m === s.faceMesh) m.castShadow = false; });
    return s; };
  const mkEnemy = (o) => {
    const s = new Char3D({ smooth: true, coat: GREY, pants: GREY2, shoes: '#1c1a18', sole: '#100f0e', coatLen: 0.2, buttons: '#d0d0c4', cuff: GREY2, skin: '#f0c098', hair: '#5a3a22', ...o }); s.group.scale.setScalar(CS); scene.add(s.group);
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 10, 24), sm(COLLAR)); col.rotation.x = Math.PI / 2; col.position.y = 0.66; col.scale.set(1, 0.8, 1); s.spine.add(col);
    for (const sx of [-1, 1]) { box(s.spine, 0.11, 0.1, 0.022, sm(GREY), sx * 0.1, 0.44, 0.156, 0.008); box(s.spine, 0.12, 0.035, 0.028, sm(GREY2), sx * 0.1, 0.49, 0.16, 0.008); }
    box(s.hips, 0.5, 0.07, 0.37, sm(0x1e1c1a), 0, 0.08, 0, 0.02); box(s.hips, 0.08, 0.065, 0.03, metal(0xb8b8b0, 0.3), 0, 0.08, 0.185, 0.008);
    for (let i = 0; i < 2; i++) { box(s.arms[i], 0.08, 0.025, 0.12, sm(GREY2), 0, 0.085, 0, 0.008); const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.112, 0.3, 24, 1), sm('#1c1a18', { roughness: 0.45 })); bt.position.y = -0.29; s.knees[i].add(bt); }
    s.hair.visible = false; s.head.children.filter((m) => m.isMesh && m.geometry.type === 'ConeGeometry').forEach((m) => (m.visible = false));
    s.hairMesh = makeHair(o.hair || '#5a3a22'); s.head.add(s.hairMesh);
    const hm = steelHelmet('#6a6e68'); hm.position.set(0, 0.33, -0.02); hm.rotation.x = -0.22; s.head.add(hm); s.helmet = hm;
    const rf = makeRifle(); rf.scale.setScalar(0.75); s.spine.add(rf); s.rifle = rf;
    shadowAll(s.group); s.group.traverse((m) => { if (m === s.faceMesh) m.castShadow = false; });
    return s; };
  const H = mkSov({ hair: '#6a4426', skin: '#f2c49b' });
  const C1 = mkSov({ hair: '#3a2a1a', skin: '#eab488', mustache: '#3a2a1a' }, { rifle: true, tilt: -1 }); // rifle slung the other way: in the finale it leans away from C2
  const C2 = mkSov({ hair: '#c89848', skin: '#f6caa2', stubble: true }, { rifle: true });
  const E = [mkEnemy({ hair: '#6a4a2a', skin: '#eab488', stubble: true }), mkEnemy({ hair: '#2a2018', mustache: '#4a3020' }), mkEnemy({ hair: '#a8501c', skin: '#f6caa2' })];
  // the hero's kit: pistol in the real right hand, fake right arm + harness
  const fake = makeFakeArm(H); H.spine.add(fake.arm); H.spine.add(fake.harness);
  // the real right arm's shoulder ball / epaulet / stripe coincide with the fake arm's at the same pivot: never draw both
  const realShoulderBall = H.arms[0].children[0], realStrap = H.arms[0].children.filter((o, i) => o.isMesh && i > 1);
  for (const o of realStrap) o.visible = false;
  const pistol = makePistol(); H.hands[0].add(pistol); pistol.position.set(0, -0.045, -0.005); pistol.rotation.set(Math.PI / 2, 0, 0);
  const PQ_NORM = pistol.quaternion.clone();
  // hidden: barrel straight down along the back, top of the slide away from the body (spine frame)
  const PQ_HID_SP = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(-1, 0, 0), V3(0, 0, -1), V3(0, -1, 0)));
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
  const pistolHidden = (k) => { // k = 0 hidden orientation, 1 normal grip
    H.group.updateMatrixWorld(true); H.hands[0].getWorldQuaternion(_qa).invert(); H.spine.getWorldQuaternion(_qb); pistol.quaternion.copy(_qa.multiply(_qb).multiply(PQ_HID_SP)).slerp(PQ_NORM, k); };
  const people = [H, C1, C2, ...E];
  // plasticine look (bumpMap with finger prints + tone map)
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.metalness > 0.5 || o.material.emissiveIntensity > 0.1) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; }); }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  /* clamp NaN/Inf/over-bright pixels before bloom */
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / Hh) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
      bool ok(vec4 c) { return c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; }
      void main() { vec4 c = texture2D(tDiffuse, vUv);
        if (!ok(c)) { vec4 s = vec4(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * px; vec4 q = texture2D(tDiffuse, vUv + o); if (ok(q)) { s += q; n += 1.0; } } c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0); }
        gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const soft = makeSoftHighlights(); composer.addPass(soft);
  const hud = new DecoyHUD(renderer, W, Hh);

  // ---------- helpers ----------
  const place = (ch, p, ry) => { ch.group.position.set(p.x, p.y, p.z); ch.group.rotation.set(0, ry, 0, 'YXZ'); };
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const headWorld = (ch) => { ch.group.updateMatrixWorld(true); return ch.head.localToWorld(V3(0, 0.32, 0.2)); };
  const headC = (ch) => { ch.group.updateMatrixWorld(true); return ch.head.localToWorld(V3(0, 0.3, 0)); };
  const look = (ch, target, p, k = 1) => { ch.group.updateMatrixWorld(true); const hp = ch.spine.localToWorld(V3(0, 1.0, 0)); const d = target.clone().sub(hp); const ry = ch.group.rotation.y;
    const lx = d.x * Math.cos(ry) - d.z * Math.sin(ry), lz = d.x * Math.sin(ry) + d.z * Math.cos(ry); const yaw = clamp(Math.atan2(lx, lz), -1.1, 1.1); const pitch = clamp(Math.atan2(-d.y, Math.hypot(lx, lz)), -0.5, 0.6);
    p.head = [lerp(p.head?.[0] || 0, pitch, k), lerp(p.head?.[1] || 0, yaw, k), p.head?.[2] || 0]; return p; };
  const _m = new THREE.Matrix4();
  function ik(ch, i, target, pole) { ch.group.updateMatrixWorld(true); ikLocal(ch.arms[i], ch.elbows[i], ch.spine.worldToLocal(target.clone()), pole); }
  function ikLocal(arm, elbow, T, pole) { const S = arm.position;
    const d = T.clone().sub(S); const L1 = 0.33, L2 = 0.33; const D = clamp(d.length(), 0.08, L1 + L2 - 0.004); const dn = d.normalize();
    const P = pole.clone(); const w = P.sub(dn.clone().multiplyScalar(P.dot(dn))).normalize();
    const a = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)); const u = dn.clone().multiplyScalar(Math.cos(a)).add(w.multiplyScalar(Math.sin(a)));
    const bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    const Y = u.clone().negate(), Z = dn.clone().sub(u.clone().multiplyScalar(dn.dot(u))).normalize(), X = V3().crossVectors(Y, Z);
    arm.quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); elbow.rotation.set(-bend, 0, 0); }
  // hands-up: hand above the shoulder, elbow out to the side (spine-local)
  const UP_R = V3(-0.43, 1.1, 0.07), UP_L = V3(0.43, 1.1, 0.07), POLE_UR = V3(-1, -0.25, 0.1), POLE_UL = V3(1, -0.25, 0.1);
  // the real right hand hidden behind the back (spine-local, rigid with the torso): elbow tucked in behind the back so it never shows
  // past the silhouette from the front, forearm clear of the coat, hand in the middle of the lower back
  const HID_T = V3(0.0, 0.19, -0.36), HID_POLE = V3(0.4, -0.3, -1);
  const hideArm = () => { ikLocal(H.arms[0], H.elbows[0], HID_T, HID_POLE); pistolHidden(0); };
  const restHand = (ch, i) => ch.hands[i].getWorldPosition(V3());
  const spineW = (ch, x, y, z) => { ch.group.updateMatrixWorld(true); return ch.spine.localToWorld(V3(x, y, z)); };
  const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
  const easeWalk = (x) => { const a = 0.15, v = 1 / (1 - a); x = clamp(x); return x < a ? v * x * x / (2 * a) : x > 1 - a ? 1 - v * (1 - x) * (1 - x) / (2 * a) : v * (x - a / 2); };
  function walkPath(ts, t0, t1, pts) { const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); L.push(l); tot += l; }
    const u = easeWalk(seg(ts, t0, t1)); let d = u * tot; let i = 0; while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; }
    const a = pts[i], b = pts[i + 1]; const pos = a.clone().lerp(b, clamp(d / L[i]));
    // heading = direction of the path between 0.4 m behind and 0.4 m ahead: the body (and the tracking camera) turn smoothly at corners
    const at = (dd) => { dd = clamp(dd, 0, tot); let j = 0; while (j < L.length - 1 && dd > L[j]) { dd -= L[j]; j++; } return pts[j].clone().lerp(pts[j + 1], clamp(dd / L[j])); };
    const dd = u * tot, p0 = at(Math.min(dd - 0.4, tot - 0.8)), p1 = at(Math.max(dd + 0.4, 0.8));
    return { pos, ry: facing(p0, p1), ph: u * tot / 0.42 * Math.PI, moving: ts > t0 && ts < t1, u }; }
  let np = 0; const puff = (pos, sc, op, col = 0xe8e8e8) => { if (np >= puffs.length) return; const s = puffs[np++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.opacity = op; s.material.color.setHex(col); };
  const smokeTrail = (from, ts, t0, n = 6, up = 0.6) => { const u = ts - t0; if (u < 0 || u > 2.2) return; for (let i = 0; i < n; i++) { const a = clamp(u * 1.2 - i * 0.12, 0, 1.5); if (a <= 0) continue; puff(from.clone().add(V3(Math.sin(i * 2.1 + ts) * 0.04 * a, a * up * 0.5, Math.cos(i * 1.7) * 0.03 * a)), 0.05 + a * 0.12, 0.45 * (1 - a / 1.5)); } };
  const muzzleW = () => { H.group.updateMatrixWorld(true); return pistol.userData.muzzle.getWorldPosition(V3()); };
  // enemy rifle (group-local): aimed (k = 1) or lowered (k = 0)
  const RQ = new THREE.Quaternion(), UPV = V3(0, 1, 0);
  // spine-local: the butt rests in front of the chest (aimed) or hangs in front of the coat, muzzle down (lowered) — never inside the body
  const rifleLocal = (k) => { const butt = V3(lerp(-0.15, -0.14, k), lerp(0.3, 0.46, k), lerp(0.26, 0.22, k)); const dir = V3(lerp(0.2, 0.18, k), lerp(-0.85, 0.03, k), lerp(0.45, 1, k)).normalize();
    RQ.setFromUnitVectors(UPV, dir); return { butt, dir, q: RQ.clone() }; };
  const gripW = (e, y) => { e.rifle.updateMatrixWorld(true); return e.rifle.localToWorld(V3(0, y, 0)); };
  // fake arm transforms (spine-local)
  const FA_ON = { p: V3(-0.25, 0.58, 0), q: null, bend: 0 }; fake.arm.position.copy(FA_ON.p); ikLocal(fake.arm, fake.elbow, UP_R, POLE_UR); FA_ON.q = fake.arm.quaternion.clone(); FA_ON.bend = -fake.elbow.rotation.x;
  const FA_HELD = { p: V3(-0.78, 0.22, 0.42), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.45, 0.3, -1.25, 'ZXY')) };
  const hitT = (i) => SHOTS[i] + 0.04;
  const aimEnemy = (ts) => (ts < SHOTS[0] + 0.2 ? 0 : ts < SHOTS[1] + 0.2 ? 1 : 2);
  const chestW = (e) => V3(e.group.position.x, 1.25, e.group.position.z);
  // enemy rifle at the moment of the hit (to fly from there)
  const rifleAt = (i, k) => { const ry = facing(EP[i], HP); const m = new THREE.Matrix4().compose(EP[i], new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(CS, CS, CS));
    m.multiply(new THREE.Matrix4().makeTranslation(0, 0.98, 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.05, 0, 0)));
    const L = rifleLocal(k); return m.multiply(new THREE.Matrix4().compose(L.butt, L.q, V3(0.75, 0.75, 0.75))); };
  // where the dropped rifles and the knocked-off helmets come to rest (on the ground, clear of the bodies and of each other)
  const RIFLE_REST = EP.map((p, i) => ({ p: V3(p.x + 0.1, 0.02, p.z + 0.32), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0))).premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), (i - 1) * 0.18)) }));
  const HELM_REST = [V3(EP[0].x - 1.0, 0.09, EP[0].z - 0.8), V3(EP[1].x - 2.75, 0.09, EP[1].z), V3(EP[2].x - 1.0, 0.09, EP[2].z + 0.8)];

  // ---------- per-frame logic ----------
  function update(t, ts) {
    np = 0; for (const p of puffs) p.visible = false; flashSpr.visible = false; flashLight.intensity = 0;
    const fb = isFB(ts);
    // ===== hero =====
    const hP = { armR: [0, 0.08, 0], armL: [0, 0.08, 0], elbowL: 0.2, elbowR: 0.3, spine: [0.02, 0, 0] }; let upL = 1, waveL = 0; let hF = { eyes: 'open', mouth: 'smile', brow: 'worried' };
    let faOn = 1;
    const jobs = [];
    if (fb) {
      place(H, HF, 0.1);
      const att = smooth(seg(ts, T_ATT0, T_ATT1)); faOn = att;
      const up = smooth(seg(ts, T_ATT1 + 0.1, T_ATT1 + 0.6));
      upL = up;
      hF = { eyes: ts > T_ATT1 + 0.4 ? 'happy' : 'open', mouth: ts > T_ATT1 ? 'grin' : 'smile', brow: null };
      look(H, ts < T_ATT1 ? spineW(H, -0.6, 0.5, 0.3) : V3(6.3, 1.6, 2.6), hP, 0.7);
      jobs.push(hideArm);
    } else {
      // walk out from behind the wall, stop facing the enemies
      const w = walkPath(ts, T_OUT, T_STOP, H_PATH); place(H, w.pos, w.u < 0.82 ? w.ry : lerpAng(w.ry, YH, smooth(seg(w.u, 0.82, 1))));
      if (w.moving) { const wp = walkPose(w.ph, 0.32); hP.legR = wp.legR; hP.legL = wp.legL; hP.kneeR = wp.kneeR; hP.kneeL = wp.kneeL; hP.hipY = wp.hipY; hP.spine = [0.03, wp.spine[1] * 0.5, 0]; }
      // innocent, a little scared
      hF = { eyes: 'open', mouth: ts < T_STOP ? 'smile' : 'smile', brow: 'worried' };
      if (ts > 3.38 && ts < 4.6) { hF = { eyes: 'happy', mouth: 'smile', brow: 'worried' }; hP.head = [0.08, 0, Math.sin(ts * 3) * 0.1]; }
      look(H, ts < T_OUT + 1.2 ? headC(E[1]) : headC(E[1]), hP, ts < 3.38 || ts > 4.6 ? 0.6 : 0.2);
      if (ts >= T_RAG0 && ts < T_RAG1 + 0.4) { const k = smooth(seg(ts, T_RAG0, T_RAG0 + 0.3)) * (1 - smooth(seg(ts, T_RAG1, T_RAG1 + 0.4))); hP.head = [0.1 * k + (hP.head?.[0] || 0), hP.head?.[1] || 0, Math.sin(ts * 4.5) * 0.12 * k]; hF = { eyes: 'open', mouth: Math.sin(ts * 14) > 0 ? 'open' : 'smile', brow: 'worried' }; }
      if (ts >= T_SUS - 0.7 && ts < T_FB0) { hF = { eyes: 'half', mouth: 'smile', brow: 'angry' }; if (ts > T_TRAP - 0.2) hF.mouth = 'grin'; }
      if (ts >= T_FB1) hF = { eyes: 'open', mouth: 'smile', brow: 'worried' };
      if (ts >= T_RELAX + 0.6 && ts < T_DRAW) hF = { eyes: 'half', mouth: 'smile', brow: 'angry' };
      // hidden real arm behind the back → draw → aim → shots → smoke
      if (ts < T_DRAW) jobs.push(hideArm);
      else if (ts < T_END) {
        const k = smooth(seg(ts, T_DRAW, T_DRAW + 0.3)); const ei = aimEnemy(ts);
        jobs.push(() => {
          const aimAt = (i) => { const sh2 = spineW(H, -0.25, 0.58, 0); return sh2.clone().add(chestW(E[i]).sub(sh2).normalize().multiplyScalar(0.6 * CS)); };
          let tgt = aimAt(0); if (ts > SHOTS[0] + 0.15) tgt = aimAt(0).lerp(aimAt(1), smooth(seg(ts, SHOTS[0] + 0.15, SHOTS[1] - 0.12))); if (ts > SHOTS[1] + 0.15) tgt = aimAt(1).lerp(aimAt(2), smooth(seg(ts, SHOTS[1] + 0.15, SHOTS[2] - 0.12)));
          for (const s of SHOTS) if (ts > s && ts < s + 0.3) tgt.y += Math.exp(-(ts - s) * 18) * 0.12 * (1 - Math.exp(-(ts - s) * 60));
          const behind = spineW(H, HID_T.x, HID_T.y, HID_T.z), side = spineW(H, -0.7, 0.3, -0.05);
          const p = k < 1 ? behind.multiplyScalar((1 - k) * (1 - k)).add(side.multiplyScalar(2 * k * (1 - k))).add(tgt.clone().multiplyScalar(k * k)) : tgt;
          ik(H, 0, p, HID_POLE.clone().lerp(V3(-0.4, -1, -0.1), smooth(clamp(k * 1.6)))); pistolHidden(smooth(clamp(k * 1.4))); });
        hF = { eyes: 'half', mouth: 'flat', brow: 'angry' }; hP.spine = [0.02, lerp(0, -0.25 + ei * 0.12, k), 0]; look(H, headC(E[ei]), hP, 0.8);
        if (ts > SHOTS[0] - 0.05) hF.mouth = 'grin';
        // muzzle flashes
        for (const s of SHOTS) if (ts > s - 0.01 && ts < s + 0.09) { jobs.push(() => { const m = muzzleW(); const kk = 1 - seg(ts, s, s + 0.09); flashSpr.visible = true; flashSpr.position.copy(m); flashSpr.scale.setScalar(0.32 * (0.6 + 0.4 * kk)); flashSpr.material.opacity = kk * 0.85; flashSpr.material.rotation = kk * 3; flashLight.position.copy(m); flashLight.intensity = 5 * kk; }); }
        jobs.push(() => { for (const s of SHOTS) smokeTrail(muzzleW(), ts, s + 0.05, 4, 0.4); });
      } else {
        // finale: pistol up to the face, blow the smoke off
        const k = smooth(seg(ts, T_END, T_END + 0.45));
        jobs.push(() => { const sh2 = spineW(H, -0.25, 0.58, 0); const aim = sh2.clone().add(chestW(E[2]).sub(sh2).normalize().multiplyScalar(0.6 * CS)); const face = spineW(H, -0.1, 0.75, 0.45);
          ik(H, 0, aim.lerp(face, k), V3(-0.4, -1, -0.1).lerp(V3(-0.3, -1, 0), k)); });
        const face = spineW(H, -0.1, 0.75, 0.45);
        const blow = ts > 28.05 && ts < 28.85; hF = { eyes: blow ? 'closed' : 'happy', mouth: blow ? 'blow' : 'grin', brow: null };
        if (ts > 29.1) { look(H, headC(C1), hP, 0.5); hF = { eyes: 'happy', mouth: 'grin', brow: null }; } else look(H, face.clone().add(V3(-0.3, 0.1, 0)), hP, 0.3);
        jobs.push(() => { if (ts > 28.05) smokeTrail(muzzleW(), ts, 28.1, 6, 0.6); else smokeTrail(muzzleW(), ts, SHOTS[2] + 0.05, 4, 0.4); });
      }
    }
    // fake arm: held by comrade C1 → attached, raised
    realShoulderBall.visible = faOn < 0.5; fake.harness.visible = faOn > 0.02 || !fb;
    fake.arm.position.copy(FA_HELD.p).lerp(FA_ON.p, faOn); fake.arm.quaternion.copy(FA_HELD.q).slerp(FA_ON.q, faOn); fake.elbow.rotation.set(-lerp(0.2, FA_ON.bend, faOn), 0, 0);
    // ===== comrades =====
    const cP = [{ armR: [0.04, 0.12, 0], armL: [0.04, 0.12, 0], elbowR: 0.22, elbowL: 0.22 }, { armR: [0.04, 0.12, 0], armL: [0.04, 0.12, 0], elbowR: 0.22, elbowL: 0.22 }];
    const cF = [{ eyes: 'open', mouth: 'smile', brow: null }, { eyes: 'open', mouth: 'smile', brow: null }];
    const finale = ts >= T_END + 0.15;
    C1.group.visible = C2.group.visible = fb || finale;
    if (fb) {
      const back1 = smooth(seg(ts, T_ATT1 + 0.25, T_ATT1 + 0.8));
      place(C1, C1F.clone().add(V3(-0.35 * back1, 0, 0.15 * back1)), facing(C1F, HF) + 0.2); look(C1, ts < T_ATT1 ? spineW(H, -0.4, 0.7, 0.2) : headC(H), cP[0], 0.8);
      if (ts < T_ATT1 + 0.25) jobs.push(() => { fake.arm.updateMatrixWorld(true); const a = fake.elbow.localToWorld(V3(0, -0.06, 0)), b = fake.arm.localToWorld(V3(0, -0.14, 0)); // fists on the sleeve's surface, not inside it
        const toC = (p, i) => { const sh = C1.arms[i].getWorldPosition(V3()); return p.clone().add(sh.sub(p).setY(0).normalize().multiplyScalar(0.135)); }; ik(C1, 1, toC(a, 1), V3(1, -0.4, -0.2)); ik(C1, 0, toC(b, 0), V3(-1, -0.4, -0.2)); });
      else { const k = smooth(seg(ts, T_ATT1 + 0.6, T_ATT1 + 0.9)); Object.assign(cP[0], { armL: [lerp(0.04, 1.4, k), 0.25, 0], elbowL: lerp(0.22, 1.7, k) }); cF[0] = { eyes: 'happy', mouth: 'grin', brow: null }; }
      place(C2, C2F, facing(C2F, HF)); look(C2, spineW(H, 0, 0.45, -0.3), cP[1], 0.8); cF[1] = { eyes: 'open', mouth: 'flat', brow: 'angry' };
      if (ts > T_ATT0 + 0.2 && ts < T_ATT1 + 0.3) { const wig = Math.sin(ts * 22) * 0.03; jobs.push(() => { ik(C2, 0, spineW(H, -0.11 + wig, 0.47, -0.23), V3(-1, -0.4, 0)); ik(C2, 1, spineW(H, 0.11 - wig, 0.47, -0.23), V3(1, -0.4, 0)); }); }
      if (ts >= T_ATT1 + 0.3) { cF[1] = { eyes: 'happy', mouth: 'smile', brow: null }; const k = smooth(seg(ts, T_ATT1 + 0.4, T_ATT1 + 0.8)); Object.assign(cP[1], { armR: [lerp(0.04, 1.4, k), 0.25, 0], elbowR: lerp(0.22, 1.7, k) }); }
    } else if (finale) {
      for (const [i, C, P0] of [[0, C1, C1E], [1, C2, C2E]]) { const k = easeOut(seg(ts, T_END + 0.15 + i * 0.18, T_END + 0.55 + i * 0.18)); const pop = wobble(ts, T_END + 0.55 + i * 0.18, 3, 5) * 0.03;
        place(C, P0.clone().add(V3(0, 0, 0)), -Math.PI / 2 + (i ? -0.25 : 0.25)); Object.assign(cP[i], { hipY: lerp(-0.75, 0, k) + pop, kneeR: lerp(1.6, 0.05, k), kneeL: lerp(1.6, 0.05, k), legR: [lerp(0.8, 0, k), 0.05], legL: [lerp(0.8, 0, k), 0.05] });
        const th = smooth(seg(ts, T_END + 0.5 + i * 0.2, T_END + 0.8 + i * 0.2)); if (i === 0) Object.assign(cP[0], { armR: [lerp(0.04, 1.5, th), 0.35, 0], elbowR: lerp(0.22, 1.6, th) }); else Object.assign(cP[1], { armL: [lerp(0.04, 1.5, th), 0.35, 0], elbowL: lerp(0.22, 1.6, th) }); // outer arms: no crossing
        cF[i] = { eyes: 'happy', mouth: Math.sin(ts * 8 + i) > -0.3 ? 'grin' : 'smile', brow: null }; look(C, headC(H), cP[i], 0.7); }
    }
    // ===== enemies =====
    for (let i = 0; i < 3; i++) { const e = E[i]; const P = { armR: [0.04, 0.12, 0], armL: [0.04, 0.12, 0], elbowR: 0.22, elbowL: 0.22, spine: [0.02 + Math.sin(t * 2.1 + i) * 0.012, 0, 0] }; let Fc = { eyes: 'half', mouth: 'flat', brow: 'angry' };
      e.group.visible = !fb; if (fb) continue;
      const ry = facing(EP[i], HP); const hit = hitT(i); const fall = ts > hit ? easeIn(seg(ts, hit, hit + 0.42)) : 0;
      if (fall > 0) { const a = fall * Math.PI / 2; const bounce = ts > hit + 0.42 ? Math.abs(wobble(ts, hit + 0.42, 2.2, 7)) * 0.06 : 0; e.group.position.set(EP[i].x - Math.sin(ry) * fall * 0.35, Math.sin(a) * 0.19 * CS + bounce, EP[i].z - Math.cos(ry) * fall * 0.35); e.group.rotation.set(-a, ry, 0, 'YXZ'); }
      else place(e, EP[i], ry);
      // aim: at the wall, then at the hero; lower after "опасности нет"
      let aimK = 1 - smooth(seg(ts, T_LOW0 + i * 0.15, T_LOW1 + i * 0.1)); if (ts >= T_DRAW + 0.05) aimK = Math.max(aimK, 0.45 * smooth(seg(ts, T_DRAW + 0.1, T_DRAW + 0.45)));
      const aimTgt = ts < T_OUT + 0.3 ? V3(WX - 0.3, 1.2, 0.8) : headC(H).add(V3(0, -0.35, 0));
      if (aimK > 0.01) { const d = aimTgt.clone().sub(EP[i]); P.spine = [0.05, 0, 0]; const yawOff = clamp(Math.atan2(d.x, d.z) - ry, -0.5, 0.5); P.spine[1] = yawOff * aimK; }
      if (ts > T_OUT + 0.25 && ts < T_OUT + 1.1) Fc = { eyes: 'wide', mouth: 'o', brow: 'up' };
      look(e, ts < T_REL ? aimTgt : (ts < T_LOW0 ? headC(E[(i + 1) % 3]) : headC(H)), P, 0.7);
      if (ts >= T_REL) { const k = smooth(seg(ts, T_REL, T_SAFE + 0.3)); Fc = { eyes: 'open', mouth: k > 0.6 ? 'smile' : 'flat', brow: k > 0.5 ? null : 'up' }; }
      let leftOff = false;
      if (ts >= T_RELAX && ts < T_DRAW) { // relaxed: scratch head / laugh / yawn
        if (i === 0) { leftOff = true; const k = smooth(seg(ts, T_RELAX, T_RELAX + 0.4)); jobs.push(() => ik(e, 1, restHand(e, 1).lerp(e.head.localToWorld(V3(0.32, 0.1, -0.12)).add(V3(0, Math.sin(ts * 16) * 0.02, 0)), k), V3(1, 0.3, 0))); Fc = { eyes: 'half', mouth: 'smile', brow: 'worried' }; }
        if (i === 1) { Fc = { eyes: 'happy', mouth: Math.sin(ts * 14) > -0.2 ? 'grin' : 'open', brow: null }; P.head = [-0.25 + Math.sin(ts * 14) * 0.05, P.head[1], 0]; P.spine = [-0.05 + Math.sin(ts * 14) * 0.03, 0, 0]; }
        if (i === 2) { leftOff = true; const k = smooth(seg(ts, T_RELAX + 0.2, T_RELAX + 0.7)) * (1 - smooth(seg(ts, 25.1, 25.45))); jobs.push(() => ik(e, 1, restHand(e, 1).lerp(e.head.localToWorld(V3(0.04, 0.16, 0.42)), k), V3(1, -0.6, 0.2))); P.head = [-0.3 * k, P.head[1], 0]; Fc = { eyes: k > 0.5 ? 'closed' : 'half', mouth: k > 0.3 ? 'o' : 'smile', brow: null }; }
      }
      if (ts >= T_DRAW && ts < hit) Fc = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (fall > 0) { Fc = { eyes: 'x', mouth: 'o', brow: 'up' }; Object.assign(P, { armR: [0.4 + fall * 2.5, 0.95 * fall, 0], armL: [0.4 + fall * 2.5, 0.95 * fall, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.0, 0.1], legL: [0.0, 0.14], head: [0.55 * fall, 0, 0], spine: [0, 0, 0] }); }
      if ((Fc.eyes === 'open' || Fc.eyes === 'half') && blink(t, i * 0.9)) Fc.eyes = 'closed';
      e.pose(P); e.setFace(Fc);
      // rifle
      if (fall <= 0) { if (e.rifle.parent !== e.spine) e.spine.add(e.rifle); const L = rifleLocal(aimK); e.rifle.position.copy(L.butt); e.rifle.quaternion.copy(L.q); e.rifle.scale.setScalar(0.75);
        const wL = smooth(clamp((aimK - 0.62) / 0.33));
        jobs.push(() => { ik(e, 0, gripW(e, lerp(0.2, 0.24, aimK)).add(V3(0, 0.035, 0)), V3(-1, -0.6, -0.3));
          if (!leftOff && wL > 0.001) { const fwd = V3(Math.sin(ry), 0, Math.cos(ry)); const tg = restHand(e, 1).lerp(gripW(e, 0.5).add(V3(0, 0.03, 0)), wL).add(fwd.multiplyScalar(0.12 * Math.sin(Math.PI * wL))); ik(e, 1, tg, V3(1, -0.8, 0)); } }); }
      else { if (e.rifle.parent !== scene) scene.add(e.rifle); const m0 = rifleAt(i, 0.45); const p0 = V3(), q0 = new THREE.Quaternion(), s0 = V3(); m0.decompose(p0, q0, s0); const u = clamp((ts - hit) / 0.75);
        const R = RIFLE_REST[i]; e.rifle.position.copy(p0).lerp(R.p, u); e.rifle.position.y += Math.sin(Math.PI * u) * 0.7; e.rifle.quaternion.copy(q0).slerp(R.q, smooth(u)); if (u < 1) e.rifle.rotateX(u * 6 * (1 - u)); e.rifle.scale.copy(s0); }
      // helmet flies off
      if (fall > 0) { if (e.helmet.parent !== scene) scene.add(e.helmet); const u = clamp((ts - hit) / 0.75);
        const p0 = V3(EP[i].x, (0.98 + 0.7 + 0.33) * CS, EP[i].z), q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.22, ry, 0, 'YXZ')), qf = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry + 1.3 * (i - 1) + 0.4, 0, 'YXZ'));
        e.helmet.position.copy(p0).lerp(HELM_REST[i], easeOut(u)); e.helmet.position.y = lerp(p0.y, HELM_REST[i].y, u) + Math.sin(Math.PI * u) * 0.75; e.helmet.quaternion.copy(q0).slerp(qf, u); if (u < 1) e.helmet.rotateX(Math.sin(Math.PI * u) * 4.5); e.helmet.scale.setScalar(CS); }
      else { if (e.helmet.parent !== e.head) e.head.add(e.helmet); e.helmet.position.set(0, 0.33, -0.02); e.helmet.rotation.set(-0.22, 0, 0); e.helmet.scale.setScalar(1); }
    }
    // faces & poses
    if ((hF.eyes === 'open' || hF.eyes === 'half') && blink(t, 0.4)) hF.eyes = 'closed';
    for (let i = 0; i < 2; i++) if ((cF[i].eyes === 'open') && blink(t, 1.3 + i)) cF[i].eyes = 'closed';
    H.pose(hP); H.setFace(hF); C1.pose(cP[0]); C1.setFace(cF[0]); C2.pose(cP[1]); C2.setFace(cF[1]);
    { const tgt = UP_L.clone().add(V3(Math.sin(ts * 9) * 0.16 * waveL, Math.cos(ts * 18) * 0.03 * waveL, 0)); H.group.updateMatrixWorld(true); const rest = H.spine.worldToLocal(restHand(H, 1)); if (upL > 0.001) ikLocal(H.arms[1], H.elbows[1], rest.lerp(tgt, upL), POLE_UL); }
    for (const j of jobs) j();
  }

  // ---------- camera tracking functions ----------
  const A = (v) => [v.x, v.y, v.z];
  const hH = () => headC(H);
  const rel = (x, y, z) => hH().add(V3(x, y, z).applyAxisAngle(V3(0, 1, 0), H.group.rotation.y)); // hero-local offset (x = his left, z = his front)
  F.B = () => A(rel(1.1, -0.25, 2.7)); F.Bt = () => A(rel(0, -0.45, 0));
  F.C = () => A(rel(0.8, -0.12, 2.3)); F.C2 = () => A(rel(0.7, -0.12, 2.05)); F.Ct = () => A(rel(0, -0.18, 0));
  F.H = () => A(rel(0.8, -0.08, 2.3)); F.H2 = () => A(rel(0.65, -0.1, 1.95)); F.Ht = () => A(rel(0, -0.15, 0));
  const fakeHandW = () => { H.group.updateMatrixWorld(true); return fake.hand.localToWorld(V3(0, -0.04, 0)); };
  F.J = () => A(fakeHandW().add(V3(0.4, 0.0, 1.05))); F.J2 = () => A(fakeHandW().add(V3(0.32, 0.0, 0.85))); F.Jt = () => A(fakeHandW().add(V3(0, -0.04, 0)));
  // orbit from the front to the back of the hero (around his left side, +z), ending low behind him
  F.L = (ts) => { const u = smoother(seg(ts, 20.1, 21.7)); const v = smooth(seg(ts, 21.7, 23.55)); const a = lerp(Math.PI, -0.3, u); const R = lerp(3.0, 2.5, u) - 0.35 * v; return [HP.x + Math.cos(a) * R, lerp(1.55, 1.2, u), HP.z + Math.sin(a) * R + 0.25 * (1 - u)]; };
  F.Lt = (ts) => { const u = smoother(seg(ts, 20.1, 21.7)); return [HP.x, lerp(1.62, 1.12, u), HP.z - 0.05 * u]; };

  return {
    render(t) {
      const ts = stateT(t); const fb = isFB(ts);
      update(t, ts);
      const [cp1, ct1, fov] = camAt(t, ts);
      // smoke column far away
      smokeCol.forEach((s, i) => { const u = ((t * 0.08 + i / smokeCol.length) % 1); s.position.set(-18 + Math.sin(u * 4 + i) * 1.5 + u * 6, 2 + u * 22, -40); s.scale.setScalar(3 + u * 9); s.material.opacity = 0.42 * (1 - u); });
      // ---- grade ----
      grade.uniforms.time.value = t;
      const sep = fb ? smooth(seg(ts, T_FB0, T_FB0 + 0.15)) * (1 - smooth(seg(ts, T_FB1 - 0.1, T_FB1))) : 0;
      grade.uniforms.sepia.value = sep * 0.85;
      const pz = t >= T_HOOK && t < T_REW ? 1 : 0;
      grade.uniforms.sat.value = 1.15 - pz * 0.15 - (t < T_HOOK ? 0.1 : 0);
      const tense = smooth(seg(ts, T_SUS, T_TRAP)) * (1 - smooth(seg(ts, T_FB0 - 0.1, T_FB0))) + smooth(seg(ts, T_RELAX + 1.0, T_DRAW)) * (1 - smooth(seg(ts, SHOTS[2] + 0.3, SHOTS[2] + 0.8)));
      grade.uniforms.tint.value.set(1.02 + pz * 0.03 - tense * 0.04, 1.0 - tense * 0.05, 0.98 + tense * 0.03);
      grade.uniforms.vignette.value = 0.28 + tense * 0.2 + pz * 0.15;
      grade.uniforms.vhs.value = t > T_REW - 0.02 && t < T_REW1 ? 1 : 0;
      const fl = (tt, w = 0.08, a = 0.2) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = t < T_REW ? Math.max(0, 1 - Math.abs(t - T_HOOK) / 0.07) * 0.2 : Math.min(0.2, fl(SHOTS[0]) + fl(SHOTS[1]) + fl(SHOTS[2]) + fl(T_ATT1, 0.08, 0.12));
      grade.uniforms.flashCol.value.set(1, 0.97, 0.9);
      // ---- camera ----
      const [cp0, ct0, fov0] = camAt(t - 1 / 30, ts);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d * (t > T_HOOK && t < T_REW ? 0 : 1);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.06 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.008 + Math.sin(t * 0.37 + 1) * 0.006 + (t > T_HOOK && t < T_REW ? -0.06 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3 || !isWhip(t)) vel.set(0, 0);
      for (const c of CUTS) { const d = t - c; if (d > -0.05 && d < 0.05) vel.set(0.06 * (1 - Math.abs(d) / 0.05), 0); }
      if (t > T_REW - 0.02 && t < T_REW1) vel.set(-0.05, 0.0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      setSoftHighlights(soft, false);
      composer.render();
      hud.draw(t, cam, { ts, fb, H, C1, C2, E, fake, pistol, muzzleW, headC, SHOTS, hitT });
    },
  };
}
