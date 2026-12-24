// «Акула во дворе» — back-yard shark pool in section, plasticine chef, 9:16, 30 fps. Times = voice-over times (audio/shark_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { makeSoftHighlights, STYLE1_BLOOM } from '../style1.js';
import { SharkHUD } from './shark_hud.js';
import { puffTex } from './train_models.js';
import { makeHouse, makeFence, makeTree } from './bus_models.js';
import { makeShovel, makeBush, makeGarland } from './well_models.js';
import { makeFish, makeSeaweed, makeStarfish, makeShell } from './raft_models.js';
import { V3, sm, metal, box, cyl, shadowAll, L, WET, GLEAM, wetify, wetAll, worldBox, makeShark, makeSkewer, makeMangal, makeCoral, makeReefRock, makeBlockWall, makeGlass, makeSteelLadder, makeHoseTube, makeSledge, makeRod, makeTable, dressChef, waveY, makeWaterSurface, makeCurtain } from './shark_models.js';

export const DURATION = 41.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const { P, ZB, ZC, D, OW, IW, OB, IB, RF, WL, TOP } = L;
const HS = 0.8; // note: in char3d.js brow 'angry' reads as worried and 'worried' as angry (the inner ends go up / down)

// ---------- key times (voice) ----------
const T = { CHOMP: 0.5, LAND0: 1.18, YARD: 2.76, DIG: 3.58, DUG: 5.3, FILL: 5.68, FULL: 6.8, REEF: 6.92, DROP: 8.16, PET: 9.08, BUT: 10.86, SEE: 12.0, SO: 13.48, DIG2: 14.04, DUG2: 15.36, CONC: 15.52, BLIND: 17.24, SO2: 19.82, HIT: 20.72, GLASS: 21.3, NOW: 23.3, LOOK: 25.0, OUT: 26.28, SWIM: 27.6, FREEZE: 28.98, UNF: 31.64, LAD: 32.1, BRIDGE: 33.2, WALK: 33.95, PARTY: 34.9, FRIENDS: 36.2, FISH: 37.55, BITE: 38.3, CATCH: 39.1 };
const SLAMS = [[15.86, -1.7, -1.6], [16.14, 1.7, -1.6], [16.44, 0, -1.2]]; // left, right, back wall
const DROPS = [8.24, 8.44, 8.6, 8.74, 8.86]; // water entry of every shark
const worldT = (t) => (t > T.FREEZE && t < T.UNF ? T.FREEZE : t);
const hookT = (t) => t < T.YARD;

// ---------- post shaders ----------
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } }, vertexShader: VS,
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = { uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.018 }, sat: { value: 1.16 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 } }, vertexShader: VS,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain; c = mix(c, vec3(1.0,0.98,0.94), flash); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease, focus]  ease: 'cut' | 'whip' | null ; focus 'H' = hero's head on the centre line ----------
const CK = [
  // hook
  [0.0, [-0.55, 0.95, 2.3], [0.36, 1.56, -0.9], 55],
  [0.5, [-0.6, 0.98, 2.55], [0.2, 1.52, -0.9], 55],
  [1.1, [-0.3, 1.2, 2.5], [-0.25, 1.2, -0.9], 46],
  [1.7, [-0.3, 1.25, 1.75], [-0.25, 1.15, -0.9], 42, null, 'H'],
  [2.12, [0.0, 0.9, 16.4], [0, -0.75, -1.0], 46, 'whip'],
  [2.7, [0.0, 0.6, 15.2], [0, -0.85, -1.0], 46],
  // digging
  [2.96, [-1.9, 1.7, 6.6], [-3.1, 0.75, 0.2], 42, 'whip'],
  [3.6, [-2.1, 1.6, 6.0], [-3.1, 0.7, 0.2], 42],
  [4.5, [-1.4, 1.6, 10.0], [-2.2, -1.0, -0.6], 46],
  [5.4, [0.0, 3.2, 16.4], [0, -1.5, -1.6], 46],
  // water
  [5.62, [0.0, 1.8, 13.4], [0, -1.0, -0.6], 46, 'whip'],
  [6.72, [0.6, 1.3, 11.8], [0, -1.0, -0.6], 46],
  // reef
  [6.96, [3.6, -1.7, 1.15], [2.9, -2.9, -3.6], 58, 'whip'],
  [8.0, [3.2, -2.0, 0.35], [2.4, -2.95, -4.4], 56],
  // sharks
  [8.2, [0.0, 2.6, 14.2], [0, 0.1, -1.2], 46, 'whip'],
  [9.04, [0.0, 1.2, 13.4], [0, -0.7, -1.2], 46],
  [9.08, 'PETC', 'PETT', 50, 'cut'],
  [10.84, 'PETC', 'PETT', 46],
  // only fins
  [10.86, [0.25, 2.4, 1.6], [-0.2, -0.05, -3.9], 55, 'cut'],
  [11.96, [0.1, 2.25, 1.3], [-0.2, -0.05, -3.9], 53],
  [12.0, [0.9, 1.05, -7.4], [-0.1, 0.12, -1.35], 42, 'cut', 'H'],
  [13.42, [0.4, 1.0, -7.1], [-0.1, 0.14, -1.35], 40, null, 'H'],
  // deeper
  [13.5, [0.0, 1.5, 7.4], [0, 0.55, 0], 44, 'cut'],
  [14.1, [0.0, 1.3, 7.6], [0, 0.35, 0], 44],
  [15.36, [0.0, -1.7, 8.6], [0, -2.2, 0], 44],
  [17.0, [0.9, -1.1, 9.2], [0, -1.75, 0], 44],
  [17.3, [-1.75, -2.3, 7.2], [-1.75, -2.55, 0.3], 40, 'whip'],
  [19.74, [-1.75, -2.35, 6.3], [-1.75, -2.55, 0.3], 39],
  // glass
  [19.98, [0.5, -2.1, 6.9], [0.0, -2.35, -1], 44, 'whip'],
  [21.2, [0.3, -2.1, 6.5], [0.0, -2.3, -1], 44],
  [22.1, [0.0, -1.7, 8.4], [0.0, -1.9, -1], 45],
  [23.24, [-1.6, -0.6, 13.6], [0.0, -1.6, -1], 45],
  [23.3, [0.55, -2.15, 3.3], [-0.1, -2.6, -1.0], 47, 'cut'],
  [24.8, [0.35, -2.2, 2.9], [-0.1, -2.6, -1.0], 46],
  [25.05, [0.05, -1.95, 3.0], [-0.02, -2.35, -2.6], 50, 'whip'],
  [26.24, [0.05, -1.95, 2.7], [-0.02, -2.3, -2.6], 48],
  // the way out
  [26.5, [2.3, 0.3, 13.2], [2.3, -1.3, 0], 46, 'whip'],
  [27.5, [2.35, 0.3, 12.8], [2.35, -1.25, 0], 46],
  [27.72, [2.8, 0.25, 7.4], [3.0, -0.5, 0], 44, 'whip'],
  [28.98, [3.0, 0.1, 6.7], [2.95, -0.45, 0], 44],
  [31.5, [5.0, 0.7, 5.9], [2.95, -0.2, 0], 44],
  // ladder + bridge
  [31.78, [0.8, -1.5, 9.0], [0.45, -1.95, -0.6], 44, 'whip'],
  [32.7, [0.9, -1.4, 8.6], [0.6, -1.7, -0.6], 44],
  [33.6, [1.6, 0.6, 9.2], [1.6, 0.15, -0.6], 45],
  [34.7, [3.0, 1.7, 7.6], [3.3, 0.55, -0.8], 45],
  // party
  [34.98, [0.0, 1.2, 15.6], [0, -1.0, -1], 45, 'whip'],
  [36.1, [0.0, 0.6, 14.2], [0, -1.2, -1], 45],
  [36.34, [0.15, -2.0, 7.0], [0, -2.4, -0.8], 45, 'whip'],
  [37.42, [-0.1, -2.1, 6.3], [0, -2.45, -0.8], 45],
  // fishing
  [37.68, [3.9, 1.5, 6.6], [3.2, 0.45, -0.4], 44, 'whip'],
  [38.4, [3.8, 1.4, 6.1], [3.2, 0.5, -0.4], 44],
  [39.75, [3.7, 1.5, 6.0], [3.25, 0.5, -0.4], 44],
  [41.35, [1.75, 1.6, 16.6], [1.6, -0.6, -1.0], 45],
  [41.5, [1.75, 1.6, 16.5], [1.6, -0.6, -1.0], 45],
];
function makeCam(resolve) { return (ct) => { const ev = (v) => (typeof v === 'string' ? resolve[v](ct) : v); let i = 0; while (i < CK.length - 1 && CK[i + 1][0] <= ct) i++; const a = CK[i], b = CK[i + 1];
  const aim = (p, tg, key = a) => { const f = key && key[5] ? resolve.focus(key[5]) : null; if (!f) return tg; const d = Math.hypot(tg[0] - p[0], tg[2] - p[2]); const fx = f[0] - p[0], fz = f[2] - p[2], fd = Math.hypot(fx, fz) || 1; return [p[0] + fx / fd * d, tg[1], p[2] + fz / fd * d]; };
  if (!b || b[4] === 'cut') { const p = ev(a[1]); return [p, aim(p, ev(a[2])), a[3]]; }
  const u = clamp((ct - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
  const pa = ev(a[1]), ta = ev(a[2]), pb = ev(b[1]), tb = ev(b[2]); const p = pa.map((v, j) => lerp(v, pb[j], k)); const A = aim(p, ta), B = aim(p, tb, b); return [p, A.map((v, j) => lerp(v, B[j], k)), lerp(a[3], b[3], k)]; }; }
const isWhip = (t) => { let i = 0; while (i < CK.length - 1 && CK[i + 1][0] <= t) i++; return CK[i + 1]?.[4] === 'whip'; };
const isCutNear = (t) => CK.some((k) => k[4] === 'cut' && Math.abs(t - k[0]) < 0.034);

// ---------- two-bone IK (from duel.js) ----------
const _m4 = new THREE.Matrix4();
function ik2(upper, lower, l1, l2, target, pole, bend) { const par = upper.parent; par.updateMatrixWorld(true); const inv = _m4.copy(par.matrixWorld).invert(); const Tt = target.clone().applyMatrix4(inv), Pp = pole.clone().applyMatrix4(inv), O = upper.position.clone();
  const dv = Tt.sub(O); let d = dv.length(); const n = dv.normalize(); d = clamp(d, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.003); const pp = Pp.sub(O); pp.sub(n.clone().multiplyScalar(pp.dot(n))); if (pp.lengthSq() < 1e-8) pp.set(0, 0, 1); pp.normalize();
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); const u = n.clone().multiplyScalar(Math.cos(a)).add(pp.clone().multiplyScalar(Math.sin(a))); const E = u.clone().multiplyScalar(l1); const f = n.clone().multiplyScalar(d).sub(E).normalize();
  const Y = u.clone().negate(); const Z = f.clone().sub(u.clone().multiplyScalar(f.dot(u))); if (Z.lengthSq() < 1e-8) Z.copy(pp).negate(); Z.normalize(); if (bend < 0) Z.negate(); const X = new THREE.Vector3().crossVectors(Y, Z);
  upper.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); const ang = Math.acos(clamp(f.dot(u), -1, 1)); lower.rotation.set(bend > 0 ? -ang : ang, 0, 0); }

// ---------- shark loop: outer lane there, inner lane back (closed curve around the dry island) ----------
const LOOP = new THREE.CatmullRomCurve3([[-4.0, -0.7], [-4.05, -2.6], [-3.85, -4.7], [-2.8, -5.8], [0, -5.95], [2.8, -5.8], [3.85, -4.7], [4.05, -2.6], [4.0, -0.7], [3.35, 0.2], [2.7, -0.7], [2.7, -2.3], [2.05, -3.3], [0, -3.5], [-2.05, -3.3], [-2.7, -2.3], [-2.7, -0.7], [-3.35, 0.2]].map(([x, z]) => V3(x, 0, z)), true, 'centripetal'); LOOP.arcLengthDivisions = 600;
const LLEN = LOOP.getLength(); const SPEED = 1.45;
const U_BACK = (() => { let best = 0, bd = 9; for (let i = 0; i < 400; i++) { const p = LOOP.getPointAt(i / 400); const d = Math.hypot(p.x - 0.1, p.z + 5.95); if (d < bd) { bd = d; best = i / 400; } } return best; })();
const loopU = (i, t) => { const u = U_BACK + (t - 9.95) * SPEED / LLEN + i * 0.2; return u - Math.floor(u); };
const yawAt = (u) => { const q = LOOP.getTangentAt(u - Math.floor(u)); return Math.atan2(q.x, q.z); };

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe6f4, 45, 220);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.08, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, dusk: { value: 0 } };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float dusk; varying vec3 vP; float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(1.0,0.68,0.66), dusk), smoothstep(0.52,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.65);
        float st = step(0.9975, n(floor(vP.xz/(vP.y+0.3)*170.0))) * smoothstep(0.15, 0.4, vP.y); c += vec3(st) * dusk * 0.8; gl_FragColor = vec4(c,1.0); }` })));
  const hemi = new THREE.HemisphereLight(0xe8f2ff, 0x9a8a68, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.7); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const fill = new THREE.DirectionalLight(0xd4e6ff, 0.75); fill.position.set(-3, 2, 18); scene.add(fill);
  const roomL = new THREE.PointLight(0x66e0ff, 0, 7, 1.4); roomL.position.set(0, -1.2, -0.6); scene.add(roomL);
  const warmL = new THREE.PointLight(0xffb060, 0, 8, 1.3); warmL.position.set(0, -0.7, 0.4); scene.add(warmL);
  const coalL = new THREE.PointLight(0xff6a20, 1.2, 2.6, 1.6); scene.add(coalL);

  // ---------- materials ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8), tConc = TX.concrete(3, '#a8a69e'), tSand = TX.sand(10);
  const soilM = wetify(new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 }), 1.1);
  const soilTop = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, roughness: 0.95 });
  const concM = new THREE.MeshStandardMaterial({ map: tConc.map, bumpMap: tConc.bump, bumpScale: 1.5, roughness: 0.85 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });

  // ---------- static ground ----------
  const G = new THREE.Group(); scene.add(G); const add = (geo, mat, par = G) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  add(worldBox(-30, -P, -16, 0, ZB - 1, ZC), soilM); add(worldBox(P, 30, -16, 0, ZB - 1, ZC), soilM); add(worldBox(-P, P, -16, -D, ZB - 1, ZC), soilM); add(worldBox(-P, P, -D, 0, ZB - 1, ZB), soilM);
  { const s = new THREE.Shape(); s.moveTo(-70, -ZC); s.lineTo(-P, -ZC); s.lineTo(-P, -ZB); s.lineTo(P, -ZB); s.lineTo(P, -ZC); s.lineTo(70, -ZC); s.lineTo(70, 90); s.lineTo(-70, 90); s.closePath(); const g = new THREE.ShapeGeometry(s); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.5, uv.getY(i) / 2.5); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, grassM); m.position.y = 0.004; m.receiveShadow = true; G.add(m); }
  // front lawn: only for the reverse shot from the back channel
  const FRONT = new THREE.Group(); scene.add(FRONT); { const g = new THREE.PlaneGeometry(140, 60, 40, 20); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 56, uv.getY(i) * 24); g.rotateX(-Math.PI / 2); g.translate(0, 0.004, 30 + 4.2); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; FRONT.add(m); add(worldBox(-30, 30, -2, 0, 4.2, 5), soilM, FRONT); for (const s of [-1, 1]) { add(worldBox(s < 0 ? -30 : P, s < 0 ? -P : 30, -2, 0, ZC, 4.2), soilM, FRONT); const sg = new THREE.PlaneGeometry(30 - P, 4.2 - ZC); const su = sg.attributes.uv; for (let i = 0; i < su.count; i++) su.setXY(i, su.getX(i) * 10, su.getY(i) * 1.1); sg.rotateX(-Math.PI / 2); sg.translate(s * (30 + P) / 2, 0.004, (ZC + 4.2) / 2); const sm2 = new THREE.Mesh(sg, grassM); sm2.receiveShadow = true; FRONT.add(sm2); } FRONT.add(makeFence(-16, 15, 16, 15)); for (const [x, z, h, s] of [[-6, 17, 6, 12], [5, 19, 7, 13], [11, 14, 5, 15], [-12, 13, 5, 16]]) { const t = makeTree(h, s); t.position.set(x, 0, z); FRONT.add(t); } const h2 = makeHouse(7, 5, '#c8dcea', '#4a5a7a', 8); h2.position.set(-1.5, 0, 24); h2.rotation.y = Math.PI; FRONT.add(h2); }
  // section decor: stones, roots, bone, chest
  { const r = rng(17); const stM = sm(0xa8988a, { flatShading: true, roughness: 0.95 }); for (let i = 0; i < 190; i++) { const x = -12 + r() * 24, y = -0.25 - Math.pow(r(), 1.2) * 12; if (Math.abs(x) < P + 0.1 && y > -D - 0.1) continue; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04 + r() * 0.1, 0), stM); s.position.set(x, y, ZC); s.scale.z = 0.4; s.rotation.z = r() * 3; G.add(s); }
    const rootM = sm(0x6a4628); for (let i = 0; i < 34; i++) { let x = (r() < 0.5 ? -1 : 1) * (P + 0.2 + r() * 6), y = -0.03; const pts = [V3(x, y, ZC + 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.08 + r() * 0.14; pts.push(V3(x, y, ZC + 0.004)); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.012, 5), rootM); m.scale.z = 1; G.add(m); }
    const bone = new THREE.Group(); const bm = sm(0xf4eedc); cyl(bone, 0.05, 0.05, 0.6, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const a of [-1, 1]) for (const b of [-1, 1]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), bm); s.position.set(a * 0.32, b * 0.05, 0); bone.add(s); } bone.position.set(-1.5, -5.6, ZC); bone.rotation.z = 0.35; G.add(bone);
    const chest = new THREE.Group(); box(chest, 0.7, 0.4, 0.4, sm(0x7a4a22), 0, 0, 0, 0.03); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 16, 1, false, 0, Math.PI), sm(0x8a5a2a)); lid.rotation.z = Math.PI / 2; lid.position.y = 0.2; chest.add(lid); box(chest, 0.72, 0.06, 0.42, metal(0xd8b040), 0, 0.05, 0); chest.position.set(1.9, -6.2, ZC - 0.12); chest.rotation.z = -0.18; G.add(chest); }
  // grass blades + flowers (static part)
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals(); const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const mkGrass = (N, fn, seed) => { const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(seed); let n = 0; const greens = [0x6fae3e, 0x82bd4a, 0x5a9434, 0x93c85a, 0x7aae44]; for (let i = 0; i < N * 4 && n < N; i++) { const p = fn(r); if (!p) continue; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(p[0], -0.01, p[1]), q, V3(1.2, 0.09 + r() * 0.15, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)])); n++; } gr.count = n; gr.receiveShadow = true; gr.frustumCulled = false; return gr; };
  FRONT.add(mkGrass(20000, (r) => { const x = -11 + r() * 22, z = ZC + Math.pow(r(), 1.2) * 13; return Math.abs(x) < P + 0.03 && z < 4.23 ? null : [x, z]; }, 15));
  G.add(mkGrass(22000, (r) => { const x = -13 + r() * 26, z = ZC - Math.pow(r(), 1.25) * 17; return Math.abs(x) < P + 0.03 && z > ZB - 0.03 ? null : [x, z]; }, 5));
  { const r = rng(9); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 1), sm(0xffffff), 260); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let n = 0; for (let i = 0; i < 260; i++) { const x = -12 + r() * 24, z = ZC - 0.2 - r() * 14; if (Math.abs(x) < P + 0.15 && z > ZB - 0.15) continue; m4.makeTranslation(x, 0.16 + r() * 0.1, z); fl.setMatrixAt(n, m4); fl.setColorAt(n, col.setHex([0xffffff, 0xffe066, 0xc77dff, 0xff6b6b][i % 4])); n++; } fl.count = n; G.add(fl); }
  // yard
  { const h = makeHouse(8, 5.5, '#f6dfb4', '#b0402e', 3); h.position.set(-4.2, 0, -13.5); h.rotation.y = 0.12; G.add(h); G.add(makeFence(-15, -18, 15, -18)); G.add(makeFence(10.5, -18, 10.5, ZC - 0.1)); G.add(makeFence(-10.5, -18, -10.5, ZC - 0.1));
    for (const [x, z, hh, s] of [[6.6, -11, 6.2, 2], [-9, -8.5, 5.2, 4], [9, -5.5, 4.8, 6], [2.6, -20, 7.5, 5], [12, -22, 8, 8], [-13, -22, 8, 9]]) { const t = makeTree(hh, s, 0x5aa03c); t.position.set(x, 0, z); G.add(t); } for (const [x, z, s, sd] of [[-6.4, -7.6, 1.1, 11], [6.2, -7.7, 1.0, 12], [7.9, -2.4, 0.9, 14], [-8.0, -3.0, 1.0, 13]]) { const b = makeBush(sd, s); b.position.set(x, 0, z); G.add(b); }
    // inflatable ring + sun lounger by the pool
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.13, 16, 36), new THREE.MeshStandardMaterial({ map: canvasTex(256, 32, (g, w, hh2) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff4a5a'; g.fillRect(i * w / 8, 0, w / 8 + 1, hh2); } }), roughness: 0.35 })); ring.rotation.x = -Math.PI / 2 + 0.1; ring.position.set(5.9, 0.14, -4.2); ring.castShadow = true; G.add(ring); }

  // ---------- dynamic ground: ring fills, island ----------
  const fillU = []; const mkFill = (x0, x1, z0, z1, n, seed) => { const g = new THREE.Group(); const b = add(worldBox(x0, x1, -D, 0, z0, z1), soilM, g); const cap = new THREE.Mesh(worldBox(x0, x1, -0.03, 0.004, z0, z1, 2.5, false), grassM); cap.receiveShadow = true; g.add(cap); const gr = mkGrass(n, (r) => [lerp(x0, x1, r()), lerp(z0, z1, r())], seed); g.add(gr); scene.add(g); return { g, cap, gr, b }; };
  const e = 0.004; const fL = mkFill(-P, -OW, ZB, ZC - e, 2200, 21), fR = mkFill(OW, P, ZB, ZC - e, 2200, 22), fB = mkFill(-OW, OW, ZB, OB, 1500, 23); const core = mkFill(-IW, IW, IB, ZC - e, 1100, 24);
  add(worldBox(-OW, OW, -D, RF, OB, ZC), soilM); // island base
  const soilWalls = [worldBox(-OW, -IW, RF, 0, OB, ZC), worldBox(IW, OW, RF, 0, OB, ZC), worldBox(-IW, IW, RF, 0, OB, IB)].map((g) => { const w = new THREE.Group(); add(g, soilM, w); scene.add(w); return w; });
  const wallCaps = new THREE.Group(); for (const [a, b, c, d] of [[-OW, -IW, OB, ZC], [IW, OW, OB, ZC], [-IW, IW, OB, IB]]) { const m = new THREE.Mesh(worldBox(a, b, -0.03, 0.004, c, d, 2.5, false), grassM); m.receiveShadow = true; wallCaps.add(m); } wallCaps.add(mkGrass(420, (r) => { const x = lerp(-OW, OW, r()), z = lerp(OB, ZC, r()); return Math.abs(x) < IW && z > IB ? null : [x, z]; }, 31)); scene.add(wallCaps);

  // ---------- pool interior: sand, reef ----------
  const reef = new THREE.Group(); scene.add(reef);
  const sandG = new THREE.PlaneGeometry(P * 2, ZC - ZB, 80, 70); sandG.rotateX(-Math.PI / 2); sandG.translate(0, -D + 0.12, (ZC + ZB) / 2 - 0.006); { const p = sandG.attributes.position, uv = sandG.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, -D + 0.12 + 0.07 * Math.sin(x * 2.3 + z) + 0.05 * Math.sin(z * 3.1 - x)); uv.setXY(i, x / 2.5, z / 2.5); } sandG.computeVertexNormals(); }
  const sand = new THREE.Mesh(sandG, wetify(new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.5, roughness: 0.95 }))); sand.receiveShadow = true; scene.add(sand);
  const corals = [], sways = []; { const r = rng(66); const spots = []; for (let i = 0; i < 300 && spots.length < 46; i++) { const x = -P + 0.4 + r() * (P * 2 - 0.8), z = ZB + 0.4 + r() * (ZC - ZB - 0.7); if (Math.abs(x) < OW + 0.4 && z > OB - 0.4) continue; if (spots.some(([a, b]) => Math.hypot(a - x, b - z) < 0.72)) continue; spots.push([x, z]); }
    spots.forEach(([x, z], i) => { const g = new THREE.Group(); const k = i % 7; const edge = Math.min(P - Math.abs(x), z - ZB); const s = clamp(1.25 - edge * 0.22, 0.75, 1.2); if (k === 5) { g.add(makeReefRock(0.42 * s, i)); const c = makeCoral(i % 5, i, 0.6); c.position.y = 0.2; g.add(c); if (c.userData.sway) sways.push(c.userData.sway); } else if (k === 6) { const w = makeSeaweed(1.0 + r() * 0.5, i); w.scale.set(1.6, 1, 1.6); wetAll(w); g.add(w); sways.push(w.userData.sway); } else { const c = makeCoral(k, i, s); g.add(c); if (c.userData.sway) sways.push(c.userData.sway); } g.position.set(x, -D + 0.1, z); g.rotation.y = r() * 6; reef.add(g); corals.push({ g, t0: T.REEF + 0.04 + clamp((1 - z) / 7) * 0.6 + r() * 0.18 }); });
    for (let i = 0; i < 9; i++) { const sf = i % 2 ? makeShell() : makeStarfish([0xff6a4a, 0xffb02a, 0xff5a9a][i % 3]); wetAll(sf); const x = (i % 2 ? 1 : -1) * (2.3 + r() * 2.1), z = 1.1 - r() * 2.5; sf.position.set(x, -D + 0.24, z); reef.add(sf); } }
  const fishes = Array.from({ length: 14 }, (_, i) => { const f = makeFish([0xff9a1f, 0xffd21f, 0x4ac8ff, 0xff5a7a, 0xb07aff][i % 5], 0.85 + hash(i) * 0.6); wetAll(f); scene.add(f); return f; });
  const sharks = [0, 1, 2, 3, 4].map((i) => { const s = makeShark({ collar: i === 0 ? 0xe8302a : null }); s.scale.setScalar([1, 0.95, 1.05, 0.9, 0.98][i]); scene.add(s); return s; });
  const surf = makeWaterSurface(ZB, ZC - 0.004); scene.add(surf); const surfF = makeWaterSurface(ZC - 0.004, 4.2); FRONT.add(surfF); surfF.material.userData.U = surf.material.userData.U; const curtain = makeCurtain(); scene.add(curtain); const WU = surf.material.userData.U, WUF = null;

  // ---------- concrete, glass, ladder, bridge ----------
  const conc = [makeBlockWall(-OW - 0.012, -IW + 0.03, RF, TOP, OB - 0.012, ZC + 0.012, 'x', concM), makeBlockWall(IW - 0.03, OW + 0.012, RF, TOP, OB - 0.012, ZC + 0.012, 'x', concM), makeBlockWall(-IW, IW, RF, TOP, OB - 0.012, IB + 0.03, 'z', concM)]; conc.forEach((c) => scene.add(c));
  const concIn = conc.map((c, i) => { wetAll(c); return c; });
  const floorM = new THREE.Mesh(worldBox(-IW, IW, RF - 0.05, RF + 0.012, IB, ZC + 0.01, 2.2, false), concM); floorM.receiveShadow = true; scene.add(floorM);
  const tileT = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#f4efe4' : '#3f8fb0'; g.fillRect(i * w / 4, j * h / 4, w / 4, h / 4); g.strokeStyle = 'rgba(40,60,70,0.35)'; g.lineWidth = 4; g.strokeRect(i * w / 4, j * h / 4, w / 4, h / 4); } }, [1.6, 1.7]);
  const tiles = new THREE.Mesh(new THREE.PlaneGeometry(IW * 2, ZC - IB), new THREE.MeshStandardMaterial({ map: tileT, roughness: 0.35 })); tiles.rotation.x = -Math.PI / 2; tiles.position.set(0, RF + 0.016, (ZC + IB) / 2); tiles.receiveShadow = true; scene.add(tiles);
  const gh = TOP - RF; const glass = new THREE.Group(); { for (const s of [-1, 1]) { const g = makeGlass(0.13, gh, ZC - OB); g.position.set(s * (OW + IW) / 2, (TOP + RF) / 2, (ZC + OB) / 2); glass.add(g); } const g = makeGlass(IW * 2 + 0.05, gh, 0.13); g.position.set(0, (TOP + RF) / 2, (OB + IB) / 2); glass.add(g); } scene.add(glass);
  const LX = 1.22, LZ = -0.95, LR = 0.95, LN = [Math.cos(LR), -Math.sin(LR)]; const ladder = makeSteelLadder(gh + 0.75); scene.add(ladder);
  const BZ = -0.9, BW = 0.8; const bridge = Array.from({ length: 5 }, (_, i) => { const w = (P + 0.55 - IW) / 5; const g = new THREE.Group(); const p = makeGlass(w - 0.02, 0.09, BW, { deck: true }); g.add(p); const rm = new THREE.MeshStandardMaterial({ color: 0xe4eaee, metalness: 0.5, roughness: 0.22 }); const s = -1; cyl(g, 0.018, 0.018, 0.62, rm, 0, 0.33, s * BW / 2, 10); const r = cyl(g, 0.022, 0.022, w, rm, 0, 0.64, s * BW / 2, 10); r.rotation.z = Math.PI / 2; shadowAll(r); g.userData.x = IW + (i + 0.5) * w; scene.add(g); return g; }); const BY = TOP + 0.05, BTOP = BY + 0.045;
  const stepB = box(G, 0.5, 0.26, 0.9, sm(0xb8783c), P + 0.85, 0.13, BZ, 0.02); stepB.castShadow = true;

  // ---------- props ----------
  const mangal = makeMangal(); scene.add(mangal); const skL = makeSkewer(), skR = makeSkewer(), skB = makeSkewer(), skF1 = makeSkewer(), skF2 = makeSkewer(); [skL, skR, skB, skF1, skF2].forEach((s) => scene.add(s));
  const shovel = new THREE.Group(); { const s = makeShovel(); s.rotation.x = -Math.PI / 2; s.scale.setScalar(1.35); shovel.add(s); } scene.add(shovel); const sledge = makeSledge(); scene.add(sledge);
  const nozzles = [0, 1].map((i) => { const g = new THREE.Group(); const n = cyl(g, 0.035, 0.06, 0.34, metal(0xe8b83a, 0.3), 0, 0, 0.12, 16); n.rotation.x = Math.PI / 2; shadowAll(g); scene.add(g); return g; }); const hoses = [-1, 1].map((s) => { const h = makeHoseTube([V3(s * 0.62, 0.86, -0.42), V3(s * 0.72, 0.5, -0.75), V3(s * 0.6, 0.05, -1.1), V3(s * 1.1, 0.05, -1.7), V3(s * 1.2, -0.2, -2.3), V3(s * 1.6, -1.2, -4.5), V3(s * 1.9, -0.2, -6.9), V3(s * 2.4, 0.06, -8.5)]); scene.add(h); return h; });
  const jetM = new THREE.MeshStandardMaterial({ color: 0xa8ecff, emissive: 0x4ab8e0, emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.88 }); const jets = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), jetM); scene.add(m); return m; });
  const table = makeTable(); table.position.set(-1.05, RF + 0.016, 0.55); table.rotation.y = 0.25; scene.add(table);
  const rod = makeRod(); scene.add(rod); const lineM = new THREE.MeshBasicMaterial({ color: 0xffffff }); const catchF = makeFish(0xffb01f, 1.7); scene.add(catchF); const fline = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), lineM); scene.add(fline); const bobber = new THREE.Group(); { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), sm(0xe8302a, { roughness: 0.3 })); const w = new THREE.Mesh(new THREE.SphereGeometry(0.077, 18, 8, 0, 6.29, 0, 1.4), sm(0xffffff, { roughness: 0.3 })); bobber.add(b, w); cyl(bobber, 0.01, 0.01, 0.12, sm(0x222222), 0, 0.12, 0, 6); } scene.add(bobber);
  const garl = [makeGarland(-IW, IW, TOP - 0.05, IB + 0.12, 12), makeGarland(-IW, IW, TOP - 0.02, 0.9, 12)]; garl.forEach((g) => { g.children.forEach((c) => c.geometry.type === 'SphereGeometry' && c.scale.setScalar(1.7)); scene.add(g); }); const lawnG = makeGarland(-8, 8, 2.6, -7.6, 26); lawnG.children.forEach((c) => c.geometry.type === 'SphereGeometry' && c.scale.setScalar(2.6)); for (const x of [-8, 0, 8]) cyl(lawnG, 0.05, 0.06, 2.7, sm(0x8a5a32), x, 1.35, -7.65, 10); scene.add(lawnG); const bulbs = [...garl, lawnG].flatMap((g) => g.userData.bulbs);

  // ---------- people ----------
  const hero = new Char3D({ smooth: true, coat: '#2fa8c8', pants: '#33507e', shoes: '#f4f4f4', sole: '#e8302a', coatLen: 0, hair: '#5a321c', skin: '#f2c49b', cuff: '#ffffff' }); dressChef(hero);
  const f1 = new Char3D({ smooth: true, coat: '#ff6a9a', skirt: '#ffd24a', coatLen: 0, hair: '#e8a838', skin: '#f6cfae', cuff: '#ff6a9a', shoes: '#ffffff' });
  const f2 = new Char3D({ smooth: true, coat: '#6ac84a', pants: '#5a4a3a', shoes: '#3a3a3a', coatLen: 0, hair: '#2a1e16', skin: '#e8b48a', cuff: '#6ac84a', mustache: '#2a1e16' }); f2.spine.children[0].scale.set(1.14, 1, 0.9);
  const f3 = new Char3D({ smooth: true, coat: '#a86ae8', pants: '#2e3a5a', shoes: '#ff9a1f', coatLen: 0, hair: '#a8502a', skin: '#f2c8a8', cuff: '#a86ae8' });
  const people = [hero, f1, f2, f3]; people.forEach((c, i) => { scene.add(c.group); c.group.scale.setScalar(HS * [1, 0.96, 1.02, 0.94][i]); });
  // plasticine look (people + sharks)
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const ch of people) ch.group.traverse((o) => { if (!o.isMesh || o === ch.faceMesh || done.has(o.material) || o.material.transparent || o.material.metalness > 0.3 || o.material.map) return; const m = o.material; done.add(m); m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6; m.roughness = 0.5; m.needsUpdate = true; });
    for (const s of sharks) { const m = s.children[0].material; m.bumpMap = clayBump; m.bumpScale = 3; m.map = clayTone; m.needsUpdate = true; } }

  // ---------- particles ----------
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; };
  const dirt = inst(new THREE.DodecahedronGeometry(0.06, 0), sm(0x7a5234, { roughness: 1 }), 220); const drops = inst(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc8f4ff, emissive: 0x5ac8e8, emissiveIntensity: 0.3, roughness: 0.1 }), 520); drops.castShadow = false;
  const bubs = inst(new THREE.SphereGeometry(0.03, 10, 8), wetify(new THREE.MeshStandardMaterial({ color: 0xe8fcff, roughness: 0.1, emissive: 0x88dcf0, emissiveIntensity: 0.3 })), 120); bubs.castShadow = false;
  const pT = puffTex(); const mkP = (n) => Array.from({ length: n }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pT, color: 0xffffff, transparent: true, depthWrite: false })); scene.add(s); s.renderOrder = 9; return s; }); const smoke = mkP(14), dust = mkP(36);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh); composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: VS, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (!(c.r == c.r && c.g == c.g && c.b == c.b) || max(max(abs(c.r),abs(c.g)),abs(c.b)) > 6e4) c = vec4(0.4,0.5,0.6,1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }' })); // clamp NaN/Inf
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM, 0.5, 0.9)); const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass()); const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade); composer.addPass(makeSoftHighlights());
  const hud = new SharkHUD(renderer, W, Hh);

  // ---------- helpers ----------
  const place = (ch, x, z, yaw, y = 0, pitch = 0) => { ch.group.position.set(x, y + 0.052 * ch.group.scale.y / HS, z); ch.group.rotation.set(pitch, yaw, 0, 'YXZ'); ch.group.visible = true; };
  const armIK = (ch, i, tg, pole) => { const A = ch.arms[i]; ch.group.updateMatrixWorld(true); const sh = A.getWorldPosition(V3(0, 0, 0)); ik2(A, ch.elbows[i], 0.33, 0.37, tg, sh.clone().add(pole), 1); ch.hands[i].rotation.set(0, 0, 0); };
  const handW = (ch, i) => { ch.group.updateMatrixWorld(true); return ch.hands[i].localToWorld(V3(0, -0.045, 0)); };
  const hold = (o, ch, i, dir, up = V3(0, 1, 0)) => { const z = dir.clone().normalize(), x = new THREE.Vector3().crossVectors(up, z).normalize(), y = new THREE.Vector3().crossVectors(z, x); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); o.position.copy(handW(ch, i)); o.visible = true; };
  const DIGP = (t) => { const sw = Math.sin(t * 13); return { spine: [0.42 + sw * 0.18, sw * 0.12, 0], armR: [1.0 + sw * 0.4, 0.1, 0], elbowR: 0.5, armL: [0.8 + sw * 0.4, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.08], legL: [0.35, 0.08], head: [-0.15, 0, 0] }; };
  const IDLE = (t) => ({ spine: [0.02, 0, 0.015 * Math.sin(t * 2.4)], head: [0, 0, 0.03 * Math.sin(t * 2)], hipY: -0.006 * (1 + Math.sin(t * 4)), armR: [0.1, 0.12, 0], armL: [0.1, 0.12, 0], elbowR: 0.3, elbowL: 0.3 });
  const blink = (t, f) => ((t * 0.37 + 0.2) % 1 < 0.035 && f.eyes === 'open' ? { ...f, eyes: 'closed' } : f);
  const setP = (ch, p, f) => { ch.pose(p); ch.setFace({ eyes: 'open', mouth: 'smile', brow: null, ...f }); };
  // scene state
  const digK = (t, a, b) => smooth(seg(t, a, b)) * 0.75 + seg(t, a, b) * 0.25;
  const topL = (t) => (hookT(t) ? -D : -D * digK(t, T.DIG, 4.75)), topR = (t) => (hookT(t) ? -D : -D * digK(t, 4.1, 5.1)), topB = (t) => (hookT(t) ? -D : -D * digK(t, 4.35, T.DUG)), coreTop = (t) => (hookT(t) ? 0 : RF * digK(t, T.DIG2, T.DUG2));
  const fillK = (t) => (hookT(t) ? 1 : smooth(seg(t, T.FILL + 0.12, T.FULL)) * 0.6 + seg(t, T.FILL + 0.12, T.FULL) * 0.4);
  // hook jump path of shark 0
  const jumpAt = (t) => { if (t < T.CHOMP) { const u = t / T.CHOMP; return V3(lerp(1.42, 1.12, u), lerp(2.16, 1.98, u * u), lerp(-1.45, -1.25, u)); } const u = seg(t, T.CHOMP, T.LAND0); return V3(lerp(1.12, -3.3, u), 1.98 + 0.8 * u - 3.05 * u * u, lerp(-1.25, 0.45, Math.pow(u, 0.8))); };

  function poseShark(i, t, wt) { // t = story time
    const s = sharks[i]; const u = loopU(i, wt); const p = LOOP.getPointAt(u); let yaw = yawAt(u); const e2 = 0.012; let dy = yawAt(u + e2) - yawAt(u - e2); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); let curv = clamp(dy / (2 * e2 * LLEN), -0.75, 0.75);
    const deep = -1.15 - ((i * 0.618) % 1) * 1.45 + 0.18 * Math.sin(wt * 0.9 + i * 2); const finY = WL - 0.47 + 0.05 * Math.sin(wt * 1.7 + i); let fk = 0; if (hookT(t)) fk = i === 2 || i === 4 ? 1 : 0; else if (t > 10.85 && t < 13.5) fk = 1; else if (t > 34.9 && t < 36.3) fk = i === 3 ? 1 : 0; else if (t > 37.5) fk = i % 2 ? 1 : 0;
    let y = lerp(deep, finY, fk), pitch = 0, roll = -curv * 0.25, jaw = 0.1 + 0.08 * Math.sin(wt * 2 + i), amp = 1, freq = 1.35, sad = 0, vis = true, x = p.x, z = p.z;
    if (hookT(t)) { if (i === 0) { if (t < T.LAND0 + 0.05) { const a = jumpAt(t), b = jumpAt(t + 0.02); x = a.x; y = a.y; z = a.z; const d = b.sub(a); yaw = lerp(-0.82, -1.3, smooth(seg(t, 0.45, 0.8))); pitch = t < T.CHOMP ? 0.16 : -Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.8; pitch = lerp(0.16, pitch, seg(t, T.CHOMP, 0.7)); curv = 0; roll = 0.12; jaw = t < T.CHOMP - 0.06 ? 1 : lerp(1, 0.02, seg(t, T.CHOMP - 0.06, T.CHOMP + 0.02)) + (t > 0.62 && t < 1.1 ? 0.18 * Math.abs(Math.sin(t * 22)) : 0); amp = 1.2; freq = 2.4; } else if (t < 1.9) vis = false; else jaw = 0.2; } }
    else if (t < DROPS[i] - 0.6) vis = false;
    else if (t < DROPS[i] + 1.2) { const d = t - DROPS[i]; if (d < 0) { y = WL + 0.2 - d * 6 - d * d * 4; pitch = 1.05; jaw = 0.7; amp = 1.6; freq = 3; } else { const k = easeOut(seg(d, 0, 0.45)); const low = Math.min(y, -2.3); y = d < 0.45 ? lerp(WL + 0.2, low, k) : lerp(low, y, smooth(seg(d, 0.45, 1.2))); pitch = 1.05 * (1 - smooth(seg(d, 0.05, 0.5))); jaw = 0.3 * (1 - seg(d, 0, 0.4)) + 0.1; } }
    if (hookT(t) && t > 1.7) { const q = t - 2.25; const [sx, sy, sz, dir, jw] = [[3.1, -3.2, -2.0, -1, 0.2], [3.15, -1.2, -0.3, 1, 0.75], [-3.1, -1.35, -0.4, -1, 0.75], [-3.2, -3.0, -1.6, 1, 0.25], [3.3, -2.5, -0.9, -1, 0.35]][i]; x = sx + dir * 0.7 * q; y = sy; z = sz; yaw = dir * (Math.PI / 2 - 0.35); jaw = jw; curv = 0; roll = 0; pitch = 0; if (i === 0) vis = false; } // both channels of the reveal shot are full of sharks
    if (t > 10.85 && t < 13.5) { const a = (t - 10.86) * 1.15 + i * 2.094 + 0.4; if (i > 2) vis = false; else if (t >= T.SEE) { const q = t - T.SEE; x = [-0.75, 0.2, 0.95][i] + [0.28, -0.3, 0.25][i] * (q - 0.7); z = [-3.2, -3.45, -2.9][i]; yaw = [1, -1, 1][i] * Math.PI / 2; curv = 0; roll = 0; } else { x = -0.05 + 1.25 * Math.sin(a); z = -4.35 + 0.95 * Math.cos(a); yaw = Math.atan2(1.25 * Math.cos(a), -0.95 * Math.sin(a)); curv = -0.7; roll = 0.12; } }
    if (i === 0 && t > T.PET && t < T.BUT) { y = -2.0 + 0.1 * Math.sin(wt * 1.5); jaw = 0.22 + 0.1 * Math.sin(wt * 3); sad = 0.35; }
    if (t > T.BLIND - 0.1 && t < T.SO2 + 0.05) { if (i !== 1) vis = false; else { const bump = [19.0, 19.4].reduce((a, q) => a + (Math.abs(t - q) < 0.17 ? Math.cos((t - q) / 0.17 * Math.PI / 2) : 0), 0); x = -3.02 + bump * 0.14 + 0.02 * Math.sin(wt * 2); z = 0.35; y = -2.55 + 0.05 * Math.sin(wt * 1.6); yaw = Math.PI / 2 - 0.12; curv = 0; roll = 0; jaw = 0.05; sad = 1; amp = 0.55; freq = 0.9; } }
    if (t > T.LOOK && t < T.OUT && i === near) { const k = smooth(seg(t, T.LOOK - 0.4, 25.5)); x = -0.5 + 0.08 * Math.sin(wt * 2); z = lerp(-4.8, -3.5, k); y = -2.1 + 0.05 * Math.sin(wt * 2.2); yaw = 0.12 * Math.sin(wt * 3); curv = 0; roll = 0.1 * Math.sin(wt * 3); jaw = 0.42 + 0.12 * Math.sin(wt * 9); sad = 0.55; amp = 1.2; freq = 2; }
    else if (t > T.LOOK - 0.1 && t < T.OUT && Math.hypot(x + 0.5, z + 4) < 2.1) vis = false;
    if (t > T.SWIM && t < T.UNF) { if (i === 0) { const k = seg(t, 27.75, T.FREEZE); x = lerp(2.35, 3.05, smooth(k)); y = lerp(-3.1, -1.42, smoother(k)); z = 0.25; yaw = Math.PI / 2; pitch = lerp(-0.35, -0.92, smooth(k)); jaw = lerp(0.15, 1, smooth(seg(t, 28.3, 28.85))); curv = 0; roll = 0; amp = 1.5; freq = 2.6; } else if (i === 1) { const k = seg(t, 27.6, T.FREEZE); x = lerp(4.6, 4.05, k); y = lerp(-2.6, -2.35, k); z = -1.3; yaw = -Math.PI / 2 - 0.3; pitch = -0.5; jaw = 0.75; curv = 0; roll = 0; } else if (x > 1.5 && z > -2.6) vis = false; }
    if (t > 37.5) { if (i === 0) { x = 3.45 - 0.05 * (t - 37.5); y = -1.6 + 0.1 * Math.sin(wt * 1.3); z = 0.15; yaw = -Math.PI / 2 + 0.4; pitch = 0; curv = 0; roll = 0; } else { const w = smooth(seg(x, 0.6, 2.0)) * smooth(seg(z, -3.0, -1.8)); y = lerp(y, -3.0, w); } } // the shark just cruises under the anglers
    s.visible = vis; if (!vis) return; s.scale.setScalar([1, 0.95, 1.05, 0.9, 0.98][i] * (hookT(t) && i === 0 ? 1.22 : 1)); s.position.set(x, y, z); s.rotation.set(pitch, yaw, roll, 'YXZ'); s.userData.anim(wt + i * 0.37, { jaw, curv, amp, freq, sad });
    const f = WU.uFins.value[i]; const on = Math.abs(y - (WL - 0.47)) < 0.2 && Math.abs(pitch) < 0.3 ? 1 : 0; f.set(x - Math.sin(yaw) * 0.0, z, yaw, on);
  }
  const near = 2;

  // ---------- splashes: [t, x, z, strength] ----------
  const SPL = [[-0.22, 1.9, -2.6, 1.6], [T.LAND0, -3.3, 0.45, 1.7], ...DROPS.map((t, i) => { const p = LOOP.getPointAt(loopU(i, t)); return [t, p.x, p.z, 1.2]; }), [27.78, 2.25, 0.2, 1.0], [T.BITE, 3.95, 0.4, 0.5], [38.7, 3.9, 0.4, 0.5], [T.CATCH, 3.95, 0.4, 0.9]];

  return {
    render(t) {
      const ts = worldT(t), hk = hookT(ts), wt = ts; const frozen = t > T.FREEZE && t < T.UNF;
      // ---- ground state ----
      const tl = topL(ts), tr = topR(ts), tb = topB(ts), ct = coreTop(ts); const fk = fillK(ts); const lvl = hk || ts > T.FULL ? WL : lerp(-D, WL, fk);
      for (const [f, y, t0] of [[fL, tl, T.DIG], [fR, tr, 4.1], [fB, tb, 4.35], [core, ct, T.DIG2]]) { f.g.position.y = y; f.g.visible = y > -D + 0.01; const grown = f === core ? ts < T.DIG2 : !hk && ts < t0; f.cap.visible = f.gr.visible = grown; }
      const cl = SLAMS.map(([q]) => !hk && ts >= q); soilWalls.forEach((w, i) => (w.visible = !cl[i])); wallCaps.visible = hk || ts < 14.3 || !cl[0]; wallCaps.visible = !cl[0];
      core.g.visible = hk || ts < T.CONC + 0.1 || ct > RF; if (!hk && ts > T.DUG2) core.g.visible = false;
      WET.uLvl.value = fk > 0.002 ? lvl : -99; WET.uT.value = wt; const water = fk > 0.002 || hk; surf.visible = water; surf.material.roughness = ts > T.SEE && ts < T.SO ? 0.4 : 0.12; curtain.visible = water; sand.visible = hk || ts > 5.55;
      const dusk = smooth(seg(ts, T.PARTY - 0.1, T.PARTY + 0.35)); WET.uDusk.value = dusk * 0.75;
      WU.uOp.value = ts > 10.8 && ts < 13.5 ? 0.97 : ts > 27.6 && ts < 31.7 ? 0.8 : 0.86; FRONT.visible = ts >= 11.98 && ts < 13.5;
      WU.uFins.value.forEach((f) => (f.w = 0));
      // reef
      corals.forEach(({ g, t0 }) => { const k = hk ? 1 : easeOutBack(seg(ts, t0, t0 + 0.32), 2.4); g.visible = k > 0.01; g.scale.setScalar(Math.max(0.01, k)); }); sways.forEach((f) => f(wt));
      reef.visible = hk || ts > T.REEF - 0.05;
      fishes.forEach((f, i) => { const on = hk || ts > 7.35 + (i % 5) * 0.08; f.visible = on; const u = ((i * 0.213 + wt * 0.022 * (1 + hash(i))) % 1 + 1) % 1; const p = LOOP.getPointAt(u), q = LOOP.getTangentAt(u); f.position.set(p.x + 0.4 * Math.sin(i * 5) , -3.05 + 0.35 * Math.sin(i * 2.7) + 0.08 * Math.sin(wt * 2 + i), p.z + 0.35 * Math.cos(i * 3)); f.position.x = clamp(f.position.x, -P + 0.3, P - 0.3); f.rotation.set(0, Math.atan2(-q.z, q.x) + 0.15 * Math.sin(wt * 6 + i), 0); f.userData.tail.rotation.y = 0.5 * Math.sin(wt * 14 + i); });
      sharks.forEach((_, i) => poseShark(i, ts, wt));
      // ---- concrete / glass ----
      conc.forEach((c, i) => { const q = SLAMS[i][0]; const on = !hk && ts > q - 0.24 && ts < 22.2; c.visible = on; if (!on) return; const k = easeIn(seg(ts, q - 0.24, q)); c.position.y = (1 - k) * 6 + (ts > q ? Math.abs(wobble(ts, q, 5, 14)) * 0.08 : 0);
        c.userData.cells.forEach((m) => { const { c: p0, h, row } = m.userData; const t0 = T.HIT + 0.03 + row * 0.12 + h * 0.25; const d = Math.max(0, ts - t0); if (d <= 0) { m.position.copy(p0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.visible = true; return; } const inx = i === 0 ? 1 : i === 1 ? -1 : 0, inz = i === 2 ? 1 : 0.2; const y = p0.y + 0.4 * d - 7 * d * d; m.position.set(p0.x + inx * (0.35 + h * 0.5) * d * 1.6, Math.max(RF + 0.1, y), p0.z + inz * (0.4 + h * 0.6) * d * 1.6); m.rotation.set(d * 4 * (h - 0.3), d * 2 * h, d * 4 * (0.5 - h)); const sc = 1 - smooth(seg(d, 0.2, 0.6)); m.scale.setScalar(Math.max(0.001, sc * 0.96)); m.visible = sc > 0.02; }); });
      floorM.visible = !hk && ts > 15.6; tiles.visible = ts > 21.35; glass.visible = ts > 19.9;
      GLEAM.uG.value = ts > 21.25 && ts < 22.4 ? lerp(-0.2, 2.0, seg(ts, 21.3, 22.3)) : -5;
      // ladder, bridge
      { const k = seg(ts, T.LAD, T.LAD + 0.28); ladder.visible = ts > T.LAD; ladder.position.set(LX, RF + 0.016 + (1 - easeIn(k)) * 5 + Math.abs(wobble(ts, T.LAD + 0.28, 5, 12)) * 0.08, LZ); ladder.rotation.set(0, LR, -0.045, 'YXZ'); }
      bridge.forEach((g, i) => { const t0 = T.BRIDGE + i * 0.13; const k = easeOutBack(seg(ts, t0, t0 + 0.26), 1.8); g.visible = ts > t0; const x1 = g.userData.x; g.position.set(lerp(x1 - 0.65, x1, k), BY + (1 - clamp(k)) * 0.25, BZ); g.scale.setScalar(clamp(k, 0.01, 1.05)); });
      // ---- lights / sky ----
      { const top = new THREE.Color(0x2f86e8).lerp(new THREE.Color(0x3a3c9a), dusk), hor = new THREE.Color(0xd4eefa).lerp(new THREE.Color(0xffb878), dusk); skyU.top.value.copy(top); skyU.hor.value.copy(hor); skyU.dusk.value = dusk; scene.fog.color.copy(hor);
        const sd = (ts > T.SEE && ts < T.SO ? V3(4, 11, -9) : V3(4.5, 12, 9)).lerp(V3(-9, 6, 8), dusk).normalize(); sun.target.position.set(0, -1, -1); sun.position.copy(sun.target.position).addScaledVector(sd, 40); sun.intensity = lerp(2.7, 1.15, dusk); sun.color.set(0xfff0d6).lerp(new THREE.Color(0xffa060), dusk); hemi.intensity = lerp(1.15, 0.75, dusk); fill.intensity = lerp(0.75, 0.55, dusk);
        roomL.intensity = ts > 21 ? smooth(seg(ts, 21.2, 21.8)) * lerp(3.2, 5.5, dusk) : 0; warmL.intensity = dusk * 9; bulbs.forEach((m, i) => (m.emissiveIntensity = dusk * (2.2 + 1.2 * Math.sin(t * 6 + i * 2)))); garl.forEach((g) => (g.visible = ts > T.PARTY)); lawnG.visible = ts > T.PARTY; table.visible = ts > T.PARTY; }

      // ---- people ----
      [skL, skR, skB, skF1, skF2, shovel, sledge, rod, fline, bobber, catchF, ...nozzles, ...hoses, ...jets].forEach((o) => (o.visible = false)); [f1, f2, f3].forEach((c) => (c.group.visible = false));
      skL.userData.bits.forEach((b) => (b.visible = true)); let gx = -0.1, gz = -0.25, gy = ct, grillOn = true, gSk = 5; const room = RF + 0.016; const H = hero; const PF = V3(0, -1, 0.4);
      const flip = (i, x, y, z) => { armIK(H, i, V3(x, y, z), V3(i ? 0.8 : -0.8, -0.7, -0.2)); };
      const grillPose = (y, tt, face) => { setP(H, { ...IDLE(tt), spine: [0.1, 0, 0.02 * Math.sin(tt * 3)], head: [0.2, 0.12 * Math.sin(tt * 1.7), 0] }, face); place(H, -0.2, -0.95, 0, y); const tw = Math.sin(tt * 5); flip(0, -0.42, y + 0.86 + 0.05 * Math.max(0, tw), -0.66); hold(skR, H, 0, V3(0.05, -0.06 + 0.08 * Math.max(0, tw), 1), V3(Math.sin(tt * 5), 1, 0)); };
      if (hk) { // ===== HOOK =====
        setP(H, { ...IDLE(ts), head: [0, 0, 0] }, {}); place(H, -0.3, -0.98, 0, 0); const eaten = ts > T.CHOMP; const sh = eaten && ts < 1.1 ? 0.03 * Math.sin(ts * 60) * (1 - seg(ts, 0.5, 1.1)) : 0;
        const ty = eaten ? lerp(1.18, 1.12, seg(ts, 0.5, 0.8)) : 1.18; const pull = eaten ? smooth(seg(ts, 1.1, 1.35)) : 0; const f = eaten ? (ts < 1.12 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: ts > 1.4 && ts < 1.47 ? 'closed' : 'wide', mouth: 'scream', brow: 'angry' }) : { eyes: 'happy', mouth: 'grin' };
        setP(H, { ...IDLE(ts), spine: [eaten ? -0.12 * seg(ts, 0.5, 0.65) : 0.05, eaten ? 0 : 0.15, 0], head: [eaten ? -0.05 : 0, eaten ? lerp(-0.7, 0.35, seg(ts, 0.55, 1.1)) * (1 - pull) + 0.45 * pull : 0.3, 0] }, f);
        armIK(H, 1, V3(lerp(0.1, 0.12, pull) + sh, lerp(ty, 1.0, pull), lerp(-0.7, -0.62, pull)), V3(0.6, -0.8, -0.3)); hold(skL, H, 1, V3(lerp(0.5, 0.25, pull), lerp(0.9, 1, pull), lerp(0.25, 0.15, pull))); if (eaten) skL.userData.bits.forEach((b, i) => (b.visible = i < 1));
        flip(0, -0.5, 0.88, -0.68); hold(skR, H, 0, V3(0.05, 0, 1)); if (ts > 1.9) { flip(0, -0.75, 1.55 + 0.05 * Math.sin(ts * 20), -0.7); skR.visible = false; }
      } else if (ts < 5.5) { // ===== DIG =====
        const x = -3.1, z = 0.15; grillOn = false; if (ts < T.DIG) { const k = smooth(seg(ts, 3.2, T.DIG)); setP(H, mixPose({ ...IDLE(ts), armR: [0.6, 0.25, 0], elbowR: 0.9, armL: [0.2, 0.6, 0], elbowL: 1.6, head: [-0.1, 0.1, 0] }, DIGP(ts), k), { eyes: 'open', mouth: 'grin', brow: 'up' }); }
        else setP(H, DIGP(ts), { eyes: 'open', mouth: 'grin', brow: 'worried' }); place(H, x + (ts > T.DIG ? 0.25 * Math.sin(ts * 3) : 0), z, 0.45, tl); const a = handW(H, 0); if (ts > T.DIG - 0.2) { const d = handW(H, 1).sub(a); hold(shovel, H, 0, d.y < -0.1 || ts > T.DIG ? V3(0.35, -0.95 + 0.4 * Math.sin(ts * 13), 0.75) : d, V3(0, 0, 1)); } else hold(shovel, H, 0, V3(0.05, -1, 0.1), V3(0, 0, 1));
        if (ts > 5.0) setP(H, { ...IDLE(ts), armR: [0.15, 2.05 + 0.3, 0], armL: [0.15, 2.05 + 0.3, 0], elbowR: 0.2, elbowL: 0.2 }, { eyes: 'happy', mouth: 'grin' }), (shovel.visible = false);
      } else if (ts < T.REEF) { // ===== FILL =====
        const wob = 0.05 * Math.sin(ts * 26); setP(H, { ...IDLE(ts), spine: [0.0, 0, wob * 0.7], legR: [0.1, 0.22], legL: [0.1, 0.22], hipY: -0.03 }, { eyes: 'happy', mouth: 'grin' }); place(H, 0, -0.75, 0, 0); gx = 0; gz = -1.55; [0, 1].forEach((i) => { const s = i ? 1 : -1; armIK(H, i, V3(s * 0.55, 0.92 + wob * s, -0.5), V3(s, -0.6, -0.4)); hold(nozzles[i], H, i, V3(s, 0.45 + wob, 0.25)); hoses[i].visible = true; const st = seg(ts, T.FILL - 0.02, T.FILL + 0.2); if (st <= 0) return; const p0 = nozzles[i].position.clone().add(V3(s * 0.25, 0.12, 0.06)); const pts = []; const T1 = lerp(0.05, 1, st); const land = Math.max(lvl, -D); const vy = 2.4, vx = 2.4; const tf = (vy + Math.sqrt(vy * vy + 2 * 9 * (p0.y - land))) / 9; for (let k = 0; k <= 16; k++) { const q = k / 16 * tf * T1; pts.push(V3(p0.x + s * vx * q * 1.0, p0.y + vy * q - 4.5 * q * q, p0.z + 0.35 * q)); } jets[i].geometry.dispose(); jets[i].geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.075 + 0.01 * Math.sin(ts * 40), 10); jets[i].visible = true; jets[i].userData.end = pts[16]; });
      } else if (ts < T.PET) { // ===== SHARKS DROP =====
        gx = 0; gz = -1.55; const j = Math.abs(Math.sin(ts * 9)); setP(H, { ...IDLE(ts), armR: [0.15, 2.05 + 0.45 + 0.2 * Math.sin(ts * 14), 0], armL: [0.15, 2.05 + 0.45 - 0.2 * Math.sin(ts * 14), 0], elbowR: 0.3, elbowL: 0.3, head: [-0.15, 0, 0] }, { eyes: 'happy', mouth: 'grin' }); place(H, 0, -0.6, 0, j * 0.12);
      } else if (ts < T.SEE) { // ===== FINS: from behind =====
        setP(H, { ...IDLE(ts), head: [0.12, 0.5 * Math.sin((ts - 10.86) * 3.2), 0], spine: [0.14, 0.15 * Math.sin((ts - 10.86) * 3.2), 0], armR: [1.6, 0.05, 0], elbowR: 2.1 }, { eyes: 'open', mouth: 'flat' }); place(H, -0.55, -1.6, Math.PI, 0); armIK(H, 0, V3(-0.4, 1.36, -1.97), V3(0.9, 0.2, -0.4)); gx = 0.75; gz = -0.9; gSk = 5;
      } else if (ts < T.SO) { const k = smooth(seg(ts, 12.75, 13.1)); setP(H, { ...IDLE(ts), head: [0.1 + 0.15 * k, 0.4 * Math.sin((ts - 12) * 4) * (1 - k), 0.12 * k], armR: [0.35 * k, 0.5 * k + 0.1, 0], armL: [0.35 * k, 0.5 * k + 0.1, 0], elbowR: 0.3 + 0.9 * k, elbowL: 0.3 + 0.9 * k }, { eyes: k > 0.5 ? 'half' : 'open', mouth: k > 0.5 ? 'frown' : 'flat', brow: k > 0.5 ? 'angry' : null }); place(H, -0.2, -1.35, Math.PI, 0); gx = 0.85; gz = -0.6;
      } else if (ts < T.CONC) { // ===== DEEPER =====
        gx = 0.95; gz = -1.5; const dg = ts > T.DIG2 - 0.12; if (!dg) { setP(H, { ...IDLE(ts), armL: [0.15, 2.05 + 0.2, 0], elbowL: 0.5, armR: [0.5, 0.3, 0], elbowR: 0.6, head: [-0.1, 0, 0] }, { eyes: 'wide', mouth: 'grin', brow: 'up' }); place(H, -0.15, 0.15, 0, 0); hold(shovel, H, 0, V3(0.05, -1, 0.1), V3(0, 0, 1)); }
        else { setP(H, DIGP(ts * 1.25), { eyes: 'open', mouth: 'grin', brow: 'worried' }); place(H, -0.15 + 0.4 * Math.sin(ts * 5), 0.15, 0.5 * Math.cos(ts * 5), ct); const yw = 0.5 * Math.cos(ts * 5); hold(shovel, H, 0, V3(Math.sin(yw) * 0.8 + 0.3, -0.95 + 0.4 * Math.sin(ts * 16), 0.8), V3(0, 0, 1)); }
      } else if (ts < T.BLIND - 0.05) { // ===== CONCRETE SLAMS =====
        gx = 0.95; gz = -1.5; const fl = SLAMS.reduce((a, [q]) => a + (ts > q ? Math.exp(-(ts - q) * 7) : 0), 0); const last = ts > 16.75; setP(H, last ? { ...IDLE(ts), armR: [0.5, 0.75, 0], armL: [0.5, 0.75, 0], elbowR: 1.7, elbowL: 1.7, head: [-0.05, 0.3 * Math.sin(ts * 5), 0] } : { ...IDLE(ts), hipY: -0.1 * fl, kneeR: 0.5 * fl, kneeL: 0.5 * fl, legR: [0.3 * fl, 0.08], legL: [0.3 * fl, 0.08], armR: [0.15, 2.05 + 0.2 + 0.2 * fl, 0], armL: [0.15, 2.05 + 0.2 + 0.2 * fl, 0], elbowR: 1.7, elbowL: 1.7, head: [0.2 * fl, 0, 0] }, last ? { eyes: 'happy', mouth: 'grin' } : { eyes: fl > 0.4 ? 'squeeze' : 'wide', mouth: fl > 0.4 ? 'wavy' : 'o', brow: 'up' }); place(H, -0.15, 0.1, 0, room + fl * 0.05);
      } else if (ts < T.SO2) { // ===== CAN'T SEE: ear to the wall =====
        gx = 0.95; gz = -1.5; const b = [19.0, 19.4].reduce((a, q) => a + (ts > q && ts < q + 0.35 ? Math.sin(seg(ts, q, q + 0.35) * Math.PI) : 0), 0); setP(H, { ...IDLE(ts), spine: [0.12 - b * 0.15, 0, 0], head: [0.05, 0.45, 0.0], legR: [0.05, 0.08], legL: [0.12, 0.08] }, { eyes: b > 0.1 ? 'wide' : ts < 18.4 ? 'open' : 'half', mouth: b > 0.1 ? 'o' : 'frown', brow: 'angry' }); place(H, -1.02 + b * 0.05, 0.42, -Math.PI / 2 + 0.25, room); [0, 1].forEach((i) => armIK(H, i, V3(-1.5, room + 1.0 + (i ? 0.02 : 0.08), 0.42 + (i ? -0.22 : 0.22) * -1), V3(0.2, -1, 0))); 
      } else if (ts < T.HIT + 0.9) { // ===== SLEDGEHAMMER into the back wall =====
        gx = 0.95; gz = -0.3; const up = smooth(seg(ts, 20.15, 20.5)), dn = easeIn(seg(ts, 20.55, T.HIT)); const rec = smooth(seg(ts, T.HIT + 0.05, T.HIT + 0.5)); const a = lerp(lerp(0.5, 2.75, up), 1.25, dn); setP(H, { ...IDLE(ts), spine: [lerp(-0.2 * up, 0.35, dn) * (1 - rec), 0, 0], armR: [a, -0.12, 0], armL: [a, -0.12, 0], elbowR: 0.35, elbowL: 0.35, legR: [0.35, 0.05], legL: [-0.3, 0.05], hipY: -0.05, head: [-0.1, 0, 0] }, { eyes: 'open', mouth: 'grin', brow: 'worried' }); place(H, -0.45, -1.02, Math.PI - 0.55, room); const yw = Math.PI - 0.55; const el = lerp(lerp(-0.4, 1.9, up), -0.1, dn); hold(sledge, H, 0, V3(Math.sin(yw) * Math.cos(el), Math.sin(el), Math.cos(yw) * Math.cos(el)), V3(0, 1, 0.01));
      } else if (ts < T.NOW) { gx = 0.95; gz = -1.45; const k = seg(ts, 21.62, 21.9); setP(H, { ...IDLE(ts), armR: [0.15, 2.05 + 0.5 + 0.12 * Math.sin(ts * 12), 0], armL: [0.15, 2.05 + 0.5 - 0.12 * Math.sin(ts * 12), 0], elbowR: 0.25, elbowL: 0.25, head: [-0.12, 0.6 * Math.sin(ts * 3), 0] }, { eyes: 'happy', mouth: 'grin' }); place(H, lerp(-0.45, -0.1, k), lerp(-1.02, -0.1, k), lerp(Math.PI - 0.55, 0, smooth(k)), room + 0.06 * Math.abs(Math.sin(ts * 8)));
      } else if (ts < T.LOOK) { gy = room; gx = -0.1; gz = 0.05; setP(H, { ...IDLE(ts), spine: [0.1, 0, 0.02 * Math.sin(ts * 3)], head: [0.12, 0.4 * Math.sin(ts * 2), 0.05 * Math.sin(ts * 4)] }, blink(ts, { eyes: ts > 24.3 ? 'happy' : 'open', mouth: 'grin' })); place(H, -0.15, -0.68, 0, room); [0, 1].forEach((i) => { const s = i ? 1 : -1, tw = Math.max(0, Math.sin(ts * 5 + i * 2)); flip(i, -0.13 + s * 0.27, room + 0.88 + 0.12 * tw, -0.38); hold(i ? skL : skR, H, i, V3(0.02 * s, 0.14 * tw - 0.04, 1), V3(Math.sin(ts * 6 + i), 1, 0)); }); gSk = 3;
      } else if (ts < T.OUT) { gx = -1.0; gz = 0.2; grillOn = false; setP(H, { ...IDLE(ts), head: [-0.06, 0, 0.08 * Math.sin(ts * 5)], armL: [0.15, 2.05 + 0.35 + 0.4 * Math.sin(ts * 14), 0], elbowL: 0.35 }, { eyes: 'happy', mouth: 'grin' }); place(H, 0.72, -1.0, Math.PI + 0.62, room); armIK(H, 0, V3(0.98, room + 0.95, -1.15), V3(0.8, -0.8, 0)); hold(skL, H, 0, V3(0.1, 1, -0.2)); 
      } else if (ts < T.SWIM) { gx = 0.6; gz = -1.35; const k = smooth(seg(ts, 26.5, 26.8)); setP(H, { ...IDLE(ts), head: [-0.4 * k, 0.35 * k, 0], armL: [0.15, 0.5 + 1.9 * k, 0], elbowL: 0.2, armR: [0.6, 0.5, 0], elbowR: 1.5 }, { eyes: 'wide', mouth: ts > 26.92 ? 'wavy' : 'o', brow: 'angry' }); place(H, -0.2, 0.2, 0.35, room);
      } else if (ts < T.UNF) { // ===== SWIM =====
        gx = 0.6; gz = -1.35; const k = seg(ts, 27.7, T.FREEZE); const c = ts * 13; setP(H, { spine: [-0.15, 0.25 * Math.sin(c), 0], head: [-0.6, -0.85 + 0.12 * Math.sin(c), 0], armR: [2.2 + 1.3 * Math.sin(c), 0.25, 0], armL: [2.2 - 1.3 * Math.sin(c), 0.25, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.35 * Math.sin(c * 1.6), 0.05], legL: [-0.35 * Math.sin(c * 1.6), 0.05], kneeR: 0.35, kneeL: 0.35 }, { eyes: 'wide', mouth: 'scream', brow: 'angry' }); H.group.visible = true; H.group.rotation.set(1.42, Math.PI / 2, 0, 'YXZ'); H.group.position.set(lerp(1.95, 2.3, smooth(k)), WL + 0.0 + 0.03 * Math.sin(c), 0.25);
      } else if (ts < 32.62) { gy = room; gx = -0.6; gz = -0.2; setP(H, { ...IDLE(ts), head: [-0.15, 0.7 * smooth(seg(ts, 32.05, 32.3)), 0], armR: [0.3, 0.4, 0], elbowR: 1.2, armL: [ts > 32.35 ? 0.15 : 0.4, ts > 32.35 ? 2.4 : 0.5, 0], elbowL: ts > 32.35 ? 0.3 : 1.2 }, ts > 32.35 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'open', mouth: 'smile', brow: 'up' }); const k = smooth(seg(ts, 32.35, 32.62)); place(H, lerp(0.05, LX - LN[0] * 0.38, k), lerp(-0.6, LZ - LN[1] * 0.38, k), lerp(0, Math.atan2(LN[0], LN[1]), k), room);
      } else if (ts < T.PARTY + 0.05) { gy = room; gx = -0.6; gz = -0.2; // ===== CLIMB, WALK =====
        const c = seg(ts, 32.62, 33.62), w = seg(ts, 33.62, T.PARTY + 0.05); if (w <= 0) { const y = lerp(room, BTOP, c); const ph = c * Math.PI * 9; setP(H, { spine: [0.08, 0, 0.04 * Math.sin(ph)], legR: [0.7 + 0.5 * Math.sin(ph), 0.08], legL: [0.7 - 0.5 * Math.sin(ph), 0.08], kneeR: 0.9 + 0.4 * Math.sin(ph), kneeL: 0.9 - 0.4 * Math.sin(ph), head: [-0.25, 0, 0] }, { eyes: 'open', mouth: 'grin' }); const lean = (y - room) * 0.045 - 0.36; place(H, LX + LN[0] * lean, LZ + LN[1] * lean, Math.atan2(LN[0], LN[1]), y); [0, 1].forEach((i) => { const s = i ? -1 : 1; const l2 = lean + 0.34 + (y - room) * 0.0; armIK(H, i, V3(LX + LN[0] * l2 - LN[1] * s * 0.2, y + 1.12 + 0.14 * Math.sin(ph + (i ? Math.PI : 0)), LZ + LN[1] * l2 + LN[0] * s * 0.2), V3(-0.6 * LN[0] - LN[1] * s * 0.6, -0.8, -0.6 * LN[1] + LN[0] * s * 0.6)); }); }
        else { const x = lerp(1.05, 4.7, w); const hop = Math.sin(clamp(w * 6) * Math.PI) * 0.12; setP(H, { ...walkPose(w * 22, 0.5), armL: [0.15, 2.05 + 0.4 + 0.2 * Math.sin(ts * 12), 0], elbowL: 0.3 }, { eyes: 'happy', mouth: 'grin' }); place(H, x, lerp(-0.7, BZ, clamp(w * 5)), lerp(2.4, Math.PI / 2 - 0.45, clamp(w * 5)), BTOP + hop); }
      } else if (ts < T.FISH) { // ===== PARTY =====
        gy = room; gx = 0.05; gz = -0.35; const j = (k) => 0.05 * Math.abs(Math.sin(ts * 7 + k)); setP(H, { ...IDLE(ts), spine: [0.06, 0, 0.05 * Math.sin(ts * 7)], head: [0.02, 0.25 * Math.sin(ts * 3), 0.06 * Math.sin(ts * 7)] }, { eyes: 'happy', mouth: 'grin' }); place(H, 0, -1.1, 0, room + j(0)); flip(0, -0.3, room + 0.9, -0.82); hold(skR, H, 0, V3(0, 0.02, 1)); armIK(H, 1, V3(0.42, room + 1.35 + 0.05 * Math.sin(ts * 7), -0.85), V3(0.8, -0.6, 0)); hold(skL, H, 1, V3(0.15, 1, 0.15)); gSk = 4;
        setP(f1, { ...IDLE(ts), spine: [0, 0.1 * Math.sin(ts * 7), 0.07 * Math.sin(ts * 7)], armR: [0.15, 2.05 + 0.3 + 0.2 * Math.sin(ts * 7), 0], elbowR: 0.4 }, { eyes: 'happy', mouth: 'grin' }); place(f1, -1.0, -0.55, 0.45, room + j(1)); armIK(f1, 1, V3(-0.72, room + 0.98, -0.15), V3(0.6, -0.8, -0.2)); hold(skF1, f1, 1, V3(0.05, 1, 0.2));
        setP(f2, { ...IDLE(ts), spine: [0, 0.1 * Math.sin(ts * 7 + 1), -0.06 * Math.sin(ts * 7)], armL: [0.15, 2.05 + 0.3 - 0.2 * Math.sin(ts * 7), 0], elbowL: 0.4 }, { eyes: 'happy', mouth: Math.sin(ts * 12) > 0 ? 'open' : 'grin' }); place(f2, 1.0, -0.35, -0.45, room + j(2)); armIK(f2, 0, V3(0.72, room + 0.98, 0.02), V3(-0.6, -0.8, -0.2)); hold(skF2, f2, 0, V3(-0.05, 1, 0.2));
        setP(f3, { ...IDLE(ts), armR: [0.15, 2.05 + 0.4 + 0.25 * Math.sin(ts * 9), 0], armL: [0.15, 2.05 + 0.4 - 0.25 * Math.sin(ts * 9), 0], elbowR: 0.3, elbowL: 0.3 }, { eyes: 'happy', mouth: 'grin' }); place(f3, 2.45, BZ, 0, BTOP + j(3));
      } else { // ===== FISHING =====
        gy = room; gx = 0.05; gz = -0.35; const bite = ts > T.BITE; const tug = bite ? 0.5 + 0.5 * Math.sin((ts - T.BITE) * 16) : 0; const got = smooth(seg(ts, T.CATCH, T.CATCH + 0.4)); const pull = bite ? smooth(seg(ts, T.BITE, T.BITE + 0.2)) * (1 - 0.75 * got) : 0; const hx = 2.95; setP(H, { ...IDLE(ts), spine: [lerp(0.03, -0.32 + 0.12 * tug, pull), 0, 0], head: [lerp(0.15, -0.02, got), 0, 0], legR: [0.25 * pull, 0.12], legL: [-0.05 * pull, 0.12], kneeR: 0.3 * pull, kneeL: 0.25 * pull, hipY: -0.06 * pull }, got > 0.4 ? { eyes: 'happy', mouth: 'grin' } : bite ? { eyes: 'wide', mouth: 'o', brow: 'up' } : blink(ts, { eyes: 'open', mouth: 'smile' })); place(H, hx, BZ, 0.5, BTOP);
        const hy = BTOP + 0.86 + pull * 0.08 * tug; armIK(H, 0, V3(hx + 0.12, hy - 0.08, BZ + 0.34), V3(-0.9, -0.6, -0.2)); armIK(H, 1, V3(hx + 0.27, hy + 0.03, BZ + 0.45), V3(0.9, -0.7, -0.2)); hold(rod, H, 0, V3(0.85, lerp(0.62, 0.85, pull), 0.7)); rod.userData.bend(V3(0.15, -1, 0.35).applyQuaternion(rod.quaternion.clone().invert()), lerp(0.08, 0.75 + 0.2 * tug * (1 - got), pull) + 0.22 * got); rod.updateMatrixWorld(true); const tip = rod.localToWorld(rod.userData.tip.clone());
        let hk2 = V3(3.95, WL + waveY(3.95, 0.4, wt) + 0.02, 0.42); bobber.visible = true; if (bite) { hk2.x += 0.14 * Math.sin((ts - T.BITE) * 9) * (1 - got); hk2.y -= 0.1 * (1 - got) * (0.5 + 0.5 * Math.sin((ts - T.BITE) * 18)); const sw = got * 0.16 * Math.exp(-(ts - T.CATCH) * 0.5) * Math.sin((ts - T.CATCH) * 5.5); const up = V3(tip.x + Math.sin(sw) * 0.75, tip.y - 0.75 * Math.cos(sw), tip.z); hk2.lerp(up, got); catchF.visible = ts > T.CATCH; catchF.position.copy(hk2); catchF.rotation.set(0, 0.3 * Math.sin(ts * 3), Math.PI / 2 + sw + 0.1 * Math.sin(ts * 22) * Math.exp(-(ts - T.CATCH) * 0.8)); catchF.translateX(-0.34); catchF.userData.tail.rotation.y = 0.6 * Math.sin(ts * 24); } bobber.position.copy(hk2); const d = hk2.clone().sub(tip); fline.visible = true; fline.position.copy(tip).lerp(hk2, 0.5); fline.scale.y = d.length(); fline.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); 
        const p3 = bite && got < 0.4 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'happy', mouth: 'grin' }; setP(f3, { ...IDLE(ts), armR: [bite ? 0.15 : 0.9, (bite ? 2.4 : 0.35) + 0.1 * Math.sin(ts * 14), 0], armL: [bite ? 0.9 : 0.4, 0.2, 0], elbowR: 0.5, elbowL: 0.6, head: [0.1, 0.3, 0] }, p3); place(f3, 1.98, BZ - 0.02, 0.45, BTOP + (bite ? 0.05 * Math.abs(Math.sin(ts * 10)) : 0));
        setP(f1, { ...IDLE(ts), armR: [0.15, 2.05 + 0.4, 0], armL: [0.15, 2.05 + 0.4, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.3, 0.4, 0] }, { eyes: 'happy', mouth: 'grin' }); place(f1, -0.45, -0.75, 0.7, room); setP(f2, { ...IDLE(ts), armR: [0.15, 2.05 + 0.4, 0], armL: [0.5, 0.4, 0], elbowR: 0.4, elbowL: 1.4, head: [-0.3, 0.4, 0] }, { eyes: 'happy', mouth: 'grin' }); place(f2, 0.6, 0.45, 0.6, room);
      }
      const onTool = (o, z) => { o.updateMatrixWorld(true); armIK(H, 1, o.localToWorld(V3(0, 0, z)), V3(0.8, -0.7, -0.3)); }; if (shovel.visible && ((ts > T.DIG && ts < 5.0) || ts > T.DIG2 - 0.12)) onTool(shovel, 0.36); if (sledge.visible) onTool(sledge, 0.16);
      mangal.visible = grillOn; mangal.position.set(gx, ts > T.DUG2 ? room : gy, gz); mangal.userData.glow(wt); mangal.userData.sk.forEach((s, i) => { s.visible = i < gSk && !((skR.visible) && i === 0 && ts < 25) ; s.rotation.z = Math.sin(wt * 0.8 + i) * 0.6; }); coalL.position.set(gx, mangal.position.y + 0.85, gz); coalL.intensity = grillOn ? 0.45 + 0.1 * Math.sin(wt * 13) : 0;

      // ---- particles ----
      let n = 0; const putI = (im, x, y, z, s, r = 0) => { if (n >= im.instanceMatrix.count) return; qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)); m4.compose(V3(x, y, z), qq, V3(s, s, s)); im.setMatrixAt(n++, m4); }; const fin = (im) => { im.count = Math.max(1, n); if (!n) im.setMatrixAt(0, hide); im.instanceMatrix.needsUpdate = true; n = 0; };
      for (const [a, b, rate, src] of [[T.DIG + 0.05, 5.1, 80, (q) => [q > 4.6 ? lerp(-3, 3, hash(q * 77)) : -2.9, topL(q) + 0.2, 0.4 - (q > 4.3 ? hash(q * 31) * 4 : 0)]], [T.DIG2, T.DUG2, 90, (q) => [0.1 + 0.4 * Math.sin(q * 5), coreTop(q) + 0.2, 0.5]]]) { if (ts < a || ts > b + 0.9 || hk) continue; const i0 = Math.max(0, Math.floor((ts - a - 0.9) * rate)), i1 = Math.floor((Math.min(ts, b) - a) * rate); for (let i = i0; i <= i1; i++) { const q = a + i / rate, d = ts - q; if (d < 0 || d > 0.9) continue; const p = src(q); const y = p[1] + (3.2 + hash(i) * 2.6) * d - 7.5 * d * d; putI(dirt, p[0] + (hash(i * 3) - 0.5) * 3.4 * d, y, p[2] + (hash(i * 7) - 0.55) * 1.6 * d, (0.5 + hash(i * 5) * 1.3) * (1 - seg(d, 0.7, 0.9)), d * 9 + i); } }
      fin(dirt);
      for (const [t0, x, z, s] of SPL) { const d = ts - t0; if (d < 0 || d > 1.0) continue; const N = Math.round(80 * s); for (let i = 0; i < N; i++) { const a = hash(i * 1.3 + t0) * 6.283, v = (0.6 + hash(i * 2.7) * 1.5) * Math.sqrt(s), up = (2.2 + hash(i * 4.1) * 3.6) * Math.sqrt(s); const y = WL + up * d - 5.5 * d * d; if (y < WL - 0.05) continue; const pz = z + Math.sin(a) * v * d; putI(drops, x + Math.cos(a) * v * d, y, pz, (0.5 + hash(i * 6.1) * 1.4) * (1 - 0.4 * d)); } }
      if (ts > T.FILL && ts < T.REEF && jets[0].visible) jets.forEach((j, q) => { const p = j.userData.end; for (let i = 0; i < 40; i++) { const d = ((ts * 2.2 + i / 40) % 1) * 0.5; const a = hash(i * 1.9 + q) * 6.283; putI(drops, p.x + Math.cos(a) * d * 1.6, p.y + (1.5 + hash(i) * 1.6) * d - 5 * d * d, p.z + Math.sin(a) * d * 1.2, 0.6 + hash(i * 3)); } });
      if (ts > 27.8 && ts < T.UNF) for (let i = 0; i < 46; i++) { const d = ((ts * 1.8 + i / 46) % 1) * 0.55; const a = hash(i * 1.9) * 6.283; putI(drops, hero.group.position.x + 0.4 + (i % 3 ? 0.7 : -0.9) + Math.cos(a) * d, WL + (1.4 + hash(i) * 1.8) * d - 5 * d * d, 0.25 + Math.sin(a) * d * 0.9, 0.4 + hash(i * 3) * 0.6); }
      fin(drops);
      smoke.forEach((s, i) => { const u = (wt * 0.55 + i / smoke.length) % 1; s.visible = grillOn && !(ts > 9.05 && ts < 10.86); s.position.set(gx + (hash(i) - 0.5) * 0.8 + 0.14 * Math.sin(wt * 1.4 + i) * u, mangal.position.y + 0.8 + u * 0.85, gz + 0.02 + (hash(i * 3) - 0.5) * 0.2); s.scale.setScalar(0.14 + u * 0.36); s.material.opacity = (hk ? 0.1 : 0.17) * Math.sin(Math.PI * Math.min(1, u * 1.15)); s.material.rotation = i + u; });
      dust.forEach((s) => (s.visible = false)); let dk = 0; const puff = (x, y, z, sz, op, col = 0xd8d0c4) => { const s = dust[dk++]; if (!s) return; s.visible = true; s.position.set(x, y, z); s.scale.setScalar(sz); s.material.opacity = op; s.material.color.setHex(col); s.material.rotation = dk; };
      for (const [q, x] of SLAMS) { const d = ts - q; if (hk || d < 0 || d > 0.7) continue; for (let i = 0; i < 9; i++) { const s = (i / 8 - 0.5) * 2; puff(x + (Math.abs(x) > 1 ? -Math.sign(x) * (0.2 + d * 0.9) : s * 1.4), RF + 0.15 + hash(i) * 0.5 + d * 0.5, Math.abs(x) > 1 ? lerp(-1.6, 1.3, i / 8) : IB + 0.3 + d * 0.6, 0.45 + d * 1.1, 0.55 * (1 - d / 0.7)); } }
      { const d = ts - T.HIT; if (d > 0 && d < 1.0) for (let i = 0; i < 20; i++) puff((hash(i) - 0.5) * 3, RF + 0.2 + hash(i * 3) * 2.6 - d * 0.6, IB + 0.35 + hash(i * 5) * 2.4, 0.6 + d * 1.2, 0.5 * (1 - d) * seg(d, 0, 0.08)); }

      // ---- camera ----
      const resolve = { PETC: () => { const s = sharks[0]; const y = s.rotation.y; const k = seg(ts, T.PET, T.BUT); const f = lerp(2.5, 2.0, k); return [s.position.x + Math.sin(y) * f, -1.95 + 0.1 * k, Math.min(-2.62, s.position.z + lerp(3.4, 2.9, k))]; }, PETT: () => { const s = sharks[0]; const y = s.rotation.y; return [s.position.x + Math.sin(y) * 0.42, s.position.y - 0.08, s.position.z + Math.cos(y) * 0.42]; }, focus: (k) => { if (k !== 'H') return null; hero.group.updateMatrixWorld(true); return hero.head.localToWorld(V3(0, 0.3, 0)).toArray(); } };
      const camAt = makeCam(resolve); const [cp, ctg, fov] = camAt(t); const [cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30)); cam.position.set(...cp); cam.lookAt(...ctg); cam.fov = fov;
      if (!DBG) { let sh = 0; for (const [q, a] of [[T.CHOMP, 0.035], [T.LAND0, 0.03], ...SLAMS.map(([q]) => [q, 0.09]), [T.HIT, 0.07], [T.LAD + 0.28, 0.03], [T.BITE, 0.025]]) if (ts > q && ts < q + 0.5) sh += wobble(ts, q, 8, 8) * a; cam.position.y += sh; cam.position.x += sh * 0.5; } else { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      if (water && fk > 0.9) { for (let i = 0; i < 90; i++) { const u = (wt * (0.16 + hash(i) * 0.12) + hash(i * 3)) % 1; const src = i < 34 ? sharks[i % 5] : null; let x = (hash(i * 7) < 0.5 ? -1 : 1) * (OW + 0.3 + hash(i * 11) * (P - OW - 0.6)), z = ZB + 0.4 + hash(i * 13) * 7.4; if (z > ZC - 0.2) z = 0.8; const by = lerp(-D + 0.4, WL - 0.08, u), near = clamp((Math.hypot(x - cam.position.x, by - cam.position.y, z - cam.position.z) - 1.4) / 0.8); /* no giant bubbles right at the lens */ putI(bubs, x + 0.05 * Math.sin(wt * 4 + i), by, z, (0.4 + hash(i * 17) * 0.9) * near); } } fin(bubs);
      const fp = V3(...ctg), a = fp.clone().project(cam), b = fp.clone().project(camPrev); const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); { const l = vel.length(); if (l < 0.012) vel.set(0, 0); else vel.setLength(Math.min(0.07, (l - 0.012) * 1.2)); } if (isCutNear(t) || frozen) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003 && isWhip(t); blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // ---- grade ----
      grade.uniforms.time.value = t; const fz = frozen ? smooth(seg(t, T.FREEZE, T.FREEZE + 0.12)) * (1 - smooth(seg(t, T.UNF - 0.12, T.UNF))) : 0; grade.uniforms.sat.value = 1.16 - fz * 0.72; grade.uniforms.tint.value.set(1 + fz * 0.08, 1 - fz * 0.06, 1 - fz * 0.08); grade.uniforms.vignette.value = 0.28 + fz * 0.25;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - T.FREEZE) / 0.08) * 0.2 + Math.max(0, 1 - Math.abs(t - T.HIT) / 0.06) * 0.15;
      composer.render();
      hud.draw(t, cam, { hero, sharks, near, slams: SLAMS, landed: DROPS.filter((q) => ts > q).length, L: { topL: tl, fill: fk } });
    },
  };
}
