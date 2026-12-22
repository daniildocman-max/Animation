// «Гора» — стиль 4 (блочные персонажи): рыцарь прячется от королевской гвардии внутри заснеженной горы, 9:16, 30 fps.
// Времена = времена озвучки (audio/mountain_voice.mp3). Хук 0–5,95 с — погоня по полю + тизер готовой пещеры (передняя
// половина горы «схлопывается», открывая разрез), с 5,98 — история с начала: гора ещё целая.
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov".
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, block } from '../blocky.js';
import { snowMap } from './snowman_models.js';
import { makeFire } from './well_models.js';
import { makeSoftHighlights } from '../style1.js';
import { MountainHUD } from './mountain_hud.js';
import { V3, sm, metal, box, shadowAll, HOLES, rockMat, makeMountain, makeFir, makeBranch, makePickaxe, makeHalberd, makeSword, makeBanner, makeTent, makeLog, makeSign, makeMug } from './mountain_models.js';

export const DURATION = 47.5;
const DBG = new URLSearchParams(location.search).get('cam')?.split(',').map(Number);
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
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.06);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- герой в хуке: бег по полю к горе ----------
const HOOK = 5.97, runX = (t) => t < 4.7 ? -30 + 5.03 * t : t < 5.12 ? lerp(-6.36, -3.7, seg(t, 4.7, 5.12)) : lerp(-3.7, -0.5, smooth(seg(t, 5.12, 5.62)));
// фронты копания
const inX = (t) => lerp(-4.8, -1.8, seg(t, 6.15, 7.35)), outX = (t) => lerp(1.8, 5.4, smooth(seg(t, 34.0, 35.6)));
const chY = (t) => lerp(2.4, 5.1, smooth(seg(t, 12.3, 13.65))), crX = (t) => lerp(1.2, 3.6, smooth(seg(t, 13.95, 15.1)));
const FIRE = V3(1.05, 0.02, -0.32), CAMP = V3(-6.75, 0.0, -0.55);

// ---------- камера: [t, pos, target, fov, 'whip'] ----------
const CK = [
  [5.97, [-7.6, 1.7, 3.7], [-5.0, 0.95, -0.5], 46],
  [6.5, [-6.9, 1.6, 4.3], [-4.6, 0.95, -0.6], 46],
  [7.35, [-3.2, 1.35, 5.0], [-2.7, 0.85, -0.7], 46],
  [7.8, [-0.3, 1.7, 8.2], [-0.2, 1.3, -1.0], 46],
  [8.4, [-0.1, 1.75, 7.6], [0.0, 1.3, -1.0], 46],
  [8.8, [-7.9, 1.9, 4.6], [-4.75, 0.95, -0.5], 46, 'whip'],
  [9.9, [-8.3, 1.9, 4.9], [-4.9, 1.0, -0.4], 46],
  [10.5, [-9.6, 2.5, 6.6], [-4.7, 1.7, -0.2], 46],
  [10.85, [0.1, 1.45, 5.4], [0.3, 1.15, -0.9], 46, 'whip'],
  [12.2, [0.3, 1.4, 4.7], [0.45, 1.2, -0.8], 46],
  [12.7, [0.7, 2.0, 7.0], [0.7, 2.1, -0.5], 46],
  [13.7, [1.1, 4.0, 6.4], [1.05, 3.9, -0.4], 46],
  [15.0, [2.9, 5.3, 6.6], [2.7, 4.9, -0.4], 46],
  [15.6, [6.2, 6.1, 8.0], [4.0, 5.2, -0.3], 48],
  [17.4, [6.9, 6.4, 8.6], [4.7, 5.6, -0.3], 48],
  [17.75, [-0.6, 1.35, 4.9], [-0.35, 0.95, -1.0], 46, 'whip'],
  [18.45, [-0.5, 1.3, 4.4], [-0.35, 0.95, -1.0], 46],
  [18.85, [-6.6, 1.7, 7.6], [-8.6, 1.2, -0.8], 48, 'whip'],
  [19.9, [-6.2, 1.8, 7.8], [-7.3, 1.2, -0.8], 48],
  [21.2, [-6.3, 1.7, 6.9], [-6.7, 0.95, -0.7], 48],
  [21.8, [-4.6, 1.9, 10.2], [-4.6, 1.25, -0.8], 48],
  [22.65, [-4.4, 1.9, 9.8], [-4.4, 1.25, -0.8], 48],
  [23.05, [-8.1, 1.7, 4.3], [-5.3, 0.85, -0.5], 46, 'whip'],
  [24.3, [-7.7, 1.55, 3.5], [-5.15, 0.75, -0.5], 46],
  [24.8, [-6.5, 1.6, 6.3], [-6.3, 1.1, -0.8], 48],
  [25.85, [-6.4, 1.55, 5.9], [-6.05, 1.05, -0.7], 48],
  [26.2, [-3.6, 1.35, 6.4], [-4.4, 0.95, -0.6], 48, 'whip'],
  [27.45, [-3.5, 1.3, 5.9], [-4.3, 0.95, -0.6], 48],
  [27.8, [-3.2, 1.3, 4.7], [-3.6, 0.85, -0.6], 46],
  [29.9, [-3.4, 1.25, 4.2], [-3.75, 0.85, -0.6], 46],
  [31.2, [-3.6, 1.25, 4.0], [-3.8, 0.85, -0.6], 46],
  [32.95, [-3.3, 1.3, 4.6], [-3.7, 0.9, -0.6], 46],
  [33.3, [0.75, 1.3, 4.4], [0.6, 0.95, -0.7], 46, 'whip'],
  [33.8, [0.9, 1.3, 4.2], [0.7, 0.95, -0.7], 46],
  [34.7, [2.8, 1.3, 4.7], [2.55, 0.9, -0.7], 46],
  [35.3, [4.7, 1.3, 4.9], [4.4, 0.9, -0.7], 46],
  [36.1, [-0.4, 4.0, 29.5], [-0.5, 3.4, -1], 46],
  [37.1, [-0.4, 4.1, 30.5], [-0.5, 3.4, -1], 46],
  [37.45, [-3.7, 1.5, 6.0], [-5.75, 1.0, -0.4], 48, 'whip'],
  [38.9, [-3.6, 1.45, 5.7], [-5.75, 1.0, -0.4], 48],
  [39.3, [-3.6, 1.4, 5.4], [-5.65, 0.98, -0.4], 48],
  [40.3, [-3.6, 1.5, 6.1], [-5.8, 1.05, -0.4], 48],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function keysAt(K, t) { if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1]; if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); return lerpK(a, b, b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u), t); } }
  return K[K.length - 1]; }
const walkOutX = (t) => 6.6 + (t - 40.3) * 1.75;        // герой уходит в лес
const END = V3(12.4, 0, -0.9);                         // поляна финала
const hookCam = [
  (t) => { const x = runX(t); return [t, [x + 2.55 - t * 0.25, 0.8 + t * 0.12, 0.75], [x - 0.5, 1.12, -0.68], 52]; },
  (t) => { const x = runX(t); return [t, [x - 0.9, 1.5, 10.4], [x - 1.75, 1.3, -0.7], 48]; },
  (t) => { const x = runX(t); return [t, [x - 1.5, 15, 9.5], [x - 0.6, 0, -0.9], 46]; },
  (t) => { const k = smooth(seg(t, 4.85, 5.6)); return [t, [lerp(-9.0, -4.0, k), lerp(1.9, 2.3, k), lerp(6.8, 12.2, k)], [lerp(-5.4, -2.5, k), lerp(1.2, 1.7, k), -0.7], 48]; },
];
const HB = [[1.85, 2.15], [3.02, 3.34], [4.35, 4.6]];
const endCam = [(t) => { const x = walkOutX(t); return [t, [x + 3.1, 1.5, 4.6], [x - 0.15, 1.15, -0.8], 48]; },
  (t) => { const k = smooth(seg(t, 42.4, 45.0)); return [t, [END.x + 0.2, 1.5, lerp(3.6, 4.4, k)], [END.x + 0.1 * k, 1.35, -0.9], 44]; },
  (t) => { const k = smoother(seg(t, 45.0, 45.6)); return [t, [END.x + lerp(0.2, 0.9, k), 1.5, lerp(4.4, 5.8, k) + (t - 45) * 0.08], [END.x + lerp(0.1, 0.8, k), lerp(1.35, 1.2, k), -0.9], 44]; }];
const whip = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camAt(t) {
  if (t < 5.8) { let i = 0; while (i < 3 && t > HB[i][1]) i++; if (i < 3 && t > HB[i][0]) return lerpK(hookCam[i](t), hookCam[i + 1](t), whip(seg(t, ...HB[i])), t); return hookCam[i](t); }
  if (t < 6.1) return lerpK(hookCam[3](t), CK[0], whip(seg(t, 5.8, 6.1)), t);
  if (t < 40.3) return keysAt(CK, t);
  if (t < 40.65) return lerpK(CK[CK.length - 1], endCam[0](t), whip(seg(t, 40.3, 40.65)), t);
  if (t < 42.15) return endCam[0](t);
  if (t < 42.45) return lerpK(endCam[0](t), endCam[1](t), whip(seg(t, 42.15, 42.45)), t);
  return t < 45 ? endCam[1](t) : endCam[2](t);
}
// передняя половина горы: 1 — целая гора, 0 — разрез
const frontAt = (t) => t < 5.95 ? 1 - smoother(seg(t, 5.08, 5.42)) : t < 9.9 ? 0 : t < 10.67 ? smoother(seg(t, 9.9, 10.25)) : t < 18.65 ? 0 : t < 21.9 ? 1 - smoother(seg(t, 21.25, 21.7)) : t < 22.85 ? 0 : t < 26.02 ? 1 : t < 40.47 ? 0 : 1;

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(STYLE4.skyHor, 45, 190);
  const cam = new THREE.PerspectiveCamera(46, W / Hh, 0.1, 2000), camPrev = cam.clone(); scene.add(cam);
  // ---------- небо, свет ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(STYLE4.skyTop) }, hor: { value: new THREE.Color(STYLE4.skyHor) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xdcebff, 0xa8b0c8, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffeed2, 2.1), SUN = V3(-9, 17, 13); sun.castShadow = true; const SZ = Q === 'final' ? 4096 : 2048; sun.shadow.mapSize.set(SZ, SZ);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.35); fill.position.set(8, 4, 18); scene.add(fill);
  const caveL = new THREE.PointLight(0xff9a40, 0, 7, 1.2); caveL.position.set(FIRE.x - 0.2, 0.8, -0.7); scene.add(caveL);
  const campL = new THREE.PointLight(0xff8a30, 0, 6, 1.3); campL.position.set(CAMP.x, 0.7, CAMP.z + 0.3); scene.add(campL);

  // ---------- снежное поле, дальние горы, лес ----------
  const sT = snowMap(); sT.wrapS = sT.wrapT = THREE.RepeatWrapping; const snowM = sm(0xeaf2fd, { roughness: 0.9 });
  { const g = new THREE.PlaneGeometry(700, 700, 140, 140); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: sT, color: 0xe6effc, roughness: 0.95 })); m.receiveShadow = true; scene.add(m); }
  { const r = rng(4), pk = sm(0x7f94bd, { roughness: 1 }), far = new THREE.Group(); // ступенчатые вершины на горизонте
    for (let i = 0; i < 15; i++) { const x = -150 + i * 21 + r() * 8, z = -95 - r() * 45, h = 20 + r() * 24; for (let k = 0; k < 5; k++) { const w = h * (1.05 - k * 0.2), hh = h * 0.24; const m = new THREE.Mesh(block(w, hh, w * 0.8, 1.2), k > 2 ? snowM : pk); m.position.set(x + (r() - 0.5) * 2, hh * (k + 0.45), z); far.add(m); } } scene.add(far); }
  const world = new THREE.Group(); scene.add(world);
  const fir = (x, z, h, s) => { const f = makeFir(h, s, snowM); f.position.set(x, 0, z); world.add(f); };
  { const r = rng(31); for (let i = 0; i < 26; i++) { const x = 8.2 + r() * 16, z = -2.9 - r() * 13; fir(x, z, 3.4 + r() * 2.6, i); } // лес справа
    for (const [x, z, h] of [[16.8, 0.6, 4.6], [18.5, -1.8, 5.2], [7.6, -3.0, 4.0]]) fir(x, z, h, x * 3);
    for (let i = 0; i < 24; i++) fir(-46 + i * 1.75 + r(), -10 - r() * 12, 3.6 + r() * 3, 60 + i); for (const [x, z, h] of [[-27, -4.5, 3.6], [-20.5, -5.5, 4.2], [-15, -4.6, 3.4], [-34, -5, 4.4], [-23, 5.2, 3.4]]) fir(x, z, h, -x); }
  { const r = rng(8), N = 90, im = new THREE.InstancedMesh(block(1, 0.5, 1, 0.2), snowM, N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0; // сугробы
    for (let i = 0; i < N; i++) { const x = -40 + r() * 64, z = r() > 0.35 ? -2.8 - r() * 9 : 2.6 + r() * 5; if (x > -9.5 && x < 7) continue; const s = 0.35 + r() * 0.8; q.setFromEuler(new THREE.Euler(0, r() * 3, 0)); im.setMatrixAt(n++, m4.compose(V3(x, 0.02, z), q, V3(s, s * 0.7, s))); } im.count = n; im.castShadow = im.receiveShadow = true; world.add(im); }
  // ---------- гора ----------
  const { back, front } = makeMountain(snowM); scene.add(back, front);
  const RM = rockMat(), unit = new THREE.BoxGeometry(1, 1, 1);
  const unitBox = (mat) => { const m = new THREE.Mesh(unit, mat); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.004 && y1 - y0 > 0.004 && z1 - z0 > 0.004; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  const fills = {}; for (const k of ['IN', 'C1', 'C2', 'CH', 'CREV', 'OUT']) fills[k] = unitBox(RM);
  const dirtM = sm(0x7a4a2a, { roughness: 1 }), dirt = unitBox(dirtM), rockWall = unitBox(RM);
  const floorM = sm(0x6a5a58, { roughness: 1 }); for (const k of ['IN', 'CAVE', 'OUT']) { const h = HOLES[k]; const m = unitBox(floorM); setBox(m, h.x[0], h.x[1], -0.05, 0.015, -h.zd, -0.01); }
  { const r = rng(13), cols = [0x35c8ff, 0xffc22e, 0xb06aff]; for (let i = 0; i < 16; i++) { const x = -3.4 + r() * 7, y = 2.8 + r() * 4.6; if ((x > 0.5 && x < 4 && y < 5.5) || y > 8 - Math.abs(x) * 1.6) continue; for (let k = 0; k < 3; k++) { const s = 0.07 + r() * 0.08; const m = new THREE.Mesh(block(s, s, 0.05, 0.015), sm(cols[i % 3], { roughness: 0.25, emissive: cols[i % 3], emissiveIntensity: 0.25 })); m.position.set(x + (r() - 0.5) * 0.3, y + (r() - 0.5) * 0.3, 0.0); m.rotation.z = r(); back.add(m); } } } // самоцветы в срезе
  // ---------- пещера ----------
  const cave = new THREE.Group(); scene.add(cave); const fire = makeFire(); fire.position.copy(FIRE); fire.scale.setScalar(0.85); cave.add(fire);
  const bed = new THREE.Group(); box(bed, 1.5, 0.14, 0.72, sm(0x8a5a34), 0, 0.09, 0); box(bed, 1.42, 0.12, 0.68, sm(0xc88a50), 0, 0.2, 0); box(bed, 0.34, 0.13, 0.5, sm(0xf4ead2), -0.5, 0.3, 0); box(bed, 0.8, 0.07, 0.72, sm(0xc8202a), 0.3, 0.28, 0); bed.position.set(-0.75, 0, -1.95); shadowAll(bed); cave.add(bed);
  const seat = makeLog(0.6); seat.position.set(-0.1, 0, -0.95); cave.add(seat);
  { const c = new THREE.Group(); box(c, 0.5, 0.44, 0.44, sm(0xa8743e), 0, 0.22, 0); for (const y of [0.06, 0.38]) box(c, 0.53, 0.07, 0.47, sm(0x7a4e28), 0, y, 0); box(c, 0.28, 0.12, 0.2, sm(0xe0a860), 0, 0.5, 0); c.position.set(0.55, 0, -2.0); shadowAll(c); cave.add(c); }
  { const sh = new THREE.Group(); box(sh, 0.62, 0.74, 0.07, sm(0x1d9e94), 0, 0, 0); box(sh, 0.12, 0.74, 0.09, sm(0xf2c21f), 0, 0, 0.005); box(sh, 0.62, 0.12, 0.085, sm(0xf2c21f), 0, 0.08, 0.005); sh.position.set(-0.6, 1.35, -2.34); shadowAll(sh); cave.add(sh); } // щит на стене
  const mug = makeMug(); scene.add(mug);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), metal(0x8a94a4, 0.4)); pole.userData.keep = true; pole.castShadow = true; scene.add(pole);
  // камни стены: 2 × 4 × 3, кладутся рядами
  const stones = []; for (let j = 0; j < 4; j++) for (let k = 0; k < 3; k++) for (let i = 0; i < 2; i++) { const n = stones.length; const m = new THREE.Mesh(block(0.375, 0.355, 0.385, 0.07), sm(new THREE.Color().setHSL(0.6 + hash(n) * 0.06, 0.07, 0.42 + hash(n * 3) * 0.16).getHex(), { roughness: 0.95 })); m.castShadow = m.receiveShadow = true; scene.add(m); stones.push({ m, p: V3(-4.58 + i * 0.385, 0.2 + j * 0.37, -1.0 + k * 0.395), t: 27.75 + n * 0.09, r: hash(n * 7) }); }
  // ---------- еловые ветки и снег на входе ----------
  const branches = []; for (let i = 0; i < 13; i++) { const row = i < 7 ? 0 : 1; const b = makeBranch(row ? 0.95 : 1.4, i); const z = row ? -1.05 + (i - 7) * 0.2 : -1.15 + i * 0.21; const g = new THREE.Group(); g.add(b); scene.add(g); branches.push({ g, p: V3(row ? -5.5 : -5.32, 0, z), rz: row ? -0.42 : -0.27, rx: (hash(i * 5) - 0.5) * 0.62, t: 8.75 + i * 0.075, r: hash(i * 9) }); }
  const heap = []; { const r = rng(19); for (let i = 0; i < 74; i++) { const u = i / 74, y = 0.12 + u * 1.5, s = lerp(0.52, 0.36, u) * (0.85 + r() * 0.3); const m = new THREE.Mesh(block(s, s * 0.8, s, s * 0.22), snowM); m.position.set(-5.66 + u * 0.72 + (r() - 0.5) * 0.24, y, -1.3 + r() * 1.75); m.rotation.y = r() * 0.8; m.castShadow = m.receiveShadow = true; scene.add(m); heap.push({ m, p: m.position.clone(), t: 9.85 + u * 0.3 + r() * 0.12, melt: 22.6 + (1 - u) * 1.6 + r() * 0.5, keep: u < 0.3 && r() > 0.45 }); } }
  const puddle = new THREE.Mesh(block(1.5, 0.03, 1.4, 0.014), sm(0x6aa8d8, { roughness: 0.12, metalness: 0.1 })); puddle.position.set(-5.75, 0.004, -0.55); puddle.receiveShadow = true; scene.add(puddle);
  // ---------- лагерь ----------
  const camp = new THREE.Group(); scene.add(camp); const tent = makeTent(); tent.position.set(-9.2, 0, -3.6); tent.rotation.y = 0.5; const banner = makeBanner(); banner.position.set(-7.6, 0, -2.5); camp.add(tent, banner);
  const L1 = makeLog(1.0), L2 = makeLog(1.5); L1.position.set(-7.85, 0, -0.5); L1.rotation.y = Math.PI / 2; L2.position.set(-6.7, 0, -1.65); camp.add(L1, L2);
  const campFire = makeFire(); campFire.position.copy(CAMP); campFire.scale.setScalar(1.15); camp.add(campFire);
  const sign = makeSign(); sign.position.set(END.x + 1.6, 0, -1.15); sign.rotation.y = -0.12; world.add(sign);
  // ---------- частицы ----------
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m); return m; };
  const chips = inst(block(0.12, 0.12, 0.12, 0.025), sm(0x8a7a74, { roughness: 1 }), 44), snowP = inst(block(0.12, 0.12, 0.12, 0.03), snowM, 44);
  const smoke = inst(block(0.26, 0.26, 0.26, 0.07), sm(0xb0b5c0, { roughness: 1 }), 90), smoke2 = inst(block(0.26, 0.26, 0.26, 0.07), sm(0xccd0d8, { roughness: 1 }), 26);
  const flakes = inst(new THREE.BoxGeometry(0.045, 0.045, 0.045), new THREE.MeshBasicMaterial({ color: 0xffffff }), 420);
  const prints = inst(block(0.17, 0.05, 0.3, 0.02), sm(0x8fa8cc, { roughness: 1 }), 520);
  const confetti = inst(new THREE.PlaneGeometry(0.09, 0.15), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 130); { const c = new THREE.Color(), cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 130; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); }
  const glint = inst(new THREE.OctahedronGeometry(0.045, 0), new THREE.MeshBasicMaterial({ color: 0xfff6c0, toneMapped: false }), 16);

  // ---------- персонажи ----------
  const sq = { eyeStyle: 'square', neck: 0.015 };
  const hero = new BlockyChar({ ...sq, top: 'tee', coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#4a4f58', sole: '#2a2c30', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#e8b488' });
  hero.group.scale.setScalar(0.74);
  // рыцарские детали: короткий красный плащ за спиной и меч в ножнах — лицо, волосы и футболка остаются как на картинке
  const cape = new THREE.Group(); cape.position.set(0, 0.66, -0.17); hero.spine.add(cape); { const m = new THREE.Mesh(block(0.54, 0.78, 0.04, 0.018, true), sm(0xc8202a, { roughness: 0.75 })); cape.add(m); box(cape, 0.58, 0.08, 0.07, sm(0xe8b830), 0, 0, 0); shadowAll(cape); }
  const sword = makeSword(); sword.position.set(0.335, 0.04, 0.0); sword.rotation.x = 0.35; hero.hips.add(sword);
  const guards = []; const GN = 5;
  for (let i = 0; i < GN; i++) { const cap = i === 0; const g = new BlockyChar({ ...sq, top: 'uniform', buttons: '#f2c21f', coat: '#c8202a', cuff: '#aab2c0', pants: '#2a2f45', shoes: '#22242c', hair: null, mustache: null, browColor: ['#3a2416', '#7a4a20', '#2a2020', '#a06a2a', '#3a2416'][i], eyeColor: ['#3a5ad8', '#6a4a2a', '#3a7ad8', '#4a7a3a', '#6a4a2a'][i], skin: ['#e8b890', '#f0c49a', '#d9a070', '#f0c49a', '#e0ac80'][i] });
    g.group.scale.setScalar(cap ? 0.82 : 0.76); const M = metal(cap ? 0xf0c040 : 0xc4ccd8, 0.35, { metalness: 0.4 }), D = metal(0x8a94a4, 0.4, { metalness: 0.4 });
    const h = new THREE.Group(); g.head.add(h); const put = (w, hh, d, x, y, z, m, r = 0.04) => { const o = new THREE.Mesh(block(w, hh, d, r), m); o.position.set(x, y, z); h.add(o); };
    put(0.57, 0.22, 0.53, 0, 0.5, 0, M, 0.08); put(0.6, 0.06, 0.57, 0, 0.42, 0.0, D, 0.02); put(0.56, 0.36, 0.1, 0, 0.24, -0.22, M); for (const s of [-1, 1]) put(0.05, 0.32, 0.36, s * 0.27, 0.26, -0.04, M, 0.02); put(0.06, 0.2, 0.05, 0, 0.36, 0.265, D, 0.015);
    for (let k = 0; k < 4; k++) put(0.09, 0.17, 0.13, 0, 0.66 + (k < 3 ? k * 0.02 : 0), 0.12 - k * 0.11, sm(cap ? 0xffffff : 0xd8202a), 0.035); shadowAll(h);
    for (const s of [0, 1]) { const o = new THREE.Mesh(block(0.27, 0.13, 0.29, 0.05), M); o.position.set(0, 0.045, 0); g.arms[s].add(o); o.castShadow = true; } // наплечники
    const sp = makeHalberd(); g.hands[0].add(sp); sp.position.set(0, -0.045, -0.02); g.sp = sp; guards.push(g); }
  for (const p of [hero, ...guards]) { scene.add(p.group); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); p.faceMesh.castShadow = false; }
  const BROW = { angry: 'worried', worried: 'angry' }; for (const p of [hero, ...guards]) { const sf = p.setFace.bind(p); p.setFace = (f) => sf({ ...f, brow: BROW[f.brow] || f.brow }); } // у квадратных лиц (blocky.js) брови angry/worried нарисованы наоборот
  const pick = makePickaxe(); hero.hands[0].add(pick); pick.position.set(0, -0.045, -0.02); pick.rotation.x = Math.PI / 2;
  const spears = [0, 1, 2, 3].map(() => { const s = makeHalberd(); scene.add(s); return s; }); // летящие копья хука

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.2, 0.5, 0.92); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new MountainHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [pole] }); composer.addPass(makeSoftHighlights());
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler(), v1 = V3(0, 0, 0), v2 = V3(0, 0, 0);
  const setI = (im, i, x, y, z, s, rx = 0, ry = 0, rz = 0) => im.setMatrixAt(i, m4.compose(v1.set(x, y, z), qq.setFromEuler(eu.set(rx, ry, rz)), v2.setScalar(Math.max(0.0001, s))));

  // ---------- позы ----------
  const PX = Math.PI / 2, place = (ch, x, y, z, ry) => { ch.group.visible = true; ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const CROUCH = { spine: [0.6, 0, 0], head: [-0.45, 0, 0], legR: [0.75, 0.04], legL: [0.75, 0.04], kneeR: 1.2, kneeL: 1.2, hipY: -0.24 };
  const SIT = { legR: [1.5, 0.08], legL: [1.5, 0.08], kneeR: 1.45, kneeL: 1.45, hipY: -0.5, spine: [0.08, 0, 0] };
  const HACK = (t, f = 3.2) => { const u = (t * f) % 1, a = u < 0.6 ? lerp(0.5, 2.3, smooth(u / 0.6)) : lerp(2.3, 0.5, easeIn((u - 0.6) / 0.4)); return { armR: [a, -0.12, 0], elbowR: 0.45, armL: [a, -0.2, 0], elbowL: 0.55, spine: [0.38 - (a - 0.5) * 0.16, 0, 0], legR: [0.4, 0.1], legL: [-0.15, 0.1], kneeR: 0.45, kneeL: 0.3, hipY: -0.05 }; };
  const crouchWalk = (t, k = 1) => { const w = walkPose(t * 10, 0.4); return { ...w, ...CROUCH, legR: [0.75 + w.legR[0] * k, 0.04], legL: [0.75 + w.legL[0] * k, 0.04], hipY: -0.24 + w.hipY }; };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'smile');

  function heroUpdate(t) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }, flap = 0.12, held = null; pick.visible = false; sword.visible = true; hero.group.rotation.set(0, 0, 0);
    if (t < HOOK) { const x = runX(t);
      if (t < 4.7) { place(hero, x, Math.abs(Math.sin(t * 13)) * 0.06, -0.7, PX); p = walkPose(t * 13, 0.85, 1); p.armR[1] = p.armL[1] = 0.3; p.head = [-0.15, t > 0.75 && t < 1.35 ? 0.75 * Math.sin(seg(t, 0.75, 1.35) * Math.PI) : 0, 0]; f = { eyes: 'wide', mouth: t % 0.7 < 0.45 ? 'scream' : 'o', brow: 'worried' }; flap = 0.95 + Math.sin(t * 21) * 0.16; }
      else if (t < 5.14) { const u = seg(t, 4.7, 5.14); place(hero, x, Math.sin(u * Math.PI) * 0.35 - 0.0, -0.6, PX); hero.group.rotation.set(0, PX, 0); p = { spine: [0.95 * smooth(u * 2.5), 0, 0], head: [-0.7, 0, 0], armR: [2.7, 0.1, 0], armL: [2.7, 0.1, 0], legR: [-0.5, 0.05], legL: [-0.25, 0.05], kneeR: 0.7, kneeL: 0.4, hipY: -0.42 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; flap = 0.9; }
      else { place(hero, x, 0.015, -0.7, PX); const k = seg(t, 5.42, 5.6); p = mixPose(crouchWalk(t * 1.4), { spine: [0, 0, 0], head: [0, 0, 0], hipY: 0, legR: [0, 0], legL: [0, 0], kneeR: 0, kneeL: 0, armR: [0.3, 0.3, 0], elbowR: 1.8, armL: [0.3, 0.3, 0], elbowL: 1.8 }, k); hero.group.rotation.y = lerp(PX, 0.1, k); f = { eyes: k > 0.5 ? 'happy' : 'wide', mouth: 'grin', brow: 'up' }; } }
    else if (t < 7.5) { const x = Math.min(inX(t) - 0.62, -2.4); place(hero, x, 0.0, -0.62, PX); pick.visible = true; p = HACK(t, 3.6); if (x > -5.1) { const k = smooth(seg(x, -5.1, -4.5)); p = mixPose(p, { spine: [0.6, 0, 0], hipY: -0.24, legR: [0.8, 0.05], legL: [0.55, 0.05], kneeR: 1.1, kneeL: 1.0, head: [-0.4, 0, 0], armR: [Math.min(p.armR[0], 1.5) , -0.1, 0], armL: [Math.min(p.armL[0], 1.5), -0.2, 0] }, k); } f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; if (t < 6.12) f = { eyes: 'open', mouth: 'grin', brow: 'up' }; }
    else if (t < 8.62) { const k = smooth(seg(t, 7.5, 8.0)); place(hero, lerp(-2.4, 0.0, k), 0.015, -0.95, lerp(PX, 0.7, smooth(seg(t, 8.0, 8.3)))); pick.visible = true; p = HACK(t, 4.2); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; if (t > 8.2) { p = { armR: [2.6, 0.2, 0], elbowR: 0.3, armL: [0.1, 0.3, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; } }
    else if (t < 10.67) { place(hero, -4.12, 0.015, -0.62, -PX); const w = Math.sin(t * 16) * 0.25; p = { ...CROUCH, armR: [1.25 + w, 0.05, 0], elbowR: 0.35, armL: [1.25 - w, 0.05, 0], elbowL: 0.35 }; f = { eyes: 'half', mouth: 'grin', brow: 'up' }; }
    else if (t < 12.3) { place(hero, 0.2, 0.015, -1.0, 0.25); const c = Math.max(0, Math.sin(t * 11)); p = { spine: [0.14 + c * 0.22, 0, 0], armR: [1.15, 0.1, -0.35], elbowR: 2.0, armL: [2.1 + Math.sin(t * 16) * 0.35, 0.35, 0], elbowL: 0.7, head: [0.05, 0, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; if (t < 11.0) { p = { head: [-0.25, 0.5, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; } }
    else if (t < 15.4) { place(hero, 0.62, 0.015, -0.62, 1.2); const w = Math.sin(t * 18) * 0.14; p = { armR: [2.35 + w, 0.0, 0.2], elbowR: 0.25, armL: [2.55 + w, -0.1, 0], elbowL: 0.3, head: [-0.4, 0, 0], spine: [-0.06, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (t < 18.68) { place(hero, -0.1, 0.015, -0.8, 0.5); const s = smooth(seg(t % 1.1, 0.5, 0.75)) * (1 - smooth(seg(t % 1.1, 0.9, 1.1))); p = { ...SIT, spine: [-0.05, 0, 0], armR: [0.75 + s * 0.35, -0.15, 0], elbowR: 1.35 + s * 0.55, armL: [0.55, 0.05, 0], elbowL: 0.7, head: [0, Math.sin(t * 2) * 0.1, 0.06 * Math.sin(t * 5)] }; f = { eyes: 'happy', mouth: 'grin' }; held = 'mug'; }
    else if (t < 22.85) { place(hero, -2.35, 0.015, -0.62, -PX); p = { ...CROUCH, armR: [0.8, 0.1, 0], elbowR: 1.9, armL: [0.8, 0.1, 0], elbowL: 1.9 }; hero.group.rotation.y = -PX + 0.55; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
    else if (t < 27.55) { const x = lerp(-2.6, -3.4, smooth(seg(t, 26.1, 26.8))); place(hero, x, 0.015, -0.62, -PX + 0.45); p = { ...(t < 26.8 ? crouchWalk(t) : CROUCH), armR: [0.9, 0.1, 0], elbowR: 1.8, armL: [0.9, 0.1, 0], elbowL: 1.8 }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
    else if (t < 30.0) { place(hero, -3.25, 0.015, -0.62, -PX + 0.2); const w = Math.sin((t - 27.75) / 0.18 * Math.PI) ; p = { ...CROUCH, armR: [1.2 + w * 0.4, 0, 0], elbowR: 0.5 - w * 0.3, armL: [1.2 - w * 0.4, 0, 0], elbowL: 0.5 + w * 0.3, spine: [0.6, w * 0.12, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    else if (t < 31.25) { place(hero, -3.2, 0.015, -0.62, -PX + 0.2); const w = Math.sin(t * 17); p = { ...CROUCH, spine: [0.68 + w * 0.12, 0, 0], armR: [0.95 + w * 0.6, 0, 0], elbowR: 0.6, armL: [0.95 + w * 0.6, 0, 0], elbowL: 0.6 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    else if (t < 33.12) { place(hero, -3.3, 0.015, -0.62, -PX + (t > 32.3 ? 0.95 : 0.25)); const kn = t > 31.7 && t < 32.3 ? Math.max(0, Math.sin((t - 31.7) * 21)) : 0; p = { ...CROUCH, armR: [1.4, 0, 0], elbowR: 0.9 - kn * 0.5, armL: [0.3, 0.1, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; if (t > 32.3) { p = { ...CROUCH, armR: [1.0, 0.2, 0], elbowR: 1.9, armL: [0.3, 0.1, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    else if (t < 35.75) { const x = lerp(0.3, outX(t) - 0.72, smooth(seg(t, 33.8, 34.1))); place(hero, x, 0.015, lerp(-0.9, -0.66, smooth(seg(x, 1.4, 2.0))), PX); pick.visible = true; const h = HACK(t, 2.6); p = { ...CROUCH, armR: [Math.min(h.armR[0], 1.5), -0.1, 0], elbowR: 0.45, armL: [Math.min(h.armL[0], 1.5), -0.2, 0], elbowL: 0.55 }; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
      if (t < 33.8) { pick.visible = false; hero.group.rotation.y = 0.3; p.armR = [0.3, 0.1, 0]; p.elbowR = 0.3; p.armL = [1.2, -0.1, 0.35]; p.elbowL = 2.0; f = { eyes: 'open', mouth: 'o', brow: 'up' }; } }
    else if (t < 40.35) { const u = smooth(seg(t, 35.75, 36.4)); place(hero, lerp(4.65, 6.4, u), 0, -0.6, PX); p = u < 1 ? crouchWalk(t) : { armR: [2.7, 0.3, 0], armL: [0.1, 0.2, 0] }; if (u >= 1) hero.group.rotation.y = 0.5; f = { eyes: 'happy', mouth: 'grin' }; }
    else if (t < 42.3) { place(hero, walkOutX(t), 0, -0.8, PX - 0.25); p = walkPose(t * 7.5, 0.5); p.head = [-0.05, -0.3, 0.05 * Math.sin(t * 7.5)]; f = { eyes: 'half', mouth: 'smile', brow: 'up' }; flap = 0.3 + Math.sin(t * 8) * 0.1; if (t > 41.6) f = { eyes: 'happy', mouth: 'grin' }; }
    else if (t < 45.0) { place(hero, END.x, Math.max(0, Math.sin((t - 42.4) * 9)) * 0.16 * (1 - seg(t, 43.1, 43.3)), END.z, 0.05); const w = Math.sin(t * 9) * 0.15; p = t < 43.4 ? { armR: [2.75 + w, -0.55, 0], armL: [2.75 - w, -0.55, 0], elbowR: 0.1, elbowL: 0.1 } : { armR: [0.25, 0.42, 0.3], elbowR: 1.6, armL: [0.25, 0.42, -0.3], elbowL: 1.6, head: [0, 0, 0.06 * Math.sin(t * 5)] }; f = { eyes: t < 43.4 ? 'happy' : 'open', mouth: t < 43.4 ? 'grin' : talk(t), brow: 'up' }; }
    else { place(hero, END.x, 0, END.z, 0.15); const k = smooth(seg(t, 45.0, 45.25)), w = Math.sin(t * 9) * 0.06; p = { armL: [1.3 * k, 0.55 + w, -0.75 * k], elbowL: 0.1, armR: [0.1, 0.12, 0], head: [0, 0.18 * k, 0] }; f = { eyes: t % 2.2 > 2.05 ? 'closed' : 'happy', mouth: 'grin', brow: 'up' }; }
    hero.pose(p); hero.setFace(f); cape.rotation.x = flap + Math.max(0, hero.spine.rotation.x) * 0.0;
    mug.visible = held === 'mug'; if (mug.visible) { hero.group.updateMatrixWorld(true); mug.position.copy(hero.hands[0].localToWorld(V3(0, -0.02, 0.13))); mug.rotation.set(0, 0.5, 0); mug.scale.setScalar(0.95); }
  }

  // места гвардейцев в лагере: [x, z, поворот, сидит]
  const POST = [[-8.55, -1.5, 1.2, 0], [-7.8, -0.5, PX, 1], [-7.05, -1.6, 0.1, 1], [-6.35, -1.6, -0.1, 1], [-9.0, 0.1, 1.4, 0]];
  const CH_D = [[3.0, -0.75], [3.5, -1.9], [3.6, 0.45], [4.9, -1.2], [5.1, 0.1]], STOP = [[-5.75, -0.75], [-6.4, -1.9], [-6.6, 0.5], [-8.6, -1.2], [-8.8, 0.2]];
  const UP = PX, FWD = Math.PI; // алебарда: вертикально / вперёд при согнутом локте
  function guardUpdate(g, i, t) {
    let p = {}, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }, sp = UP; const HOLD = { armR: [0.15, 0.22, 0], elbowR: 1.42 };
    if (t < HOOK) { const x = Math.min(runX(t) - CH_D[i][0], STOP[i][0]), run = x < STOP[i][0] - 0.001; place(g, x, run ? Math.abs(Math.sin(t * 11 + i)) * 0.05 : 0, CH_D[i][1], PX);
      if (run) { p = { ...walkPose(t * 11.5 + i * 1.7, 0.8, 1), armR: [0.35, 0.2, 0], elbowR: 1.2 }; sp = FWD - 0.25; f = { eyes: 'half', mouth: (t * 3 + i) % 1 < 0.6 ? 'scream' : 'flat', brow: 'angry' }; if (i === 2 && t < 0.55) p.armR = [lerp(2.6, 0.6, smooth(seg(t, 0.05, 0.3))), 0.2, 0]; }
      else { p = { ...HOLD, head: [0, Math.sin(t * 9 + i * 2) * 0.7, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
    else if (t < 18.4 || t > 40.5) { g.group.visible = t > 40.5; const P = POST[i]; place(g, i < 3 ? [-6.1, -6.5, -7.1][i] : P[0], 0, i < 3 ? [-0.55, -1.4, 0.3][i] : P[1], PX); g.group.visible = t > 40.5; p = { ...HOLD, armL: [2.4, 0.3, 0], elbowL: 1.5 }; }
    else { const P = POST[i], t0 = 18.4 + i * 0.05, t1 = 19.55 + i * 0.1; const x0 = P[0] - 5.2; const u = seg(t, t0, t1);
      if (u < 1) { place(g, lerp(x0, P[0], u), 0, P[1] + (P[3] ? 0.0 : 0), PX); p = { ...walkPose(t * 9 + i * 0.3, 0.5), ...HOLD }; f.brow = 'angry'; }
      else { place(g, P[0], 0, P[1], P[2]); const s = P[3] ? smooth(seg(t, t1 + 0.15, t1 + 0.45)) : 0; const warm = P[3] && t > 21.0; const stand = mixPose({ ...HOLD }, {}, 0);
        p = P[3] ? mixPose(stand, { ...SIT, armR: warm ? [1.15 + Math.sin(t * 5 + i) * 0.08, 0.05, 0] : [0.5, 0.1, 0], elbowR: 0.5, armL: warm ? [1.15 - Math.sin(t * 5 + i) * 0.08, 0.05, 0] : [0.5, 0.1, 0], elbowL: 0.5 }, s) : { ...HOLD, armL: [0.1, 0.35, 0.3], elbowL: 1.4 };
        g.group.position.y = 0; f = warm ? { eyes: 'happy', mouth: 'smile', brow: null } : { eyes: 'open', mouth: 'smile', brow: null };
        if (i === 0) f = { eyes: 'open', mouth: t < 21 ? talk(t) : 'flat', brow: t < 21 ? 'angry' : null };
        if (i === 0 && t > 20.75 && t < 21.1) p.armL = [1.2, 0, 0];
        if (t > 24.35 && t < 37.2) { const dx = -5.2 - g.group.position.x, dz = -0.5 - g.group.position.z; let a = Math.atan2(dx, dz) - P[2]; p.head = [0, clamp(a, -0.95, 0.95) * smooth(seg(t, 24.4 + i * 0.12, 24.7 + i * 0.12)), 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
        if (i === 0 && t > 24.9 && t < 37.2) { const k = smooth(seg(t, 24.95, 27.2)); place(g, lerp(P[0], -6.05, k), 0, lerp(P[1], 0.15, k), PX + 0.35 * Math.sin(k * Math.PI) * -1 + k * 0.25); p = { ...(k > 0 && k < 1 ? walkPose(t * 7, 0.35) : {}), ...HOLD, armL: [1.35, 0, 0], elbowL: 0.15, head: [0.12 * k, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
        if (t >= 37.2) { // тычут в сугроб
          if (i < 3) { const Q0 = [[-6.35, -0.5, PX], [-6.6, -1.5, PX - 0.42], [-7.55, 0.15, PX]][i]; place(g, Q0[0], 0, Q0[1], Q0[2]);
            if (i < 2) { const hit = t > 39.06, q = hit ? 1 : 0.5 + 0.5 * Math.sin((t - 37.2) * 10.5 + i * 2.4), rec = hit ? wobble(t, 39.06, 13, 4) * 0.12 : 0; p = { armR: [0.55 + q * 0.3 + rec, 0.1, 0], elbowR: 1.0 - q * 0.45, armL: [0.8, 0.0, 0.2], elbowL: 0.9 - q * 0.3, spine: [0.12 + q * 0.18, 0, 0], legR: [-0.2, 0.08], legL: [0.35, 0.08], kneeL: 0.35, hipY: -0.03 }; sp = FWD - p.armR[0] - p.elbowR + PX + p.spine[0] - (i ? 0.12 : 0.05); sp = PX + (PX - (p.armR[0] + p.elbowR) + p.spine[0]) + 0.35 + PX * 0.0; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
              if (hit) f = { eyes: t < 39.5 ? 'squeeze' : 'wide', mouth: t < 39.5 ? 'scream' : 'o', brow: 'worried' }; }
            else { p = { ...HOLD }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
            if (t > 39.55) { p.armL = [2.45 + Math.sin(t * 14) * 0.1, 0.3, 0]; p.elbowL = 1.5; p.head = [0, 0, 0.18 * Math.sin(t * 4 + i)]; } }
          else { p = { ...HOLD }; if (P[3]) place(g, P[0], 0, P[1] + 0.05, PX); f = { eyes: 'open', mouth: 'flat', brow: null }; } } } }
    g.pose(p); g.setFace(f); g.sp.rotation.x = sp; g.sp.visible = !(POST[i][3] && t > 19.9 && t < 37.2);
  }

  // дым: ломаная от костра через дымоход и расщелину
  const SP = [V3(FIRE.x, 0.55, -0.32), V3(1.05, 2.4, -0.3), V3(1.05, 4.95, -0.3), V3(3.7, 4.95, -0.3)], SL = [1.85, 2.55, 2.65], STOT = 7.05;
  const onPath = (d, o) => { for (let i = 0; i < 3; i++) { if (d <= SL[i]) return o.lerpVectors(SP[i], SP[i + 1], d / SL[i]); d -= SL[i]; } return o.copy(SP[3]); };
  const EM = [[6.05, 7.4, (t) => V3(inX(t), 0.75, -0.6), -1, 'c'], [7.45, 8.35, (t) => V3(lerp(-1.6, 1.4, seg(t, 7.45, 8.2)), 1.4, -0.8), 0, 'c'], [12.35, 13.65, (t) => V3(1.05, chY(t) - 0.1, 0.05), 0, 'c'], [13.95, 15.1, (t) => V3(crX(t), 4.95, 0.05), -1, 'c'], [15.05, 15.7, () => V3(3.7, 4.95, -0.2), 2, 's'], [34.05, 35.55, (t) => V3(outX(t), 0.75, -0.6), -1, 'c'], [35.45, 36.1, () => V3(5.4, 0.7, -0.5), 2, 's'], [9.8, 10.3, () => V3(-5.4, 1.2, -0.5), 0, 's'], [30.1, 31.15, () => V3(-4.0, 0.8, -0.5), 1, 'c'], [37.4, 39.0, () => V3(-5.5, 0.4, -0.5), -1, 's'], [4.9, 5.3, () => V3(-4.9, 0.3, -0.5), -1, 's']];

  return {
    render(t) {
      t = Math.min(t, DURATION); const hook = t < HOOK;
      skyMat.uniforms.top.value.setHex(STYLE4.skyTop); skyMat.uniforms.hor.value.setHex(STYLE4.skyHor);
      const fk = frontAt(t); front.visible = fk > 0.002; front.scale.z = Math.max(0.002, fk);
      // ---- копание ----
      const H = HOLES, F = fills;
      if (hook) for (const k in F) F[k].visible = false;
      else { setBox(F.IN, inX(t), -1.8, 0, 1.5, -1.2, 0); setBox(F.C1, lerp(-1.8, 1.8, smooth(seg(t, 7.4, 8.1))), 1.8, 0, 1.5, -2.4, 0); setBox(F.C2, lerp(-1.8, 1.8, smooth(seg(t, 7.6, 8.3))), 1.8, 1.5, 2.4, -2.4, 0);
        setBox(F.CH, 0.9, 1.2, chY(t), 5.1, -0.6, 0); setBox(F.CREV, crX(t), 3.6, 4.8, 5.1, -0.6, 0); setBox(F.OUT, outX(t), 5.4, 0, 1.5, -1.2, 0); }
      if (hook) setBox(F.OUT, 1.8, 5.4, 0, 1.5, -1.2, 0);
      // шест-бур в дымоходе
      { const on = t > 12.3 && t < 15.3; pole.visible = on; if (on) { const y1 = Math.min(chY(t), 5.0) + Math.sin(t * 36) * 0.03; pole.scale.y = y1 - 1.15; pole.position.set(1.05, (y1 + 1.15) / 2, -0.35); } }
      // ---- пещера ----
      cave.visible = hook || t > 10.6; const fireK = hook ? 1 : smooth(seg(t, 10.6, 10.8)) * (t > 33 ? 0.6 : 1); fire.userData.update(t, fireK); caveL.intensity = cave.visible ? fireK * (4 + Math.sin(t * 17) * 0.6 + Math.sin(t * 29) * 0.4) : 0;
      seat.visible = t < 33;
      // ---- камни, земля, цельная скала ----
      for (const s of stones) { const u = seg(t, s.t - 0.16, s.t + 0.06); s.m.visible = !hook && u > 0 && t < 32.2; if (!s.m.visible) continue; const k = smooth(u); s.m.position.set(lerp(-3.55, s.p.x, k), lerp(0.75, s.p.y, k) + Math.sin(k * Math.PI) * 0.12, lerp(-0.5, s.p.z, k)); s.m.rotation.set((1 - k) * 1.5, (1 - k) * 2 + (s.r - 0.5) * 0.06, (1 - k)); s.m.scale.setScalar(lerp(0.6, 1, k)); }
      setBox(dirt, -4.74, -4.03, 0.01, hook || t > 32.2 ? 0 : 1.49 * smooth(seg(t, 30.1, 31.15)), -1.19, -0.045);
      setBox(rockWall, -4.8, -3.97, 0, hook ? 0 : 1.5 * smooth(seg(t, 31.35, 32.05)), -1.2, 0);
      // ---- ветки и снег ----
      branches.forEach((b, i) => { const k = hook ? 0 : easeOutBack(seg(t, b.t, b.t + 0.22), 1.6); const tf = 38.05 + b.r * 0.85, u = t - tf; b.g.visible = k > 0.01 && u < 0.9 && t < 41; if (!b.g.visible) return; b.g.scale.setScalar(Math.max(0.01, k));
        if (u > 0) { b.g.position.set(b.p.x - u * (1.3 + b.r), b.p.y + u * 3.4 - 5 * u * u, b.p.z + u * (0.5 + b.r)); b.g.rotation.set(u * 5, 0, b.rz + u * 6); } else { const w = t > 37.4 ? Math.sin(t * 24 + i) * 0.05 : 0; b.g.position.copy(b.p); b.g.rotation.set(b.rx + w, 0, b.rz + w); } });
      heap.forEach((h, i) => { let k = hook ? 0 : easeOutBack(seg(t, h.t, h.t + 0.2), 1.4); const drop = hook ? 0 : (1 - easeOut(seg(t, h.t, h.t + 0.2))) * 1.0; const mt = smooth(seg(t, h.melt, h.melt + 0.75)); let kk = lerp(1, h.keep ? 0.55 : 0, mt); if (h.keep) kk *= 1 - smooth(seg(t, 37.5 + hash(i) * 1.1, 37.75 + hash(i) * 1.1)); k *= kk; h.m.visible = k > 0.02; h.m.scale.set(k, k * lerp(1, 0.75, mt), k); h.m.position.set(h.p.x - mt * 0.12, lerp(h.p.y, h.p.y * 0.6, mt) + drop, h.p.z); });
      { const k = hook ? 0 : smooth(seg(t, 23.2, 25.4)); puddle.visible = k > 0.02; puddle.scale.set(k, 1, k); }
      // ---- лагерь ----
      { const on = !hook && t > 18.4; camp.visible = on; const tp = easeOutBack(seg(t, 19.75, 20.05), 1.8), bp = seg(t, 19.7, 19.95); tent.scale.setScalar(Math.max(0.001, tp)); banner.position.y = (1 - easeIn(bp)) * 3; banner.visible = bp > 0; banner.userData.wave(t); const lp = easeOutBack(seg(t, 19.5, 19.7), 1.6); L1.scale.setScalar(Math.max(0.001, lp)); L2.scale.setScalar(Math.max(0.001, lp));
        const ck = on ? easeOutBack(seg(t, 20.95, 21.25), 2) : 0; campFire.userData.update(t + 5, ck); campFire.visible = t > 20.2; campL.intensity = on ? ck * (3.2 + Math.sin(t * 19) * 0.7) : 0; }
      heroUpdate(t); guards.forEach((g, i) => guardUpdate(g, i, t));
      // ---- летящие копья хука ----
      spears.forEach((s, i) => { const t0 = [0.0, 0.75, 1.35, 2.2][i], u = (t - t0) / 0.75; s.visible = hook && u > 0 && t < 4.6; if (!s.visible) return; const xa = runX(t0) - 3.2, xb = runX(t0 + 0.75) + [1.3, 0.5, 1.5, 1.3][i], z0 = [-1.65, -1.9, -1.7, 0.45][i], zb = [-1.6, -1.95, -1.6, 0.3][i]; const k = clamp(u); const px = lerp(xa, xb, k), py = lerp(1.5, 0.75, k) + Math.sin(k * Math.PI) * 0.75, dy = (0.75 - 1.5 + Math.PI * Math.cos(k * Math.PI) * 0.75) / (xb - xa); s.position.set(px, py, lerp(z0, zb, k)); s.rotation.set(0, 0, -PX + Math.atan(dy) - (u > 1 ? 0.12 + wobble(t, t0 + 0.75, 9, 5) * 0.12 : 0)); });
      // ---- следы на поле ----
      { const on = t < 6; prints.visible = on; if (on) { let n = 0; const xh = runX(Math.min(t, 4.7)); const lay = (z, sh, w) => { for (let k = 0; k < 82; k++) { const x = -44 + k * 0.48 + sh; if (n >= 520) return; const ok = x < xh - w && x < -5.2; setI(prints, n++, x, 0.0, z + (k % 2 ? 0.13 : -0.13), ok ? 1 : 0, 0, PX, 0); } }; lay(-0.7, 0, 0.1); CH_D.forEach((c, i) => lay(c[1], i * 0.1, c[0])); for (; n < 520; n++) setI(prints, n, 0, -9, 0, 0); prints.instanceMatrix.needsUpdate = true; } }
      // ---- осколки и снежная пыль ----
      for (const [im, kind] of [[chips, 'c'], [snowP, 's']]) { let E = EM.find((e) => e[4] === kind && t >= e[0] && t < e[1] + 0.5); im.visible = !!E || (kind === 's' && t < 4.7); if (!im.visible) continue;
        for (let i = 0; i < 44; i++) { const per = 0.5, ph = (t / per + hash(i * 1.7)) % 1, tb = t - ph * per; if (!E) { const j = i % 6, gx = runX(tb) - (j ? CH_D[j - 1][0] : 0), gz = j ? CH_D[j - 1][1] : -0.7; setI(im, i, gx - ph * 0.8, 0.05 + ph * (1.6 + hash(i)) - 2.4 * ph * ph, gz + (hash(i * 3) - 0.5) * 0.7, (0.5 + hash(i * 5) * 0.8) * (tb > 0 && ph < 0.75 ? 1 : 0), i, t * 4, 0); continue; }
          if (tb < E[0] || tb > E[1]) { setI(im, i, 0, -9, 0, 0); continue; } const o = E[2](tb), u = ph * per * 1.5, dx = E[3] === 0 ? (hash(i * 3) - 0.5) * 4 : E[3] * (0.5 + hash(i * 3) * 2.4); setI(im, i, o.x + dx * u, Math.max(0.05, o.y + (hash(i * 5) - 0.3) * 0.7 + (1 + hash(i * 7) * 1.8) * u - 6 * u * u), Math.max(o.z, -0.6) + (hash(i * 11) - 0.35) * 1.6 * u, 0.5 + hash(i * 13) * 1.0, i + t * 8, i, t * 6); } im.instanceMatrix.needsUpdate = true; }
      // ---- дым ----
      { const cloud = hook ? 0 : smooth(seg(t, 10.75, 11.9)) * (1 - smooth(seg(t, 13.0, 14.4))), open = hook || t > 15.05, front = hook ? 99 : t < 12.3 ? 0 : t < 15.1 ? (t < 13.95 ? 1.85 + chY(t) - 2.4 : 4.4 + crX(t) - 1.2) : STOT + (t - 15.1) * 4; const om = V3(0, 0, 0); smoke.visible = hook || (t > 10.7 && t < 40);
        for (let i = 0; i < 90; i++) { const r1 = hash(i * 1.3), r2 = hash(i * 2.9), r3 = hash(i * 4.7);
          if (i < 52) { // облако под потолком, утекает в лаз
            const u = (t * 0.16 + r1) % 1, x = lerp(1.3, -4.9, u * u * 0.8 + u * 0.2); const y = x > -1.7 ? 2.12 - r2 * 0.62 * (0.4 + u) : 1.3 - r2 * 0.25; setI(smoke, i, x, y + Math.sin(t * 2 + i) * 0.04, x > -1.7 ? -0.25 - r3 * 1.7 : -0.25 - r3 * 0.7, cloud * (1.1 + r2 * 0.9) * Math.sin(Math.PI * clamp(u * 1.05 + 0.03)), r1 * 0.4, t * 0.5 + i, 0); }
          else { const j = i - 52, D = STOT + 4.2, d = ((j / 38) * D + t * 2.1) % D; let s = 0; if (d < STOT) { onPath(d, om); const lim = Math.min(front, STOT); s = d < lim - 0.1 && (t > 12.3 || hook || d < 1.5) ? 0.62 + 0.2 * r2 : 0; om.x += (r1 - 0.5) * 0.08; om.z += (r3 - 0.5) * 0.12; s *= smooth(seg(d, 0, 0.35)); }
            else { const u = (d - STOT) / 4.2; s = open && d < front ? (0.95 + u * 1.3) * (1 - smooth(seg(u, 0.35, 0.95))) : 0; om.set(3.75 + u * 4.2, 4.98 + u * (0.6 + r1 * 1.1) + Math.sin(t * 6 + i) * 0.05, -0.3 + (r3 - 0.5) * 2.2 * u); }
            setI(smoke, i, om.x, om.y, om.z, s, r1, t + i, r2); } } smoke.instanceMatrix.needsUpdate = true; }
      { smoke2.visible = t > 21 && t < 42; for (let i = 0; i < 26; i++) { const u = (t * 0.33 + i / 26) % 1; setI(smoke2, i, CAMP.x - u * 1.7 + Math.sin(i * 3 + t) * 0.12, 0.9 + u * 3.6, CAMP.z + (hash(i) - 0.5) * 0.3, t - u * 3 > 20.95 ? (0.05 + u * 1.3) * (1 - smooth(seg(u, 0.55, 1))) : 0, i, t * 0.6 + i, 0); } smoke2.instanceMatrix.needsUpdate = true; }
      // ---- снег в воздухе вокруг цели камеры ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      { for (let i = 0; i < 420; i++) { const bx = 26, bz = 16, x = ((hash(i) * bx + t * 0.7 - ct1[0]) % bx + bx) % bx - bx / 2 + ct1[0], z = ((hash(i * 3.3) * bz) % bz) - 9, y = ((hash(i * 5.1) * 11 - t * (0.9 + hash(i * 7) * 0.5)) % 11 + 11) % 11 - 0.5; const inCave = fk < 0.9 && z < 0.1 && x > -4.8 && x < 5.4 && y < 9; const near = Math.hypot(x - cp1[0], y - cp1[1], z - cp1[2]) < 3.2; setI(flakes, i, x + Math.sin(t * 1.5 + i) * 0.2, y, z, inCave || near ? 0 : 1, 0.6, i, 0.6); } flakes.instanceMatrix.needsUpdate = true; }
      { const on = t > 42.3 && t < 47.4; confetti.visible = on; if (on) { for (let i = 0; i < 130; i++) { const u = (t - 42.3) * (0.32 + hash(i * 9) * 0.12) - hash(i * 2.3) * 0.5; setI(confetti, i, END.x - 2.4 + hash(i) * 5 + Math.sin(t * 2 + i) * 0.25, 4.4 - u * 5, -2.4 + hash(i * 7) * 2.6, u > 0 && u < 0.87 ? 1 : 0, t * 4 + i, t * 3 + i, 0); } confetti.instanceMatrix.needsUpdate = true; } }
      { const on = t > 31.9 && t < 32.9; glint.visible = on; if (on) { for (let i = 0; i < 16; i++) { const s = Math.sin(Math.PI * seg(t, 31.9 + hash(i) * 0.4, 32.4 + hash(i) * 0.45)); setI(glint, i, -4.75 + hash(i * 3) * 0.8, 0.1 + hash(i * 5) * 1.3, 0.04, s * 1.3, 0, t * 3, 0); } glint.instanceMatrix.needsUpdate = true; } }
      // ---- цвет, свет ----
      grade.uniforms.time.value = t; const danger = smooth(seg(t, 24.4, 24.8)) * (1 - smooth(seg(t, 27.4, 27.8))); grade.uniforms.sat.value = STYLE4.sat + 0.08; grade.uniforms.tint.value.set(1 + danger * 0.05, 1 - danger * 0.03, 1 - danger * 0.05); grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - 39.08) / 0.07) * 0.18;
      { const st = 30 / SZ * 8, tx = Math.round(ct1[0] / st) * st, ty = Math.round(clamp(ct1[1], 0, 5) / st) * st; const wide = t > 35.3 && t < 37.35 ? 1 : 0; sun.target.position.set(wide ? 0 : tx, wide ? 3 : ty, -1); sun.position.copy(sun.target.position).add(SUN.clone().multiplyScalar(1.6)); }
      // ---- камера ----
      cam.position.set(...cp1); cam.fov = fov; cam.position.y += (t < 1.9 ? Math.sin(t * 26) * 0.012 : 0) + wobble(t, 39.06, 9, 7) * 0.05 + wobble(t, 5.4, 8, 8) * 0.05 + wobble(t, 15.08, 9, 8) * 0.05; cam.lookAt(...ct1);
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const moving = t < 3.3 || (t > 40.6 && t < 42.2) ? cp1[0] - cp0[0] : 0; const a = V3(...ct1).project(cam), b = V3(ct1[0] - moving, ct1[1], ct1[2]).project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      blur.enabled = !DBG && vel.length() > 0.004; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render(); hero.group.updateMatrixWorld(true);
      hud.draw(t, cam, { hero, guards, fireX: CAMP.x });
    },
  };
}
