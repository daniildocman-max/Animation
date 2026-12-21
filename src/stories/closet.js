// «Чулан под лестницей» — стиль 4 (блочные персонажи), двухэтажный дом в разрезе, 9:16, 30 fps.
// Времена = времена озвучки (audio/closet_voice.mp3). Хук 0–7,02 с: мама «проверяет» героя трижды (дверь, шкаф, лестница),
// сдёргивает одеяло → перелёт к лестнице: ступенька откидывается, герой выглядывает с телефоном, внизу уютный чулан (тизер финала).
// С 7,02 — постройка по шагам. Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", "st=секунды" (состояние мира на это время).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, makeBlockyTree, makeBlockyBush } from '../blocky.js';
import * as TX from '../tex.js';
import { ClosetHUD } from './closet_hud.js';
import { makeFence } from './bus_models.js';
import { V3, sm, box, cyl, shadowAll, FL, H1, F2, HOUSE, ZS, STEPS, WIDE, STAIR_X1, LID, stepY, makeHouse, makeStairs, makeBedroom, makeGround, makeJunk, makeMattress, makeStrip, makeCable, makeLamp, makeSubBox, makePhone, makeJigsaw, makeScrewdriver, makeWax, makeToolbox } from './closet_models.js';

export const DURATION = 47.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;
const PE = QS.get('pe')?.split(',').map(Number) || [-0.35, 0, 0];

// ---------- ключевые времена (озвучка) ----------
const T_STORY = 7.02;
const TEASE = (t) => t < T_STORY;
const LX = (LID.x0 + LID.x1) / 2, LZ = (LID.z0 + LID.z1) / 2, LY = LID.y;   // центр люка
const SY = STEPS[WIDE].y;
const CUT0 = 8.85, CUT1 = 10.1;               // выпиливание по контуру
const JUNK0 = 13.78;                           // хлам летит наружу
const WAX = [31.4, 31.85, 32.3, 32.75, 33.2];  // щели замазываются по очереди (перед, лево, зад, право)

// ---------- камера: [t, pos, target, fov, ease] ----------
const U = F2; // пол 2-го этажа
const CK = [
  [0.0, [3.4, U + 1.45, 1.5], [3.45, U + 1.0, -3.4], 50],
  [0.85, [3.45, U + 1.4, 1.0], [3.5, U + 1.0, -3.4], 50],
  [1.1, [1.5, U + 1.4, 1.0], [1.45, U + 1.05, -3.3], 50, 'whip'],
  [1.65, [1.45, U + 1.35, 0.75], [1.45, U + 1.05, -3.3], 50],
  [1.9, [1.65, U + 1.0, 2.8], [1.3, U + 0.3, -0.7], 48, 'whip'],
  [2.15, [1.7, U + 1.0, 2.7], [1.35, U + 0.35, -0.7], 48],
  [2.45, [3.85, U + 1.4, 1.6], [3.95, U + 0.95, -2.9], 50, 'whip'],
  [3.7, [3.95, U + 1.3, 0.9], [4.05, U + 0.95, -2.9], 50],
  [4.6, [4.1, U + 1.2, 0.4], [4.2, U + 0.85, -2.9], 48],
  [5.0, [0.25, 2.5, 3.5], [-0.1, 1.75, -0.6], 46, 'whip'],
  [5.45, [0.2, 2.4, 3.7], [-0.1, 1.7, -0.6], 46],
  [6.1, [0.35, 1.45, 4.4], [0.25, 1.15, -0.6], 48],
  [7.0, [0.35, 1.4, 4.2], [0.3, 1.15, -0.6], 48],
  [7.35, [-1.7, 1.55, 6.4], [-1.55, 1.25, -0.6], 48, 'whip'],
  [8.55, [-1.5, 1.6, 6.1], [-1.35, 1.3, -0.6], 48],
  [8.95, [0.55, 3.9, 3.0], [-0.15, 1.8, -0.6], 44, 'whip'],
  [10.15, [0.5, 3.85, 2.85], [-0.15, 1.8, -0.6], 44],
  [10.5, [-0.6, 1.62, 2.45], [0.15, 2.0, -0.6], 44, 'whip'],
  [11.75, [-0.55, 1.64, 2.35], [0.15, 2.0, -0.6], 44],
  [12.1, [-0.1, 2.55, 3.4], [-0.15, 1.8, -0.6], 48, 'whip'],
  [13.3, [-0.15, 2.45, 3.6], [-0.15, 1.75, -0.6], 48],
  [13.65, [-0.75, 1.45, 5.9], [-0.85, 1.2, -0.6], 48, 'whip'],
  [14.75, [-0.65, 1.4, 5.7], [-0.75, 1.2, -0.6], 48],
  [15.05, [0.3, 1.25, 4.3], [0.25, 1.05, -0.6], 48],
  [15.95, [0.35, 1.2, 4.1], [0.3, 1.0, -0.6], 48],
  [16.3, [1.75, 0.85, 3.3], [1.55, 0.5, -0.6], 46, 'whip'],
  [17.4, [1.7, 0.85, 3.1], [1.5, 0.5, -0.6], 46],
  [17.75, [-0.85, 0.95, 2.7], [-0.6, 0.7, -0.8], 46, 'whip'],
  [18.65, [-0.8, 0.95, 2.6], [-0.55, 0.7, -0.8], 46],
  [19.05, [0.55, 2.4, 7.4], [0.45, 1.95, -0.6], 48, 'whip'],
  [20.2, [0.35, 2.2, 6.6], [0.25, 1.85, -0.6], 48],
  [21.3, [0.15, 1.75, 5.2], [0.1, 1.55, -0.6], 48],
  [23.8, [0.2, 1.7, 5.0], [0.15, 1.5, -0.6], 48],
  [24.15, [0.75, 0.85, 3.4], [0.6, 0.65, -0.6], 46, 'whip'],
  [25.35, [0.7, 0.85, 3.2], [0.55, 0.7, -0.6], 46],
  [25.75, [-1.0, 1.3, 2.7], [-0.05, 1.55, -0.6], 44, 'whip'],
  [27.3, [-0.95, 1.32, 2.6], [-0.05, 1.57, -0.6], 44],
  [27.65, [-0.7, 1.2, 2.6], [-0.05, 1.3, -0.9], 46, 'whip'],
  [29.4, [-0.65, 1.2, 2.5], [-0.05, 1.3, -0.9], 46],
  [30.3, [0.3, 1.25, 3.9], [0.0, 1.15, -0.7], 48],
  [31.0, [-0.8, 3.25, 2.45], [0.0, 2.08, -0.6], 44, 'whip'],
  [33.4, [-0.75, 3.2, 2.35], [0.0, 2.08, -0.6], 44],
  [33.75, [-1.1, 1.4, 2.6], [-0.3, 1.6, -0.55], 44, 'whip'],
  [34.7, [-1.05, 1.42, 2.5], [-0.3, 1.6, -0.55], 44],
  [35.05, [0.2, 2.0, 6.6], [0.15, 1.7, -0.6], 48, 'whip'],
  [37.2, [0.15, 1.95, 6.3], [0.1, 1.7, -0.6], 48],
  [37.55, [0.35, 1.9, 6.0], [0.25, 1.75, -0.6], 48, 'whip'],
  [38.9, [0.3, 1.5, 5.0], [0.25, 1.3, -0.6], 48],
  [39.75, [0.95, 0.85, 2.7], [0.85, 0.65, -0.6], 46],
  [40.5, [0.9, 0.85, 2.55], [0.8, 0.65, -0.6], 46],
  [42.2, [0.15, 2.15, 9.6], [0.0, 1.85, -0.6], 48],
  [44.3, [0.1, 2.1, 9.2], [0.0, 1.85, -0.6], 48],
  [46.0, [0.5, 3.2, 21.0], [0.5, 2.9, -1.5], 48],
  [47.0, [0.5, 3.25, 21.6], [0.5, 2.9, -1.5], 48],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function camAt(t) {
  const K = CK; if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return lerpK(a, b, k, t); } }
  return K[K.length - 1];
}
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.0 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const ClampShader = { uniforms: { tDiffuse: { value: null } }, // NaN/Inf и пересвет → иначе bloom раздувает битый пиксель
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c.rgb)) || any(isinf(c.rgb))) c.rgb = vec3(0.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0); }' };

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 50, 220);
  const cam = new THREE.PerspectiveCamera(46, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- небо / свет ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(STYLE4.skyTop) }, hor: { value: new THREE.Color(STYLE4.skyHor) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(-9, 18, 15); sun.target.position.set(0, 1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -8, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.5); frontFill.position.set(2, 2, 20); scene.add(frontFill);
  const lampL = new THREE.PointLight(0xffc878, 0, 4.5, 1.4); scene.add(lampL);
  const phoneL = new THREE.PointLight(0xe0e8ff, 0, 0.8, 2); scene.add(phoneL);

  // ---------- земля в разрезе, двор ----------
  const G = new THREE.Group(); scene.add(G);
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, roughness: 0.95, color: 0xd8b090 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  { const g = new THREE.BoxGeometry(80, 6, 30); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { if (Math.abs(n.getZ(i)) > 0.5) uv.setXY(i, p.getX(i) / 2.4, p.getY(i) / 2.4); else uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4); } g.translate(0, -3, -15); const m = new THREE.Mesh(g, soilM); m.receiveShadow = true; G.add(m); }
  for (const [x0, x1, z0, z1] of [[-40, 40, -60, -4.3], [-40, HOUSE.x0 - 0.3, -4.3, 0], [HOUSE.x1 + 0.3, 40, -4.3, 0]]) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.003, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); }
  { const g = new THREE.PlaneGeometry(600, 540); g.rotateX(-Math.PI / 2); g.translate(0, -0.004, -330); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); }
  { const r = rng(21); const stoneM = sm(0x9a8f80, { roughness: 0.9 }); for (let i = 0; i < 160; i++) { const x = -14 + r() * 28, y = -0.35 - Math.pow(r(), 1.2) * 5.5; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.07, 0), stoneM); st.position.set(x, y, 0.0); st.scale.z = 0.5; G.add(st); } }
  G.add(makeFence(-14, -8, 14, -8));
  for (const [x, z, h, s] of [[-7.6, -3.0, 5.6, 2], [-10.5, -6.5, 6.3, 4], [-8.4, -10.5, 5.5, 6], [-13.0, -2.6, 6.0, 7], [8.6, -3.0, 5.8, 3], [11.5, -6.0, 6.5, 5], [9.2, -10.0, 6.0, 8], [3.0, -11.5, 6.5, 9], [-3.0, -12.0, 6.0, 10], [14.5, -2.8, 5.5, 11]]) { const tr = makeBlockyTree(h, s, 0x3f7a2e); tr.position.set(x, 0, z); G.add(tr); }
  for (const [x, z, s, sd] of [[-6.4, -1.4, 0.9, 11], [7.2, -1.4, 1.0, 13], [-9.0, -1.2, 0.8, 15], [10.0, -1.2, 0.9, 12]]) { const b = makeBlockyBush(sd, s); b.position.set(x, 0, z); G.add(b); }
  { const r = rng(9); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); } }
  { const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
    const N = 22000; const gr = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -18 + r() * 36, z = -Math.pow(r(), 1.4) * 13; if (z > -0.01 || (x > HOUSE.x0 - 0.35 && x < HOUSE.x1 + 0.35 && z > -4.35)) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; G.add(gr); }

  // ---------- дом, лестница, комнаты ----------
  const house = makeHouse(); G.add(house); const door = house.userData.door;
  const stairs = makeStairs(); G.add(stairs); const SU = stairs.userData;
  const bedroom = makeBedroom(); G.add(bedroom); const BR = bedroom.userData;
  const ground = makeGround(); G.add(ground);
  const junk = makeJunk(); junk.forEach((o) => scene.add(o));
  const mattress = makeMattress(); scene.add(mattress); const MAT = V3(0.78, FL, -0.66);
  const strip = makeStrip(); strip.position.set(1.42, FL, -0.45); strip.rotation.y = Math.PI / 2; scene.add(strip);
  const CAB = [V3(STAIR_X1 + 0.2, FL + 0.32, -0.55), V3(STAIR_X1 + 0.27, FL + 0.22, -0.5), V3(STAIR_X1 + 0.3, FL + 0.02, -0.3), V3(STAIR_X1 + 0.18, FL + 0.016, -0.2), V3(STAIR_X1 - 0.02, FL + 0.016, -0.2), V3(1.4, FL + 0.016, -0.25), V3(1.42, FL + 0.03, -0.31)];
  const cable = makeCable(CAB); scene.add(cable);
  const plug = new THREE.Group(); box(plug, 0.05, 0.06, 0.06, sm(0xf4f4f4), 0.025, 0, 0); plug.position.copy(CAB[0]); plug.position.x -= 0.03; scene.add(plug);
  const subBox = makeSubBox(); subBox.position.set(-0.72, FL, -0.88); subBox.rotation.y = 0.12; scene.add(subBox);
  const lamp = makeLamp(); lamp.position.set(-0.72, FL + 0.3, -0.92); scene.add(lamp);
  const stool = new THREE.Group(); { const m = sm(0xd86a3a, { roughness: 0.6 }); box(stool, 0.32, 0.04, 0.3, m, 0, 0.28, 0); for (const [a, b] of [[-0.13, -0.12], [0.13, -0.12], [-0.13, 0.12], [0.13, 0.12]]) box(stool, 0.035, 0.28, 0.035, m, a, 0.14, b); shadowAll(stool); } stool.position.set(LX - 0.05, FL, -0.58); scene.add(stool);
  const toolbox = makeToolbox(); toolbox.position.set(0.55, FL, -0.25); toolbox.rotation.y = -0.3; scene.add(toolbox);
  const sawdust = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), sm(0xe8c890, { roughness: 1 }), 40); sawdust.frustumCulled = false; scene.add(sawdust);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 140); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 140; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);

  // ---------- персонажи ----------
  const sq = { eyeStyle: 'square', top: 'tee', neck: 0.015 };
  const hero = new BlockyChar({ ...sq, coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#4a4f58', sole: '#2a2c30', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#f2c49b' });
  const mom = new BlockyChar({ ...sq, top: 'shirt', coat: '#c85a9a', cuff: '#c85a9a', skirt: '#3a3a6a', pants: '#e8b896', shoes: '#5a2a3a', hair: '#5a3418', hairStyle: 'long', browColor: '#4a2a14', eyeColor: '#6a4a2a', skin: '#f2c49b' });
  const dad = new BlockyChar({ ...sq, top: 'shirt', coat: '#4a7ad8', cuff: '#4a7ad8', pants: '#5a5a62', shoes: '#3a2a20', sole: '#1a1a1a', hair: '#2a1a10', hairStyle: 'slab', browColor: '#2a1a10', eyeColor: '#4a3a2a', skin: '#eab88e' });
  const sis = new BlockyChar({ ...sq, top: 'hoodie', coat: '#ff8ac0', pants: '#7a5ad8', shoes: '#ffffff', sole: '#aaa', hair: '#e0a040', hairStyle: 'long', browColor: '#b8822a', eyeColor: '#3a7ad8', skin: '#f5cda8' });
  hero.group.scale.setScalar(0.74); mom.group.scale.setScalar(0.76); dad.group.scale.setScalar(0.8); sis.group.scale.setScalar(0.55);
  for (const p of [hero, mom, dad, sis]) { scene.add(p.group); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const phone = makePhone(); scene.add(phone);
  const jig = makeJigsaw(); scene.add(jig);
  const drv = holdIn(makeScrewdriver(), hero, 0, -Math.PI / 2);
  const wax = holdIn(makeWax(), hero, 0, -Math.PI / 2 - 0.4);

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(ClampShader));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new ClosetHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [] });
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- позы ----------
  const S74 = 0.74;
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); ch.group.visible = true; };
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'smile');
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const SIT = { legR: [1.5, 0.1], legL: [1.5, 0.1], kneeR: 0.25, kneeL: 0.25, spine: [-0.32, 0, 0], head: [0.15, 0, 0] };
  const SEAT = { x: 0.5, z: -0.8, ry: 0.75 };  // где сидит на матрасе (3/4 к камере)  // сидит, ноги вперёд
  const sitY = (seat, sc = S74) => seat + 0.1 - 0.98 * sc;
  const SQUAT = { legR: [1.95, 0.22], legL: [1.95, 0.22], kneeR: 2.45, kneeL: 2.45, footR: -0.45, footL: -0.45, hipY: -0.5 }; // на корточках: ступни под телом (не уходят сквозь подступенок)
  const STAIRSIT = { legR: [1.5, 0.12], legL: [1.5, 0.12], kneeR: 1.05, kneeL: 1.05, spine: [0.95, 0, 0], head: [0.15, 0, 0] }; // сидит на ступеньке №9, ступни на №7 (не сквозь ступени), наклонился вперёд
  const PHONE = (ts) => ({ armR: [0.4, -0.15, 0.35], elbowR: 1.65, armL: [0.25, 0.25, 0], elbowL: 0.6, head: [0.38 + Math.sin(ts * 1.3) * 0.03, 0, 0] });
  const stairWalk = (ch, x0, x1, t0, t1, ts, sc) => { const u = smooth(seg(ts, t0, t1)); const x = lerp(x0, x1, u); const dir = Math.sign(x1 - x0);
    // высота — по ступенькам, плавно (стопа ставится на проступь)
    const y = stepY(x) * 0.5 + stepY(x + 0.1 * dir) * 0.5; return { x, y, ry: dir > 0 ? Math.PI / 2 : -Math.PI / 2, moving: ts > t0 && ts < t1, pose: walkPose(ts * 10, 0.5) }; };
  const walk = (ch, A, B, t0, t1, ts, speed = 9, amp = 0.45) => { const u = smooth(seg(ts, t0, t1)); const pos = A.clone().lerp(B, u); const dir = B.clone().sub(A); return { pos, ry: Math.atan2(dir.x, dir.z), moving: ts > t0 && ts < t1, pose: walkPose(ts * speed, amp) }; };

  // ---------- состояние мира по времени ----------
  const lidOpen = (t, ts) => { // угол крышки (0 закрыта … 1 ≈ 100°)
    if (TEASE(t)) return t < 5.12 ? 0 : t < 5.32 ? easeOutBack(seg(t, 5.12, 5.32), 1.6) : t < 5.62 ? 1 : 1 - smooth(seg(t, 5.62, 5.85));
    if (ts < 10.1) return 0;
    if (ts < 11.9) return 0.32 * smooth(seg(ts, 10.35, 10.6)) * (1 - smooth(seg(ts, 11.45, 11.75)));
    if (ts < 15.75) return smooth(seg(ts, 12.0, 12.4));
    if (ts < 16.0) return 1 - smooth(seg(ts, 15.6, 15.95));
    if (ts > 37.85 && ts < 38.65) return smooth(seg(ts, 37.88, 38.08)) * (1 - smooth(seg(ts, 38.3, 38.6)));
    return 0;
  };
  const wobLid = (ts) => { if (TEASE(ts) || ts < 20.4 || ts > 23.95) return 0; const on = smooth(seg(ts, 20.4, 20.55)) * (ts < 21.4 ? 0.5 : 1) * (1 - smooth(seg(ts, 23.6, 23.9)));
    const fast = ts > 22.2 ? Math.sin(ts * 26) : Math.sin(ts * 14) * 0.6; return on * fast; };
  const propUp = (t, ts) => { if (TEASE(t)) return t > 6.0 ? 1 : 0; if (ts < 27.6) return -1; // -1 — ещё нет
    if (ts < 30.5) return smooth(seg(ts, 28.6, 29.15));
    if (ts < 34.84) return 0; if (ts < 37.3) return 1; if (ts < 38.6) return 0; return smooth(seg(ts, 38.62, 38.9)); };

  // ---------- герой ----------
  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let ph = null; // ph: 'hand' | 'free' | null
    drv.visible = false; wax.visible = false; jig.visible = false; hero.group.rotation.set(0, 0, 0);
    const BED = V3(4.4, F2 + 0.55, -3.45);
    if (TEASE(t) && t < 4.8) { // ---- спальня ----
      place(hero, BED.x, sitY(BED.y), BED.z, 0); p = { ...SIT, ...PHONE(t) }; ph = 'hand'; f = { eyes: 'half', mouth: 'smile', brow: null };
      if (t > 0.05 && t < 0.9) { const k = seg(t, 0.05, 0.9); hero.group.position.y += Math.sin(Math.min(1, k * 2.2) * Math.PI) * 0.22; p = { ...SIT, spine: [-0.1, 0, 0], armR: [2.6, 0.5, 0], elbowR: 0.3, armL: [2.5, 0.5, 0], elbowL: 0.3, head: [-0.1, -0.35, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; ph = 'free';
        if (t > 0.72) { p = { ...SIT, ...PHONE(t) }; ph = 'hand'; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; } }
      else if (t >= 0.9 && t < 2.2) { p = { ...SIT, ...PHONE(t), head: [0.05, t < 1.75 ? -0.75 : -0.9, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
      else if (t >= 2.2 && t < 3.85) { p = { ...SIT, armR: [0.5, -0.1, 0.3], elbowR: 1.2, armL: [0.4, 0.1, 0], elbowL: 0.6, head: [0.05, -0.55, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; ph = 'hand'; }
      else if (t < 4.3) { const k = smooth(seg(t, 3.85, 4.05)); hero.group.position.y -= 0.22 * k * (t < 4.22 ? 1 : 0); p = mixPose({ ...SIT }, { ...SIT, spine: [0.35, 0, 0], armR: [1.6, 0.1, 0.5], elbowR: 2.0, armL: [1.6, 0.1, 0.5], elbowL: 2.0, head: [0.3, 0, 0], legR: [1.6, 0.1], legL: [1.6, 0.1], kneeR: 1.9, kneeL: 1.9 }, k); f = { eyes: 'squeeze', mouth: 'flat', brow: 'worried' }; ph = 'hand'; }
      else { p = { ...SIT, spine: [0.1, 0, 0], armR: [1.2, 0.3, 0.3], elbowR: 1.6, armL: [0.6, 0.6, 0], elbowL: 0.8, head: [0.0, -0.5, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; ph = 'hand'; }
    } else if (TEASE(t)) { // ---- тизер: выглядывает из ступеньки, падает на матрас ----
      if (t < 5.55) { const k = easeOutBack(seg(t, 5.1, 5.3), 1.5); place(hero, LX - 0.05, FL + 0.3 * k, -0.58, 0.15); p = { armR: [2.4, 0.3, 0], elbowR: 1.2, armL: [1.3, 0.3, 0.3], elbowL: 1.6 }; ph = 'hand'; f = { eyes: 'happy', mouth: 'grin', brow: 'up' };
        if (t > 5.3) f = { eyes: Math.sin(t * 9) > 0.7 ? 'wink' : 'happy', mouth: 'grin' }; }
      else if (t < 5.95) { const u = seg(t, 5.55, 5.95); const x = lerp(LX - 0.05, SEAT.x, smooth(u)); place(hero, x, lerp(FL + 0.32, sitY(FL + 0.16), u * u) + Math.sin(u * Math.PI) * 0.15, lerp(-0.58, SEAT.z, u), lerp(0.15, SEAT.ry, u)); p = mixPose({ armR: [2.6, 0.3, 0], armL: [2.6, 0.3, 0] }, SIT, smooth(u)); ph = 'hand'; f = { eyes: 'happy', mouth: 'grin' }; }
      else { place(hero, SEAT.x, sitY(FL + 0.16), SEAT.z, SEAT.ry); p = { ...SIT, ...PHONE(t) }; ph = 'hand'; f = { eyes: 'happy', mouth: 'grin' }; if (t > 6.3) f = { eyes: 'half', mouth: 'smile', brow: 'up' }; }
    } else if (ts < 8.75) { // смотрит на лестницу, выбирает
      place(hero, -2.75, FL, -0.6, Math.PI / 2 - 0.35); p = { armR: [0.3, 0.2, 0], armL: [0.2, 0.1, 0], head: [-0.35, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'up' };
      if (ts > 7.4) p.head = [-0.4 - 0.15 * Math.sin((ts - 7.4) * 5), 0.25 * Math.sin((ts - 7.4) * 3), 0];
      if (ts > 8.05) { p = { armR: [1.9, 0.2, 0], elbowR: 0.1, armL: [0.2, 0.1, 0], head: [-0.5, 0, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
    } else if (ts < 10.25) { // выпиливает по контуру: идёт за лобзиком
      const sp = sawPt(ts); const lcx = (LID.x0 + LID.x1) / 2, lcz = (LID.z0 + LID.z1) / 2; const hx = Math.min(lcx + (sp.x - lcx) * 0.3, -0.12), hz = lcz + (sp.z - lcz) * 0.3; // сидит на корточках у центра крышки и поворачивается за лобзиком (ступни не заходят в подступенок)
      place(hero, hx, SY, hz, Math.atan2(sp.x - hx, sp.z - hz)); p = { ...SQUAT, spine: [0.75, 0, 0], armR: [1.05, 0.05, 0], elbowR: 0.45, armL: [1.0, -0.05, 0], elbowL: 0.5, head: [0.35, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      jig.visible = true;
    } else if (ts < 11.85) { // мебельные петли: на коленях сбоку, отвёртка
      place(hero, 0.97, sitY(STEPS[9].y) + 0.025, -0.62, -Math.PI / 2); drv.visible = true; const w = Math.sin(ts * 14); p = { ...STAIRSIT, armR: [1.25, 0.05, 0.25 * w], elbowR: 0.35, armL: [0.9, 0.1, 0], elbowL: 0.8 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < 13.05) { // открывает люк
      place(hero, -0.82, STEPS[5].y, -0.55, Math.PI / 2); const k = smooth(seg(ts, 11.95, 12.3)); p = { spine: [0.5 * (1 - k) + 0.1, 0, 0], armR: [1.2 + 1.0 * k, 0.1, 0], elbowR: 0.3, armL: [1.2 + 1.0 * k, -0.1, 0], elbowL: 0.3, kneeR: 0.4 * (1 - k), kneeL: 0.4 * (1 - k), hipY: -0.06 * (1 - k) }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' };
      if (ts > 12.5) { p = { armR: [2.7, 0.35, 0], elbowR: 0.2, armL: [0.3, 0.2, 0], head: [0, -0.3, 0] }; place(hero, -0.82, STEPS[5].y, -0.55, 0.5); }
    } else if (ts < 13.45) { // прыгает в люк
      const u = seg(ts, 13.05, 13.45); place(hero, lerp(-0.82, LX - 0.05, smooth(u)), lerp(STEPS[5].y, FL, u * u) + Math.sin(u * Math.PI) * 0.35, lerp(-0.55, -0.6, u), Math.PI / 2 * (1 - u)); p = { armR: [2.8, 0.3, 0], armL: [2.8, 0.3, 0], legR: [0.5, 0.05], legL: [0.2, 0.05], kneeR: 0.8, kneeL: 0.5 }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' };
    } else if (ts < 14.85) { // выкидывает хлам наружу
      place(hero, LX - 0.02, FL, -0.6, 0.3); const s = Math.sin((ts - JUNK0) / 0.095 * Math.PI); p = { armR: [2.5 + 0.4 * s, 0.25, 0], elbowR: 0.5 - 0.4 * s, armL: [2.5 + 0.4 * s, 0.25, 0], elbowL: 0.5 - 0.4 * s, head: [-0.35, 0, 0], spine: [-0.08, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < 15.6) { // принимает матрас и бросает на пол
      place(hero, LX + 0.05, FL, -0.62, 0.4); const k = smooth(seg(ts, 15.15, 15.4)); p = { armR: [2.7 - 1.6 * k, 0.3, 0], elbowR: 0.3, armL: [2.7 - 1.6 * k, 0.3, 0], elbowL: 0.3, head: [-0.3 + 0.4 * k, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
    } else if (ts < 16.1) { // плюхается на матрас
      const u = seg(ts, 15.6, 16.0); place(hero, lerp(LX + 0.05, SEAT.x, smooth(u)), lerp(FL, sitY(FL + 0.16), smooth(u)) + Math.sin(u * Math.PI) * 0.12, lerp(-0.62, SEAT.z, u), SEAT.ry * u); p = mixPose({}, SIT, smooth(u)); f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 17.5) { // удлинитель: тянется к розетке-удлинителю
      place(hero, 1.0, sitY(FL + 0.16), -0.55, Math.PI / 2 - 0.3); const k = smooth(seg(ts, 16.1, 16.4)); p = { ...SIT, spine: [0.2 * k, 0, 0], armR: [1.2 * k, 0.1, 0], elbowR: 0.3, armL: [0.9 * k, 0.1, 0], elbowL: 0.4, head: [0.2, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
      if (ts > 17.1) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 18.75) { // ставит лампу
      place(hero, -0.22, FL, -0.72, -1.1); const k = smooth(seg(ts, 17.55, 17.85)); p = { armR: [1.2 * k + 0.2, 0.0, 0], elbowR: 0.6, armL: [1.0 * k + 0.2, 0.0, 0], elbowL: 0.7, spine: [0.3 * k, 0, 0], head: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
      if (ts > 18.25) { p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [-0.1, 0.4, 0] }; f = { eyes: 'happy', mouth: 'grin' }; place(hero, -0.22, FL, -0.72, -0.3); }
    } else if (ts < 24.0) { // залип в телефоне → мама сверху
      place(hero, SEAT.x, sitY(FL + 0.16), SEAT.z, SEAT.ry); p = { ...SIT, ...PHONE(ts) }; ph = 'hand'; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
      if (ts > 20.4) { p = { ...SIT, ...PHONE(ts), head: [-0.45, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
      if (ts > 22.25) { p = { ...SIT, spine: [-0.1, 0, 0], armR: [0.6, 0.3, 0.3], elbowR: 1.8, armL: [1.4, 0.3, 0.3], elbowL: 2.2, head: [-0.45, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
    } else if (ts < 25.5) { // срочно спасать!
      const k = smooth(seg(ts, 24.0, 24.3)); place(hero, lerp(SEAT.x, 0.55, k), lerp(sitY(FL + 0.16), FL, k), lerp(SEAT.z, -0.65, k), SEAT.ry * (1 - k)); p = mixPose(SIT, { armR: [2.6, 0.6, 0], elbowR: 0.2, armL: [2.6, 0.6, 0], elbowL: 0.2, head: [-0.1, 0, 0] }, k); f = { eyes: 'wide', mouth: 'scream', brow: 'up' };
      if (ts > 24.7) { p = { armR: [0.6, 0.2, 0], elbowR: 0.5, armL: [0.6, 0.2, 0], elbowL: 0.5, spine: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < 27.45) { // уголки изнутри: отвёртка вверх
      const corners = [[LID.x0 + 0.25, -0.75], [LID.x0 + 0.25, -0.45], [LID.x1 - 0.25, -0.75], [LID.x1 - 0.3, -0.45]]; const i = clamp(Math.floor((ts - 26.0) / 0.26), 0, 3); const c = corners[i];
      place(hero, 0.4, FL, -0.5, -0.75); drv.visible = true; const w = Math.sin(ts * 16); const rx = i < 2 ? 0.35 : 0; p = { armR: [2.75, 0.15 + rx, 0.3 * w], elbowR: 0.25, armL: [2.3, 0.2, 0], elbowL: 0.5, head: [-0.5, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < 30.5) { // выдвижной упор
      place(hero, SU.PX + 0.55, FL, -0.7, -1.2); const k = smooth(seg(ts, 28.55, 29.15)); p = { armR: [1.3 + 0.9 * k, 0.1, 0.2], elbowR: 0.7 - 0.5 * k, armL: [1.2 + 0.9 * k, 0.1, 0.2], elbowL: 0.7 - 0.5 * k, head: [-0.2 - 0.25 * k, 0, 0], spine: [0.15 * (1 - k), 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 29.5) { place(hero, 0.45, FL, -0.55, -0.2); const knock = Math.max(0, Math.sin((ts - 29.5) * 14)) * (ts < 30.1 ? 1 : 0); p = { armR: [2.8, 0.1, 0], elbowR: 0.3 + knock * 0.5, armL: [0.3, 0.3, 0], head: [-0.4, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; if (ts > 30.1) { p = { armR: [1.5, 0.3, 0], elbowR: 1.6, armL: [0.2, 0.2, 0], head: [0, 0, 0.1] }; } }
    } else if (ts < 33.5) { // воск по щелям: на коленях на ступеньке ниже
      place(hero, 0.97, sitY(STEPS[9].y) + 0.025, -0.62, -Math.PI / 2); wax.visible = true; const w = Math.sin(ts * 12); p = { ...STAIRSIT, armR: [1.2, 0.1, 0.3 * w], elbowR: 0.3, armL: [0.9, 0.1, 0], elbowL: 0.8 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 33.2) { p = { ...STAIRSIT, spine: [0.1, 0, 0], armR: [1.5, 0.3, 0], elbowR: 1.6, armL: [0.2, 0.2, 0], head: [0, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < 34.84) { // магнитный замок изнутри
      place(hero, 0.3, FL, -0.45, -1.0); const k = smooth(seg(ts, 33.55, 33.8)); p = { armR: [2.5 * k + 0.2, 0.2, 0], elbowR: 0.4, armL: [2.3 * k + 0.2, 0.2, 0], elbowL: 0.5, head: [-0.5 * k, 0.1, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
      if (ts > 34.25) { p = { armR: [1.5, 0.3, 0], elbowR: 1.6, armL: [0.3, 0.2, 0], head: [-0.3, 0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < 37.32) { // мама прыгает сверху — внизу тихо
      place(hero, SEAT.x, sitY(FL + 0.16), SEAT.z, SEAT.ry); p = { ...SIT, ...PHONE(ts) }; ph = 'hand'; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
      if (ts > 35.55 && ts < 36.75) { p = { ...SIT, armR: [1.0, -0.1, 0.2], elbowR: 2.4, armL: [0.9, -0.2, 0.3], elbowL: 1.45, head: [-0.35, 0, 0] }; f = { eyes: 'half', mouth: 'smile', brow: 'up' }; }
    } else if (ts < 37.95) { // спускается сверху к ступеньке
      const w = stairWalk(hero, STAIR_X1 + 0.6, STEPS[WIDE + 1].x0 + 0.12, 37.32, 37.95, ts); place(hero, w.x, w.y, -0.62, w.ry); p = w.moving ? w.pose : {}; f = { eyes: 'happy', mouth: 'grin' }; ph = 'hand';
    } else if (ts < 38.25) { // открывает и ныряет
      const u = seg(ts, 38.05, 38.25); const x0 = STEPS[WIDE + 1].x0 + 0.12; place(hero, lerp(x0, LX - 0.05, smooth(u)), lerp(STEPS[WIDE + 1].y, FL, u * u) + Math.sin(u * Math.PI) * 0.25, lerp(-0.62, -0.6, u), -Math.PI / 2 * (1 - u)); p = ts < 38.05 ? { armR: [1.4, 0.2, 0], elbowR: 0.4, armL: [0.3, 0.2, 0], spine: [0.4, 0, 0] } : { armR: [2.8, 0.3, 0], armL: [2.8, 0.3, 0], legR: [0.4, 0.05], legL: [0.2, 0.05], kneeR: 0.6, kneeL: 0.4 }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; ph = 'hand';
    } else if (ts < 38.95) { // закрывает люк, выдвигает упор
      if (ts < 38.62) { place(hero, LX + 0.05, FL, -0.6, 0.2); p = { armR: [2.8, 0.3, 0], elbowR: 0.25, armL: [2.8, 0.3, 0], elbowL: 0.25, head: [-0.4, 0, 0] }; }
      else { place(hero, SU.PX + 0.36, FL, -0.75, -0.9); const k = smooth(seg(ts, 38.62, 38.9)); p = { armR: [1.3 + 0.9 * k, 0.1, 0.2], elbowR: 0.7 - 0.5 * k, armL: [1.2 + 0.9 * k, 0.1, 0.2], elbowL: 0.7 - 0.5 * k, head: [-0.3, 0, 0] }; }
      f = { eyes: 'half', mouth: 'grin', brow: 'up' };
    } else if (ts < 39.35) { // плюхается на матрас
      const u = seg(ts, 38.95, 39.35); place(hero, lerp(SU.PX + 0.36, SEAT.x, smooth(u)), lerp(FL, sitY(FL + 0.16), smooth(u)) + Math.sin(u * Math.PI) * 0.12, lerp(-0.75, SEAT.z, u), lerp(-0.9, SEAT.ry, u)); p = mixPose({}, SIT, smooth(u)); f = { eyes: 'happy', mouth: 'grin' };
    } else { // залипает в телефоне
      place(hero, SEAT.x, sitY(FL + 0.16), SEAT.z, SEAT.ry); p = { ...SIT, ...PHONE(ts) }; ph = 'hand'; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
      if (ts > 40.6) f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 44.75) { p = { ...SIT, armR: [1.05, -0.15, 0.25], elbowR: 1.55, armL: [2.6, 0.4, 0], elbowL: 0.3 }; }
    }
    hero.pose(p); hero.setFace(f); return ph;
  }
  // лобзик идёт по контуру (против часовой: перед → лево → зад → право)
  const L = LID; const PER = [[L.x1, L.z1], [L.x0, L.z1], [L.x0, L.z0], [L.x1, L.z0], [L.x1, L.z1]];
  const segLen = PER.slice(1).map((p, i) => Math.hypot(p[0] - PER[i][0], p[1] - PER[i][1])); const PERL = segLen.reduce((a, b) => a + b, 0);
  function sawPt(ts) { let d = clamp(seg(ts, CUT0, CUT1)) * PERL; for (let i = 0; i < 4; i++) { if (d <= segLen[i] || i === 3) { const k = clamp(d / segLen[i]); return { x: lerp(PER[i][0], PER[i + 1][0], k), z: lerp(PER[i][1], PER[i + 1][1], k), side: i, k }; } d -= segLen[i]; } }

  // ---------- мама ----------
  function momUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null };
    if (TEASE(t)) {
      if (t >= 4.8) { hide(mom); return; }
      if (t < 0.98) { // врывается в дверь
        const u = smooth(seg(t, 0.0, 0.25)); place(mom, 2.75, F2, lerp(HOUSE.zb - 0.6, HOUSE.zb + 0.45, u), 0.45); p = { spine: [0.3, 0, 0], armR: [1.5, 0.5, 0], elbowR: 0.3, armL: [0.3, 0.3, 0], head: [-0.1, 0.3, 0] }; f = { eyes: 'wide', mouth: talk(t), brow: 'angry' };
      } else if (t < 1.72) { // из шкафа
        const u = smooth(seg(t, 1.0, 1.18)); place(mom, 1.15, F2, lerp(-3.7, -3.05, u), 0.55); p = { spine: [0.25, 0, 0], armR: [1.9, 0.6, 0], elbowR: 0.2, armL: [1.9, 0.6, 0], elbowL: 0.2, head: [0, 0.4, 0] }; f = { eyes: 'wide', mouth: talk(t), brow: 'angry' };
      } else if (t < 2.25) { // голова из лестничного проёма
        const u = easeOutBack(seg(t, 1.76, 1.95), 1.8); place(mom, 1.05, lerp(STEPS[7].y, STEPS[9].y, u), -0.6, 0.6); p = { armR: [1.2, 0.4, 0], elbowR: 0.5, armL: [0.2, 0.2, 0], head: [-0.15, 0.4, 0] }; f = { eyes: 'wide', mouth: talk(t), brow: 'angry' };
      } else { // у кровати: ругает, грозит пальцем, сдёргивает одеяло
        place(mom, 3.45, F2, -2.75, 1.25); const wag = Math.sin(t * 16) * 0.25; p = { armR: [2.3, 0.1, wag], elbowR: 0.3, armL: [0.6, 0.7, 0], elbowL: 1.9, head: [0.05, 0.15, 0] }; f = { eyes: 'half', mouth: talk(t), brow: 'angry' };
        if (t > 3.85) { p = { armR: [0.5, 0.5, 0], elbowR: 1.9, armL: [0.5, 0.5, 0], elbowL: 1.9, head: [0.2, 0.15, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
        if (t > 4.18) { const k = smooth(seg(t, 4.18, 4.4)); p = { armR: [1.2 + 1.4 * k, 0.2, 0], elbowR: 0.3, armL: [1.2 + 1.4 * k, 0.2, 0], elbowL: 0.3, spine: [0.3 - 0.45 * k, 0, 0], head: [0, 0.15, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'angry' }; }
      }
      mom.pose(p); mom.setFace(f); return;
    }
    const XT = STAIR_X1 + 0.9;
    if (ts > 18.8 && ts < 25.3) { // спускается, наступает на люк, замечает, уходит
      let x, y, ry = -Math.PI / 2; p = {};
      if (ts < 20.3) { const w = stairWalk(mom, XT, LX + 0.05, 18.85, 20.3, ts); x = w.x; y = w.y; p = w.pose; f = { eyes: 'open', mouth: 'smile' }; }
      else if (ts < 23.95) { x = LX + 0.05; y = SY - Math.abs(wobLid(ts)) * 0.012; p = {}; f = { eyes: 'open', mouth: 'smile' };
        if (ts > 21.45) { p = { head: [0.55, 0, 0], armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0] }; f = { eyes: 'half', mouth: 'o', brow: 'up' }; }
        if (ts > 22.25) { const r = wobLid(ts); p = { head: [0.55, 0, 0], legR: [0.25 + r * 0.15, 0.08], kneeR: 0.3, armR: [0.3, 0.5, 0], elbowR: 0.6, armL: [0.3, 0.6, 0], elbowL: 1.2, spine: [0.1 + r * 0.05, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
        ry = -Math.PI / 2 + (ts > 22.25 ? 0.6 : 0); }
      else { const w = stairWalk(mom, LX + 0.05, -3.8, 23.95, 25.3, ts); x = w.x; y = w.y; p = w.pose; f = { eyes: 'half', mouth: 'frown', brow: 'up' }; }
      place(mom, x, y, -0.62, ry); mom.pose(p); mom.setFace(f); return;
    }
    if (ts > 35.0 && ts < 37.32) { // прыгает на ступеньке — монолит
      let x, y, ry = -Math.PI / 2;
      if (ts < 35.55) { const w = stairWalk(mom, STEPS[WIDE + 2].x0 + 0.15, LX + 0.05, 35.0, 35.55, ts); x = w.x; y = w.y; p = w.pose; f = { eyes: 'half', mouth: 'flat', brow: 'up' }; }
      else if (ts < 36.75) { x = LX + 0.05; const j = Math.abs(Math.sin((ts - 35.55) * 7.8)); y = SY + j * 0.22; ry = -Math.PI / 2 + 0.7; p = { armR: [0.4 + j * 1.5, 0.5, 0], armL: [0.4 + j * 1.5, 0.5, 0], kneeR: (1 - j) * 0.5, kneeL: (1 - j) * 0.5, legR: [(1 - j) * 0.3, 0.05], legL: [(1 - j) * 0.3, 0.05], hipY: -(1 - j) * 0.08 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else { x = LX + 0.05; y = SY; ry = -Math.PI / 2 + 0.7; p = { armR: [0.5, 0.9, 0], elbowR: 1.4, armL: [0.5, 0.9, 0], elbowL: 1.4, head: [0, 0, 0.2] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; if (ts > 37.0) { const w = stairWalk(mom, LX + 0.05, -2.0, 37.0, 37.32, ts); x = w.x; y = w.y; p = w.pose; } }
      place(mom, x, y, -0.62, ry); mom.pose(p); mom.setFace(f); return;
    }
    if (ts > 40.5) { // финал: стоит на люке, болтает
      place(mom, LX + 0.05, SY, -0.4, -0.5); p = { armR: [0.6, 0.3, 0], elbowR: 1.6, armL: [0.3, 0.2, 0], head: [0, 0.3, 0] }; f = { eyes: 'happy', mouth: talk(ts), brow: null }; mom.pose(p); mom.setFace(f); return;
    }
    hide(mom);
  }
  function familyUpdate(t, ts) {
    if (TEASE(t) || ts < 40.5) { hide(dad); hide(sis); return; }
    // папа идёт вверх по лестнице, сестра сидит на нижних ступеньках
    const w = stairWalk(dad, STEPS[2].x0 + 0.15, STEPS[9].x0 + 0.15, 41.0, 44.2, ts); place(dad, w.x, w.y, -0.98, w.moving ? w.ry : 0.6); dad.pose(w.moving ? { ...w.pose, armL: [0.9, 0.1, 0.3], elbowL: 1.3 } : { armR: [0.4, 0.3, 0], armL: [0.9, 0.1, 0.3], elbowL: 1.3 }); dad.setFace({ eyes: 'open', mouth: 'smile', brow: null });
    place(sis, -1.95, sitY(STEPS[1].y, 0.55), -0.6, 0); sis.pose({ ...SIT, spine: [-0.1, 0, 0], legR: [1.5, 0.1], legL: [1.5, 0.1], kneeR: 1.5, kneeL: 1.5, armR: [0.6, 0.2, 0], elbowR: 1.2, armL: [0.6, 0.2, 0], elbowL: 1.2, head: [0.1, 0.3 * Math.sin(ts * 2), 0] }); sis.setFace({ eyes: 'happy', mouth: 'grin' });
  }

  return {
    render(t) {
      const tease = TEASE(t), ts = DBT || t;
      const tt = tease ? t : ts;
      // ---- небо, свет ----
      skyMat.uniforms.top.value.setHex(STYLE4.skyTop); skyMat.uniforms.hor.value.setHex(STYLE4.skyHor); scene.fog.color.copy(skyMat.uniforms.hor.value);
      // ---- ступенька: выпиливание, щели, крышка ----
      const cutDone = tease || ts >= CUT1; SU.full.visible = !cutDone; SU.frame.visible = cutDone; SU.lid.visible = cutDone;
      { const sp = tease ? null : sawPt(ts);
        SU.gaps.forEach((m, i) => { const b = m.userData.b; let k = 1;
          if (!tease && ts < CUT1) { k = !sp || ts < CUT0 ? 0 : i < sp.side ? 1 : i > sp.side ? 0 : sp.k; }
          let vis = k > 0.001; const wk = tease ? 1 : smooth(seg(ts, WAX[i], WAX[i + 1] - 0.05));
          if (!tease && ts > 20.4 && ts < 24.0) vis = true;
          const x0 = b.x0, x1 = b.x1, z0 = b.z0, z1 = b.z1; const horiz = i % 2 === 0; // 0,2 — вдоль x; 1,3 — вдоль z
          if (horiz) { const xa = i === 0 ? lerp(x1, x0, k) : lerp(x0, x1, k), xb = i === 0 ? x1 : x0; m.scale.set(Math.max(0.001, Math.abs(xb - xa)), 0.003, z1 - z0); m.position.set((xa + xb) / 2, LY + 0.0015, (z0 + z1) / 2); }
          else { const za = i === 1 ? lerp(z1, z0, k) : lerp(z0, z1, k), zb = i === 1 ? z1 : z0; m.scale.set(x1 - x0, 0.003, Math.max(0.001, Math.abs(zb - za))); m.position.set((x0 + x1) / 2, LY + 0.0015, (za + zb) / 2); }
          m.material.color.setHex(0x1a120c).lerp(new THREE.Color(0xb5773e), wk * 0.97); m.visible = vis && wk < 0.995; }); }
      { const a = lidOpen(t, ts); const w = wobLid(ts); SU.lidPiv.rotation.set(0, 0, -a * 1.75 + w * 0.1); SU.lidPiv.position.y = LY - Math.abs(w) * 0.012 + (!tease && ts > 34.22 && ts < 34.4 ? -0.006 * Math.sin(seg(ts, 34.22, 34.4) * Math.PI) : 0); }
      // ---- петли, уголки, упор, магниты (появляются «попом») ----
      const popK = (t0, d = 0.3) => tease ? 1 : easeOutBack(seg(ts, t0, t0 + d), 2.2);
      const setPop = (o, k, s = 1) => { o.visible = k > 0.002; o.scale.setScalar(Math.max(0.001, k * s)); };
      SU.hinges.children.forEach((h, i) => setPop(h, popK(10.75 + i * 0.35)));
      SU.brackets.forEach((b, i) => setPop(b, popK(26.15 + i * 0.26)));
      { const pu = propUp(t, ts); SU.propG.visible = pu > -0.5; if (pu > -0.5) { const k = tease ? 1 : popK(27.7, 0.35); SU.propG.scale.set(1, 1, 1); SU.prop.position.y = SY - 0.06 - 0.32 * (1 - Math.max(0, pu)); SU.propG.children.forEach((c) => { if (c !== SU.prop) c.scale.setScalar(Math.max(0.001, k)); }); SU.prop.scale.setScalar(Math.max(0.001, k)); } }
      setPop(SU.magFrame, popK(33.6)); setPop(SU.magLid, popK(33.85));
      // ---- хлам, матрас, удлинитель, лампа ----
      const HATCHP = V3(LX, LY + 0.25, LZ);
      junk.forEach((o, i) => { const h = o.userData.home; const t0 = JUNK0 + i * 0.095, d = 0.6; const pile = V3(-3.05 - (i % 3) * 0.38, FL, -0.45 - Math.floor(i / 3) * 0.48);
        if (tease || ts > 18.75) { o.visible = false; return; } o.visible = true;
        if (ts < t0) { o.position.set(h.x, FL, h.z); o.rotation.set(0, h.ry, h.rz); return; }
        const u = seg(ts, t0, t0 + d); const p0 = V3(h.x, FL, h.z);
        if (u < 0.35) { const k = smooth(u / 0.35); o.position.lerpVectors(p0, HATCHP, k); }
        else { const k = (u - 0.35) / 0.65; o.position.lerpVectors(HATCHP, pile, k); o.position.y += Math.sin(k * Math.PI) * 1.1; }
        o.rotation.set(u * 5 * (i % 2 ? 1 : -1), h.ry + u * 3, h.rz + (u >= 1 ? 0 : u * 2)); if (u >= 1) o.rotation.set(0, h.ry + 3, h.rz); });
      { let vis = tease || ts > 14.85; mattress.visible = vis;
        if (vis) { if (tease || ts > 15.55) { mattress.position.copy(MAT); mattress.rotation.set(0, 0, 0); mattress.scale.set(1, 1, 1); if (!tease && ts < 16.0) { const b = Math.abs(Math.sin((ts - 15.55) * 22)) * Math.exp(-(ts - 15.55) * 8); mattress.scale.set(1 + b * 0.08, 1 - b * 0.35, 1 + b * 0.08); } }
          else if (ts < 15.15) { const u = seg(ts, 14.85, 15.15); mattress.position.set(LX, lerp(LY + 1.0, LY - 0.85, u), LZ); mattress.rotation.set(0, Math.PI / 2, Math.PI / 2); mattress.scale.set(0.75, 1, 0.75); }
          else { const u = smooth(seg(ts, 15.15, 15.55)); mattress.position.set(lerp(LX, MAT.x, u), lerp(LY - 0.85, FL, u) + Math.sin(u * Math.PI) * 0.15, lerp(LZ, MAT.z, u)); mattress.rotation.set(0, Math.PI / 2 * (1 - u), Math.PI / 2 * (1 - u)); mattress.scale.set(lerp(0.75, 1, u), 1, lerp(0.75, 1, u)); } } }
      { const k = tease ? 1 : smooth(seg(ts, 16.15, 17.2)); cable.visible = k > 0.01; cable.geometry.setDrawRange(0, Math.floor(k * cable.userData.n / 3) * 3); plug.visible = cable.visible; setPop(strip, popK(16.5)); SU.gaps; strip.userData.led.material.emissiveIntensity = (tease || ts > 17.15) ? 2.5 : 0; strip.userData.led.material.color.setHex((tease || ts > 17.15) ? 0x3aff5a : 0x333333); strip.userData.led.material.emissive.copy(strip.userData.led.material.color); }
      setPop(subBox, popK(17.55)); setPop(lamp, popK(17.75));
      { const on = tease ? t > 5.4 : ts > 18.3; const k = on ? (tease ? 1 : smooth(seg(ts, 18.3, 18.4))) : 0; lamp.userData.bulb.material.emissiveIntensity = 2.2 * k; lamp.updateMatrixWorld(true); lamp.userData.bulb.getWorldPosition(lampL.position); lampL.intensity = 2.6 * k * (lamp.visible ? 1 : 0); }
      stool.visible = tease || ts > 37.3; toolbox.visible = !tease && ts > 24.3 && ts < 30.6; if (toolbox.visible) setPop(toolbox, popK(24.3, 0.3));
      // ---- комнаты: дверь, шкаф, одеяло ----
      { let a = 0; if (tease) a = t < 0.25 ? easeOut(seg(t, 0.0, 0.2)) * 1.6 : 1.6 - 0.12 * wobble(t, 0.2, 5, 6); door.rotation.y = -a; }
      BR.wdDoors.forEach((d, i) => { const s = i ? 1 : -1; let a = 0; if (tease && t > 0.98) a = easeOutBack(seg(t, 0.98, 1.15), 2) * 1.6; d.rotation.y = s * a; });
      { const B = BR.blanket; B.visible = true; B.position.set(4.4, F2 + 0.6, -2.35); B.rotation.set(0, 0, 0); B.scale.set(1, 1, 1);
        if (tease && t > 3.85 && t < 4.22) { const k = smooth(seg(t, 3.85, 4.05)); B.position.set(4.4, F2 + 0.6 + 0.4 * k, -2.35 - 0.8 * k); B.scale.set(1, 1 + 7 * k, 1 - 0.3 * k); }
        if (tease && t >= 4.22) { const u = seg(t, 4.22, 4.7); B.position.set(4.4 - 2.6 * easeOut(u), F2 + 1.15 + Math.sin(u * Math.PI) * 0.6 - u * 0.5, -2.6 + 0.2 * u); B.rotation.set(u * 2, 0, u * 3); } }
      // ---- персонажи ----
      const ph = heroUpdate(t, ts); momUpdate(t, ts); familyUpdate(t, ts);
      hero.group.updateMatrixWorld(true);
      // телефон: в правой руке экраном к лицу, либо летит (испуг в начале), либо спрятан
      { phone.visible = !!ph; if (ph === 'hand') { hero.hands[0].updateMatrixWorld(true); phone.position.copy(hero.hands[0].localToWorld(V3(0.03, -0.06, 0.1))); hero.hands[0].getWorldQuaternion(phone.quaternion); phone.quaternion.multiply(qq.setFromEuler(new THREE.Euler(...PE))); phone.scale.setScalar(1.15); }
        else if (ph === 'free') { const u = seg(t, 0.08, 0.72); phone.position.set(4.4 + 0.15 * u, F2 + 1.25 + Math.sin(u * Math.PI) * 0.75, -3.05); phone.rotation.set(u * 9, u * 4, 0); phone.scale.setScalar(1.15); }
        phone.userData.scr.material.emissiveIntensity = 0.9; phone.getWorldPosition(phoneL.position); phoneL.position.z += 0.12; phoneL.intensity = phone.visible ? 0.25 : 0; }
      // лобзик ведёт пропил
      { jig.visible = !tease && ts > CUT0 - 0.2 && ts < CUT1 + 0.1; if (jig.visible) { const sp = sawPt(ts); jig.position.set(sp.x, LY + 0.12, sp.z); const dir = sp.side; jig.rotation.set(0, [-Math.PI / 2, 0, Math.PI / 2, Math.PI][dir], 0); jig.userData.blade.position.y = -0.17 + Math.sin(ts * 60) * 0.015; } }
      // опилки
      { const on = !tease && ts > CUT0 && ts < CUT1; sawdust.visible = on; if (on) { const sp = sawPt(ts); for (let i = 0; i < 40; i++) { const u = ((ts * 2.2 + hash(i)) % 1); const v = V3((hash(i * 3) - 0.5) * 1.2, 0.6 + hash(i * 5) * 0.9, (hash(i * 7) - 0.5) * 1.0); m4.compose(tmp.set(sp.x + v.x * u, LY + 0.02 + v.y * u - 3 * u * u, Math.min(-0.03, sp.z + v.z * u)), qq.setFromEuler(new THREE.Euler(i, ts * 4 + i, 0)), tmp2.setScalar(1)); sawdust.setMatrixAt(i, m4); } sawdust.instanceMatrix.needsUpdate = true; } }
      // конфетти в финале
      { const on = !tease && ts > 40.6; confetti.visible = on; if (on) { for (let i = 0; i < 140; i++) { const u = ((ts - 40.6) * 0.3 + hash(i * 2.3)) % 1; const x = -5 + hash(i) * 10, z = -0.3 - hash(i * 7) * 3; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.4, 6.5 - u * 9, z), qq.setFromEuler(new THREE.Euler(ts * 4 + i, ts * 3 + i, 0)), tmp2.setScalar(1)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- цвет ----
      grade.uniforms.time.value = t; grade.uniforms.sat.value = STYLE4.sat + 0.15; grade.uniforms.contrast.value = 1.15;
      const alarm = !tease ? smooth(seg(ts, 22.3, 22.5)) * (1 - smooth(seg(ts, 25.3, 25.6))) : 0;
      grade.uniforms.tint.value.set(1 + alarm * 0.08, 1 - alarm * 0.03, 1 - alarm * 0.06);
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - 0.07) / 0.07) * 0.2;
      // ---- камера ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (t > 0.04 && t < 0.5 ? wobble(t, 0.05, 9, 7) * 0.03 : 0) + (tease && t > 1.0 && t < 1.3 ? wobble(t, 1.0, 9, 8) * 0.02 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render();
      stairs.updateMatrixWorld(true);
      hud.draw(t, cam, { ts, tease, hero, mom, dad, sis, phone, saw: tease ? null : sawPt(ts), LXYZ: V3(LX, LY, LZ), PX: SU.PX, MAT });
    },
  };
}
