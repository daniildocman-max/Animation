// «Убежище от уроков» — стиль 4 (блочные персонажи), квартира в разрезе: спальня со столом и горой учебников, шкаф,
// за его задней стенкой — тайная комната, слева вентшахта дома. 9:16, 30 fps. Времена = озвучка (audio/closet_voice.mp3).
// Хук 0–6,8 с — тизер: мама обрушивает на стол башню учебников («БАХ!»), герой ныряет в шкаф, задняя стенка распахивается,
// внутри неоновое укрытие с игрой; затем VHS-перемотка и история по порядку.
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", "st=секунды" (состояние мира/персонажей на это время при текущей камере).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, makeBlockyTree, makeBlockyBush } from '../blocky.js';
import { ClosetHUD } from './closet_hud.js';
import { V3, sm, box, FL, CEIL, ZB, X, DOOR, WR, HOLE, GRILLE, DESK, makeFlat, makeYard, makeWardrobe, layoutClothes, makeSecretDoor, cutPoint, makeBedroom, makeBookStack, bookMesh, makeSecretRoom, makeJigsaw, makeScrewdriver, makePhone, makeGamepad, makeSensor } from './closet_models.js';

export const DURATION = 41.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- ключевые времена (озвучка) ----------
const T_NO = 6.8, T_RW = 7.2;                       // перемотка
const TEASE = (t) => t < T_RW;
const TZ_BACK = 0.35;                               // куда отматывается хук (после удара книг)
const teaseT = (t) => (t < T_NO ? t : Math.max(TZ_BACK, T_NO - (t - T_NO) * ((T_NO - TZ_BACK) / (T_RW - T_NO))));
const T_GO = 8.32, T_HANG = 9.32, T_CUT = 10.8, T_ROOM = 11.82, T_HIDE = 13.48, T_PUT = 14.9, T_HINGE = 16.22, T_STUFF = 16.96,
  T_DARK = 18.54, T_LED = 20.3, T_VENT = 22.0, T_CHECK = 24.04, T_MANN = 25.8, T_SIT = 27.74, T_SENS = 29.16, T_COZY = 31.08,
  T_PLAY = 32.88, T_NOSE = 34.96, T_CONGR = 36.1, T_SUB = 38.46;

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

// ---------- камера: [t, pos, target, fov, ease] ----------
const CK_TEASE = [
  [0.0, [1.25, 1.3, -0.75], [1.25, 1.12, -3.1], 40],
  [0.2, [1.27, 1.32, -0.6], [1.25, 1.12, -3.1], 40],
  [1.65, [1.5, 1.45, 0.3], [1.3, 1.0, -3.0], 42],
  [2.15, [1.75, 1.45, 0.7], [0.4, 1.0, -2.0], 44, 'whip'],
  [2.75, [3.0, 1.5, -0.4], [-0.6, 1.0, -1.7], 42],
  [3.4, [3.3, 1.45, -0.85], [-0.9, 1.0, -1.7], 40],
  [3.95, [3.1, 1.42, -0.9], [-1.1, 1.0, -1.7], 40],
  [4.55, [-1.3, 1.45, 2.4], [-1.85, 0.85, -2.1], 46, 'whip'],
  [5.4, [-1.35, 1.35, 2.15], [-2.0, 0.8, -2.2], 44],
  [6.8, [-1.4, 1.25, 1.75], [-2.05, 0.8, -2.25], 42],
];
const CK = [
  [T_RW, [1.6, 1.5, 2.4], [1.7, 1.0, -2.6], 46],
  [8.2, [1.7, 1.5, 2.6], [1.9, 1.0, -2.8], 46],
  [8.55, [1.6, 1.45, 2.3], [1.0, 1.0, -2.6], 46],
  [9.25, [3.0, 1.5, -0.4], [-0.6, 1.0, -1.7], 42],
  [9.55, [3.3, 1.45, -0.85], [-0.9, 1.05, -1.7], 40],
  [10.6, [3.2, 1.45, -0.9], [-0.9, 1.05, -1.7], 40],
  [10.95, [-2.3, 1.3, 1.3], [-0.95, 1.05, -1.6], 46, 'whip'],
  [11.25, [-2.5, 1.3, -0.15], [-0.9, 1.05, -1.6], 46],
  [11.8, [-2.55, 1.3, -0.25], [-0.9, 1.0, -1.6], 46],
  [12.35, [-2.1, 1.3, 2.3], [-1.4, 0.8, -1.8], 46],
  [13.3, [-2.15, 1.3, 2.45], [-1.6, 0.85, -1.9], 46],
  [13.7, [3.3, 1.4, -0.85], [-0.9, 1.05, -1.6], 40, 'whip'],
  [14.75, [3.2, 1.4, -0.9], [-0.9, 1.05, -1.6], 40],
  [15.1, [-2.3, 1.4, 2.6], [-1.3, 0.95, -1.8], 44, 'whip'],
  [16.85, [-2.25, 1.4, 2.45], [-1.3, 0.95, -1.8], 44],
  [17.2, [3.3, 1.45, -0.85], [-0.9, 1.05, -1.65], 40, 'whip'],
  [17.95, [3.25, 1.45, -0.8], [-0.9, 1.05, -1.65], 40],
  [18.4, [1.9, 1.4, 0.6], [-0.4, 1.1, -1.6], 46],
  [18.75, [-1.9, 1.35, 2.35], [-1.9, 0.95, -1.9], 46, 'whip'],
  [20.25, [-1.95, 1.3, 2.2], [-1.9, 0.95, -1.9], 46],
  [21.7, [-1.95, 1.5, 2.9], [-2.0, 1.25, -1.9], 48],
  [22.25, [-2.3, 2.0, 3.3], [-2.8, 1.95, -0.9], 48],
  [23.4, [-3.05, 2.35, 3.6], [-3.35, 2.5, -0.6], 50],
  [23.95, [-3.1, 2.45, 3.7], [-3.4, 2.7, -0.6], 50],
  [24.3, [1.7, 1.5, 2.6], [1.6, 1.0, -2.7], 46, 'whip'],
  [25.7, [1.65, 1.45, 2.4], [1.5, 1.0, -2.7], 46],
  [26.1, [1.4, 1.6, 3.2], [0.4, 1.2, -2.0], 48],
  [26.9, [1.7, 1.6, 3.1], [1.2, 1.15, -2.3], 48],
  [27.5, [1.9, 1.55, 3.0], [1.7, 1.1, -3.0], 48],
  [28.0, [1.45, 1.5, 1.2], [1.45, 0.95, -3.2], 46],
  [29.1, [1.4, 1.45, 0.8], [1.45, 0.95, -3.2], 46],
  [29.5, [1.55, 1.5, 0.9], [2.7, 1.45, -3.9], 46, 'whip'],
  [30.85, [1.5, 1.5, 0.7], [2.7, 1.5, -3.9], 46],
  [31.25, [-1.85, 1.55, 2.9], [-2.0, 0.95, -2.0], 48, 'whip'],
  [32.8, [-1.9, 1.5, 2.75], [-2.0, 0.95, -2.0], 48],
  [33.3, [-1.25, 1.25, 1.2], [-2.25, 0.8, -2.2], 42],
  [34.85, [-1.3, 1.2, 1.05], [-2.3, 0.8, -2.25], 42],
  [35.25, [-0.35, 1.6, 8.6], [-0.35, 1.3, -2.0], 48],
  [36.2, [-0.35, 1.6, 8.3], [-0.35, 1.3, -2.0], 48],
  [38.0, [0.3, 1.6, 12.5], [0.1, 1.3, -1.5], 48],
  [38.6, [0.3, 1.6, 12.6], [0.1, 1.3, -1.5], 48],
  [39.6, [-1.6, 1.45, 2.7], [-1.75, 1.25, -2.6], 46],
  [41.0, [-1.6, 1.45, 2.45], [-1.75, 1.28, -2.6], 45],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function keysAt(K, t) {
  if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return lerpK(a, b, k, t); } }
  return K[K.length - 1];
}
const camAt = (t) => (t < T_RW ? keysAt(CK_TEASE, teaseT(t)) : keysAt(CK, t));

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 60, 260);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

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
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-9, 18, 15); sun.target.position.set(0, 0, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -8, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const pinkL = new THREE.PointLight(0xff4ad8, 0, 4.5, 1.4); pinkL.position.set(-2.6, 2.3, -2.6); scene.add(pinkL);
  const cyanL = new THREE.PointLight(0x4ae8ff, 0, 4.5, 1.4); cyanL.position.set(-1.4, 2.2, -1.0); scene.add(cyanL);
  const roomL = new THREE.PointLight(0xf0e0ff, 0, 6, 1.2); roomL.position.set(-2.0, 2.2, -1.6); scene.add(roomL);
  const monL = new THREE.PointLight(0x9ad8ff, 0, 3, 1.5); monL.position.set(-2.4, 1.1, -1.5); scene.add(monL);
  const flashL = new THREE.PointLight(0xfff2d0, 0, 3.5, 1.4); scene.add(flashL);
  const holeL = new THREE.PointLight(0xffe8c0, 0, 3, 1.5); holeL.position.set(-1.2, 1.1, -1.6); scene.add(holeL);
  const bedL = new THREE.PointLight(0xffe6c0, 1.4, 7, 1.2); bedL.position.set(1.9, 2.3, -2.0); scene.add(bedL);
  const sawL = new THREE.PointLight(0xffc070, 0, 2.5, 1.5); scene.add(sawL);
  const floorPhone = box(scene, 0.08, 0.015, 0.15, new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.3 }), -1.25, FL + 0.008, -0.75);
  // «тень» на тайную комнату (в темноте): невидимый экран, который только отбрасывает тень от солнца
  const shade = new THREE.Mesh(new THREE.BoxGeometry(6.2, 9, 0.05), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); shade.position.set(-4.05, 4.4, 0.6); shade.castShadow = true; scene.add(shade);

  // ---------- мир ----------
  const G = new THREE.Group(); scene.add(G);
  const flat = makeFlat(); G.add(flat); const bedDoor = flat.children.find((c) => c.isGroup && c.position.x === DOOR.x && c.position.z === ZB + 0.02);
  makeYard(G, makeBlockyTree, makeBlockyBush);
  { const r = rng(9); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 55 + r() * 25, -220 - r() * 80); scene.add(c); } }
  const bedroom = makeBedroom(); G.add(bedroom);
  const wr = makeWardrobe(); G.add(wr); const WU = wr.userData;
  const sd = makeSecretDoor(); scene.add(sd); const SU = sd.userData;
  const room = makeSecretRoom(); scene.add(room); const RU = room.userData;
  const stack = makeBookStack(12); stack.position.set(DESK.x + 0.5, DESK.top + FL, DESK.z + 0.02); scene.add(stack); const SK = stack.userData;
  const sensor = makeSensor(); scene.add(sensor); const SENS_POS = V3(DOOR.x - 0.28, 2.02, ZB + 0.04);
  // лучи датчика (красный веер)
  const beams = new THREE.Group(); for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 1), new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false })); b.geometry.translate(0, 0, 0.5); b.userData.a = (i - 3) * 0.17; beams.add(b); } beams.position.copy(SENS_POS); scene.add(beams);
  // опилки / искры при резе, пыль при падении, конфетти
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), new THREE.MeshStandardMaterial({ color: 0xf0d8a8, roughness: 1 }), 40); chips.frustumCulled = false; scene.add(chips);
  const dust = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 1 }), 24); dust.frustumCulled = false; scene.add(dust);
  const air = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xc8f0ff, toneMapped: false }), 30); air.frustumCulled = false; scene.add(air);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 160); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 160; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);
  const glint = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: 0xfff6c0, toneMapped: false }), 24); glint.frustumCulled = false; scene.add(glint);
  const bladeOut = box(scene, 0.12, 0.012, 0.03, new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 0.7, roughness: 0.25 }), 0, -50, 0);

  // ---------- персонажи ----------
  const sq = { eyeStyle: 'square', top: 'tee', neck: 0.015 };
  const heroO = { ...sq, top: 'hoodie', coat: '#3a7ae8', cuff: '#3a7ae8', pants: '#3a3f4a', shoes: '#e8e8e8', sole: '#8a8a8a', hair: '#6a3a1a', hairStyle: 'slab', browColor: '#4a2a12', eyeColor: '#2f8a3c', skin: '#f2c49b' };
  const hero = new BlockyChar(heroO);
  const mann = new BlockyChar(heroO);       // манекен — точная копия героя
  const mom = new BlockyChar({ ...sq, top: 'shirt', coat: '#c85a9a', cuff: '#c85a9a', skirt: '#3a3a6a', pants: '#e8b896', shoes: '#5a2a3a', hair: '#5a3418', hairStyle: 'long', browColor: '#4a2a14', eyeColor: '#6a4a2a', skin: '#f2c49b' });
  hero.group.scale.setScalar(0.74); mann.group.scale.setScalar(0.74); mom.group.scale.setScalar(0.8);
  for (const p of [hero, mann, mom]) { scene.add(p.group); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const jig = holdIn(makeJigsaw(), hero, 0, -Math.PI / 2);
  const drv = holdIn(makeScrewdriver(), hero, 0, -Math.PI / 2);
  const phone = holdIn(makePhone(), hero, 1, 0); phone.rotation.set(-0.3, 0, 0);
  const pad = makeGamepad(); scene.add(pad);
  const sensHeld = holdIn(makeSensor(), hero, 0, 0); sensHeld.position.set(0, -0.12, 0.05);
  const book = new THREE.Group(); { const b = bookMesh(0, 0.36, 0.03, 0.26); b.rotation.x = Math.PI / 2; book.add(b); } scene.add(book);

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new ClosetHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [RU.duct, ...RU.rings, RU.bagG] });
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- позы ----------
  const SIT = { legR: [1.5, 0.08], legL: [1.5, 0.08], kneeR: 1.5, kneeL: 1.5, hipY: -0.2, spine: [0.05, 0, 0] };
  const SITBAG = { legR: [1.05, 0.18], legL: [1.05, 0.18], kneeR: 1.05, kneeL: 1.05, hipY: -0.5, spine: [-0.15, 0, 0], head: [0.05, 0, 0] };
  const PLAY = (ts) => { const w = Math.sin(ts * 11) * 0.05; return { ...SITBAG, armR: [0.42 + w, -0.3, 0.2], elbowR: 1.35, armL: [0.42 - w, -0.3, 0.2], elbowL: 1.35 }; };
  const READ = { ...SIT, armR: [0.75, -0.15, 0.1], elbowR: 0.9, armL: [0.75, -0.15, 0.1], elbowL: 0.9, head: [0.35, 0, 0] };
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const walkTo = (A, B, t0, t1, ts, speed = 9, amp = 0.45, run = 0) => { const u = smooth(seg(ts, t0, t1)); const pos = A.clone().lerp(B, u); const dir = B.clone().sub(A); const ry = Math.atan2(dir.x, dir.z); return { pos, ry, moving: ts > t0 && ts < t1, pose: walkPose(ts * speed, amp, run) }; };
  const path = (pts, t0, t1, ts) => { // ходьба по ломаной: равномерно по длине
    const L = []; let tot = 0; for (let i = 0; i < pts.length - 1; i++) { const d = pts[i].distanceTo(pts[i + 1]); L.push(d); tot += d; }
    let d = smooth(seg(ts, t0, t1)) * tot; for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const u = L[i] ? Math.min(1, d / L[i]) : 1; const dir = pts[i + 1].clone().sub(pts[i]); return { pos: pts[i].clone().lerp(pts[i + 1], u), ry: Math.atan2(dir.x, dir.z), moving: ts > t0 && ts < t1 }; } d -= L[i]; } };
  const CHAIR = V3(DESK.x, FL, DESK.z - 0.6), WFRONT = V3(0.5, FL, -1.6), WIN_ = V3(-0.32, FL, -1.6), SECIN = V3(-1.45, FL, -1.55), BAG0 = V3(-1.95, FL, -2.75), BAG_RY = -1.0, BAG = BAG0.clone().add(V3(Math.sin(BAG_RY), 0, Math.cos(BAG_RY)).multiplyScalar(0.3)).setY(FL + 0.22); // сидит НА мешке, а не в нём
  const MOM_DESK = V3(2.1, FL, -3.0), MOM_DOOR = V3((DOOR.x + DOOR.x1) / 2, FL, ZB - 0.7), MOM_IN = V3((DOOR.x + DOOR.x1) / 2, FL, ZB + 0.5);
  const sitOnChair = (ch) => place(ch, CHAIR.x, FL, CHAIR.z + 0.05, 0);
  // вынос манекена: [t, x, z, ry] — манекен идёт перед героем на CARRY_D, путь не задевает шкаф, стол и стену
  const CARRY = [[25.95, -0.42, -1.98, Math.PI / 2], [26.45, 0.45, -1.98, Math.PI / 2], [26.75, 0.95, -2.02, 2.0], [27.2, 2.05, -2.15, Math.PI], [27.6, 2.05, -3.0, Math.PI], [27.8, 2.05, -3.45, -Math.PI / 2], [28.0, 1.95, -3.45, -Math.PI / 2]];
  const CARRY_END = 28.0, CARRY_D = 0.3, HERO_END = V3(1.95, FL, -3.45);
  const carryAt = (ts) => { const K = CARRY; if (ts <= K[0][0]) return { x: K[0][1], z: K[0][2], ry: K[0][3], moving: false }; for (let i = 0; i < K.length - 1; i++) if (ts <= K[i + 1][0]) { const u = (ts - K[i][0]) / (K[i + 1][0] - K[i][0]); let a = K[i][3], b = K[i + 1][3]; if (b - a > Math.PI) b -= 2 * Math.PI; if (a - b > Math.PI) b += 2 * Math.PI; const e = smooth(u); return { x: lerp(K[i][1], K[i + 1][1], u), z: lerp(K[i][2], K[i + 1][2], u), ry: lerp(a, b, e), moving: true }; } const L = K[K.length - 1]; return { x: L[1], z: L[2], ry: L[3], moving: false }; };

  // ---------- герой ----------
  function heroUpdate(t, ts, tz) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true;
    for (const o of [jig, drv, phone, sensHeld]) o.visible = false; let padHeld = false, flash = 0;
    if (TEASE(t)) {
      if (tz < 1.95) { sitOnChair(hero); p = { ...SIT, armR: [0.7, 0.1, 0], elbowR: 1.0, armL: [0.7, 0.1, 0], elbowL: 1.0 }; f = { eyes: 'half', mouth: 'flat' };
        if (tz > 0.1) { const k = smooth(seg(tz, 0.1, 0.2)); p = mixPose(p, { ...SIT, spine: [-0.25, 0, 0], armR: [1.6, 0.4, 0], elbowR: 1.2, armL: [1.6, 0.4, 0], elbowL: 1.2, head: [-0.2, 0, 0] }, k); f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
        if (tz > 0.7) { p = { ...SIT, armR: [0.5, 0.3, 0], elbowR: 1.6, armL: [0.5, 0.3, 0], elbowL: 1.6, head: [-0.15, 0, 0.1] }; f = { eyes: 'open', mouth: 'frown', brow: 'worried' }; }
        if (tz > 1.55) { const k = smooth(seg(tz, 1.55, 1.8)); p.head = [0, -0.7 * k, 0]; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; } }
      else if (tz < 2.75) { const k = seg(tz, 1.95, 2.15); const w = path([CHAIR, V3(0.15, FL, -3.3), V3(0.5, FL, -2.3), WFRONT], 2.0, 2.75, tz); place(hero, w.pos.x, FL + (k < 1 ? Math.sin(k * Math.PI) * 0.15 : 0), w.pos.z, w.ry); p = { ...walkPose(tz * 16, 0.75, 1) }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      else if (tz < 3.1) { place(hero, WFRONT.x, FL, WFRONT.z, -Math.PI / 2); const k = smooth(seg(tz, 2.75, 2.9)); p = { armR: [1.2 * k + 0.2, 0.6 * k, 0], elbowR: 0.3, armL: [1.2 * k + 0.2, 0.6 * k, 0], elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (tz < 3.5) { const w = walkTo(WFRONT, WIN_, 3.1, 3.4, tz, 12, 0.5); place(hero, w.pos.x, FL, w.pos.z, -Math.PI / 2); p = { ...w.pose, armR: [1.3, 0.9, 0], elbowR: 0.2, armL: [1.3, 0.9, 0], elbowL: 0.2 }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (tz < 4.0) { place(hero, WIN_.x, FL, WIN_.z, -Math.PI / 2); const k = smooth(seg(tz, 3.45, 3.65)); p = { armR: [1.5 * k, 0.1, 0], elbowR: 0.2, armL: [0.3, 0.2, 0], spine: [0.15 * k, 0, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      else if (tz < 4.75) { const w = walkTo(WIN_, SECIN, 4.0, 4.5, tz, 14, 0.7, 1); place(hero, w.pos.x, FL + Math.max(0, Math.sin(seg(tz, 4.0, 4.5) * Math.PI)) * 0.08, w.pos.z, w.moving ? w.ry : -2.3); p = w.pose; f = { eyes: 'happy', mouth: 'grin' };
        if (tz > 4.5) { place(hero, SECIN.x, FL, SECIN.z, -2.3); p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], spine: [0.2, 0, 0], kneeR: 0.4, kneeL: 0.4, hipY: -0.1 }; } }
      else if (tz < 5.2) { const u = seg(tz, 4.75, 5.15); const pos = SECIN.clone().lerp(BAG, smooth(u)); place(hero, pos.x, pos.y + Math.sin(u * Math.PI) * 0.45, pos.z, lerp(-2.3, BAG_RY, smooth(u))); p = mixPose({ armR: [2.6, 0.4, 0], armL: [2.6, 0.4, 0], legR: [0.6, 0.1], legL: [0.6, 0.1], kneeR: 0.9, kneeL: 0.9 }, SITBAG, smooth(seg(u, 0.5, 1))); f = { eyes: 'happy', mouth: 'grin' }; }
      else { place(hero, BAG.x, BAG.y, BAG.z, BAG_RY); p = PLAY(tz); padHeld = true; f = tz > 5.85 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'half', mouth: 'smile', brow: 'up' }; }
    } else if (ts < T_GO) { // за столом, мама уходит
      sitOnChair(hero); const k = smooth(seg(ts, 7.3, 7.9)); p = { ...SIT, armR: [0.5, 0.3, 0], elbowR: 1.6, armL: [0.5, 0.3, 0], elbowL: 1.6, head: [0, 0.6 * k, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'worried' };
      if (ts > 7.9) { p.head = [0, lerp(0.6, -0.6, smooth(seg(ts, 7.9, 8.2))), 0]; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < 9.3) { // крадётся к шкафу, открывает
      const k = seg(ts, T_GO, 8.5); if (k < 1) { sitOnChair(hero); p = mixPose(SIT, {}, smooth(k)); hero.group.position.z = lerp(CHAIR.z + 0.05, CHAIR.z + 0.2, smooth(k)); }
      else { const w = path([V3(CHAIR.x, FL, CHAIR.z + 0.2), V3(0.12, FL, -3.25), V3(0.5, FL, -2.3), WFRONT], 8.5, 9.0, ts); place(hero, w.pos.x, FL, w.pos.z, w.moving ? w.ry : -Math.PI / 2); p = { ...walkPose(ts * 11, 0.5), spine: [0.35, 0, 0], kneeR: 0.5, kneeL: 0.5, hipY: -0.08, armR: [0.6, 0.2, 0], elbowR: 1.4, armL: [0.6, 0.2, 0], elbowL: 1.4 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (ts > 9.0) { const k2 = smooth(seg(ts, 9.0, 9.15)); p = { armR: [1.2 * k2 + 0.2, 0.6 * k2, 0], elbowR: 0.3, armL: [1.2 * k2 + 0.2, 0.6 * k2, 0], elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'grin' }; } }
    } else if (ts < 10.75) { // в шкаф, раздвигает вешалки
      const w = walkTo(WFRONT, WIN_, 9.3, 9.6, ts, 10, 0.45); place(hero, w.pos.x, FL, w.pos.z, -Math.PI / 2); p = w.moving ? w.pose : {};
      if (ts > 9.55) { const k = smooth(seg(ts, 9.55, 10.15)); p = { armR: [1.45, lerp(0.1, 1.3, k), 0], elbowR: 0.25, armL: [1.45, lerp(0.1, 1.3, k), 0], elbowL: 0.25, spine: [0.1, 0, 0] }; } f = { eyes: 'open', mouth: 'grin', brow: 'up' };
    } else if (ts < 11.85) { // пилит стенку лобзиком
      place(hero, WIN_.x + 0.05, FL, WIN_.z, -Math.PI / 2); jig.visible = true; const cp = cutPoint(seg(ts, 10.85, 11.75)); const h = (cp.y - 0.6) * 0.9; const j = Math.sin(ts * 60) * 0.03;
      p = { armR: [1.35 + h + j, 0.05, 0], elbowR: 0.25, armL: [1.25 + h, -0.05, 0], elbowL: 0.35, spine: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < 12.35) { // выталкивает кусок
      place(hero, WIN_.x + 0.05, FL, WIN_.z, -Math.PI / 2); const k = smooth(seg(ts, 11.85, 12.0)); p = { legR: [0, 0], legL: [1.2 * k, 0.05], kneeL: 0.3, armR: [1.4, 0.2, 0], elbowR: 0.3, armL: [1.4, 0.2, 0], elbowL: 0.3, spine: [-0.1, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
    } else if (ts < 13.45) { // лезет в тёмную комнату с фонариком
      const w = walkTo(V3(-0.5, FL, -1.6), V3(-1.55, FL, -1.5), 12.4, 13.0, ts, 9, 0.4); place(hero, w.pos.x, FL, w.pos.z, w.moving ? w.ry : -2.0); p = { ...(w.moving ? w.pose : {}), armL: [1.4, -0.1, 0], elbowL: 0.4 }; phone.visible = true; flash = 1; f = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (ts > 13.0) { place(hero, -1.55, FL, -1.5, lerp(-2.0, -0.9, smooth(seg(ts, 13.0, 13.4)))); p = { armL: [1.5, -0.1, 0], elbowL: 0.3, head: [-0.15, 0.3 * Math.sin(ts * 3), 0] }; }
    } else if (ts < T_PUT) { // выглядывает из дыры: вход видно
      place(hero, -1.15, FL, -1.6, Math.PI / 2); p = { spine: [0.25, 0, 0], head: [0.1, -0.2, 0], armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' };
    } else if (ts < T_STUFF) { // поднимает кусок, ставит петли, проверяет
      if (ts < 15.55) { place(hero, -1.75, FL, -0.78, Math.PI); const k = smooth(seg(ts, 14.95, 15.5)); p = { spine: [0.5 * (1 - k), 0, 0], kneeR: 0.5 * (1 - k), kneeL: 0.5 * (1 - k), hipY: -0.12 * (1 - k), armR: [1.1 + 0.5 * k, 0.2, 0], elbowR: 0.6, armL: [1.1 + 0.5 * k, 0.2, 0], elbowL: 0.6 }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 16.4) { place(hero, -1.5, FL, -2.55, 0.85); drv.visible = true; const w = Math.sin(ts * 14); p = { armR: [1.35, 0.05, 0.35 * w], elbowR: 0.5, armL: [1.1, -0.1, 0], elbowL: 0.6, head: [0.15, 0.25, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else { place(hero, -1.45, FL, -2.75, 0.5); p = { armR: [1.3, 0.1, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], head: [0, 0.5, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_DARK) { hide(hero); return { padHeld, flash };
    } else if (ts < T_LED + 0.15) { // темно, душно
      place(hero, -2.0, FL, -1.7, 0.15); phone.visible = true; flash = 1; p = { armL: [1.35, -0.2, 0], elbowL: 0.4, armR: [0.3, 0.3, 0], head: [-0.1, 0.4 * Math.sin(ts * 2.5), 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' };
      if (ts > 19.5) { const c = Math.max(0, Math.sin(ts * 8)) ** 3; p = { armL: [1.2, -0.2, 0], elbowL: 0.5, armR: [1.4, 0.5, 0], elbowR: 2.0, spine: [0.25 * c, 0, 0], head: [0.2 * c, 0, 0] }; f = { eyes: 'squeeze', mouth: c > 0.3 ? 'open' : 'wavy', brow: 'worried' }; }
    } else if (ts < T_VENT) { // клеит подсветку
      const k = smooth(seg(ts, 20.4, 21.55)); place(hero, lerp(-2.75, -1.35, k), FL, -3.35, Math.PI); const w = Math.sin(ts * 9) * 0.12; p = { ...walkPose(ts * 7, 0.2), armR: [2.85 + w, 0.15, 0], elbowR: 0.2, armL: [2.75 - w, 0.25, 0], elbowL: 0.3, head: [-0.3, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 21.6) { place(hero, -1.35, FL, -3.35, lerp(Math.PI, 0.2, smooth(seg(ts, 21.6, 21.85)))); const j = Math.abs(Math.sin((ts - 21.6) * 7)) * 0.1; hero.group.position.y = FL + j; p = { armR: [2.7, 0.5, 0], armL: [2.7, 0.5, 0], elbowR: 0.3, elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_CHECK) { // вентиляция
      place(hero, -2.35, FL, -0.85, -0.3); const k = seg(ts, 22.2, 23.0); p = { armR: [2.95, -0.1, 0], elbowR: 0.05, armL: [0.5, 0.35, 0], elbowL: 0.6, head: [-0.5, -0.4, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 23.1) { const br = Math.sin(ts * 4) * 0.1; p = { armR: [0.4, 0.5, 0], armL: [0.4, 0.5, 0], spine: [-0.12 - br, 0, 0], head: [-0.35, 0, 0] }; f = { eyes: 'happy', mouth: 'o' }; }
    } else if (ts < T_MANN) { hide(hero); return { padHeld, flash };
    } else if (ts < 28.3) { // выносит манекен перед собой (в обхват), обходит стол справа, усаживает
      const c = carryAt(ts); place(hero, c.x, FL, c.z, c.ry); p = { ...(c.moving ? walkPose(ts * 10, 0.35) : {}), armR: [1.25, -0.28, 0], elbowR: 0.75, armL: [1.25, -0.28, 0], elbowL: 0.75, spine: [-0.06, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
      if (ts > CARRY_END) { const k = smooth(seg(ts, CARRY_END, CARRY_END + 0.3)); p = mixPose(p, { armR: [1.45, 0.05, 0], elbowR: 0.2, armL: [1.45, 0.05, 0], elbowL: 0.2, spine: [0.15, 0, 0] }, k); f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_SENS) { // даёт манекену учебник, показывает «класс»
      { const k = smooth(seg(ts, 28.3, 28.6)); place(hero, lerp(HERO_END.x, 2.0, k), FL, lerp(HERO_END.z, -3.3, k), lerp(-Math.PI / 2, -0.9, k)); } p = { ...(ts < 28.6 ? walkPose(ts * 9, 0.3) : {}), armR: [1.3, 0.1, 0], elbowR: 0.3, armL: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 28.7) { place(hero, 2.0, FL, -3.3, -0.45); p = { armR: [1.5, 0.35, -0.2], elbowR: 2.3, armL: [0.2, 0.2, 0], head: [0, -0.2, 0.1] }; }
    } else if (ts < T_COZY) { // ставит датчик у двери
      const w = walkTo(V3(2.2, FL, -3.2), V3(2.42, FL, -3.55), T_SENS, 29.5, ts, 9); place(hero, w.pos.x, FL, w.pos.z, w.moving ? w.ry : Math.PI); const k = smooth(seg(ts, 29.5, 29.9));
      p = { armR: [2.9 * k, -0.25 * k, 0], elbowR: 0.2, armL: [0.3, 0.2, 0], head: [-0.3 * k, 0, 0] }; sensHeld.visible = ts < 29.9; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 30.1) { place(hero, 2.42, FL, -3.55, lerp(Math.PI, 0.3, smooth(seg(ts, 30.1, 30.4)))); p = { armR: [1.5, 0.35, -0.2], elbowR: 2.3, armL: [0.2, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_PLAY) { // уют
      place(hero, -1.6, FL, -1.35, 0.1); p = { armR: [0.6, 0.9, 0], elbowR: 0.4, armL: [0.6, 0.9, 0], elbowL: 0.4 }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 31.8) { const j = Math.abs(Math.sin((ts - 31.8) * 6)) * 0.06; hero.group.position.y = FL + j; }
    } else if (ts < T_PLAY + 0.4) { const u = seg(ts, T_PLAY, T_PLAY + 0.35); const pos = V3(-1.6, FL, -1.35).lerp(BAG, smooth(u)); place(hero, pos.x, pos.y + Math.sin(u * Math.PI) * 0.25, pos.z, lerp(0.1, BAG_RY, smooth(u))); p = mixPose({}, SITBAG, smooth(u)); f = { eyes: 'happy', mouth: 'grin' };
    } else { // играет; под носом у мамы
      place(hero, BAG.x, BAG.y, BAG.z, BAG_RY); p = PLAY(ts); padHeld = true; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
      if (ts > 33.6) f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 35.2 && ts < 36.6) { p = { ...SITBAG, armR: [1.4, 0.1, 0.4], elbowR: 2.4, armL: [0.42, -0.3, 0.2], elbowL: 1.35, head: [0, 0.3, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; padHeld = false; }
      if (ts > 38.5) { const k = smooth(seg(ts, 38.5, 39.0)); place(hero, lerp(BAG.x, -1.5, k), lerp(BAG.y, FL, k) + Math.sin(k * Math.PI) * 0.15, lerp(BAG.z, -1.65, k), lerp(BAG_RY, 0.0, k)); p = mixPose(SITBAG, { armR: [1.5, 0.3, 0], elbowR: 1.6, armL: [0.2, 0.2, 0], head: [0, 0, 0.1] }, k); padHeld = false; f = { eyes: 'happy', mouth: 'grin' };
        if (ts > 39.1) { p = { armR: [2.6, 0.6, 0], elbowR: 0.4 + 0.4 * Math.sin(ts * 10), armL: [1.5, -0.9, 0], elbowL: 0.1, head: [0, -0.25, 0] }; } }
    }
    if (t >= T_RW && ts > 12.2 && ts < 14.95) { const g = hero.group.position; if (g.x < -0.85 && g.x > -2.7 && g.z > -2.15 && g.z < -1.05) g.y += 0.2; } // стоит на упавшем куске стены
    hero.pose(p); hero.setFace(f); return { padHeld, flash };
  }
  // ---------- манекен ----------
  function mannUpdate(t, ts) {
    mann.group.visible = true; let p = {}; mann.setFace({ eyes: 'open', mouth: 'smile', brow: null });
    if (TEASE(t) || ts < T_MANN + 0.1) { hide(mann); book.visible = false; return; }
    book.visible = false;
    const STIFF = { armR: [0, 0.06, 0], armL: [0, 0.06, 0] };
    const ahead = (ts) => { const c = carryAt(Math.min(ts, CARRY_END)); return { pos: V3(c.x + Math.sin(c.ry) * CARRY_D, FL + 0.1, c.z + Math.cos(c.ry) * CARRY_D), ry: c.ry }; };
    if (ts < CARRY_END) { // в обхвате у героя, спиной к нему
      const a = ahead(ts); place(mann, a.pos.x, a.pos.y, a.pos.z, a.ry); p = STIFF;
    } else if (ts < CARRY_END + 0.35) { // пересаживает на стул
      const u = smooth(seg(ts, CARRY_END, CARRY_END + 0.33)); const a = ahead(ts); const B = V3(CHAIR.x, FL, CHAIR.z + 0.05);
      const pos = a.pos.clone().lerp(B, u); pos.y += Math.sin(u * Math.PI) * 0.28; place(mann, pos.x, pos.y, pos.z, lerp(a.ry, 0, u)); p = mixPose(STIFF, READ, u);
    } else { sitOnChair(mann); p = READ; book.visible = true; mann.group.updateMatrixWorld(true); mann.hands[0].getWorldPosition(tmp); mann.hands[1].getWorldPosition(tmp2); book.position.copy(tmp).add(tmp2).multiplyScalar(0.5); book.position.y -= 0.02; book.position.z += 0.08; book.rotation.set(-1.25, 0, 0);
      if (ts > 36.15 && ts < 36.8) p = { ...READ, head: [0.3 + Math.sin((ts - 36.15) * 18) * 0.06, 0, 0] }; }
    mann.pose(p);
  }
  // ---------- мама ----------
  function momUpdate(t, ts, tz) {
    mom.group.visible = true; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null };
    const talk = (x) => (Math.sin(x * 19) > -0.1 ? 'open' : 'flat');
    if (TEASE(t)) {
      if (tz < 1.65) { place(mom, MOM_DESK.x, FL, MOM_DESK.z, -1.1); p = { armR: [1.2, 0.1, 0], elbowR: 0.4, armL: [1.2, 0.1, 0], elbowL: 0.4, spine: [0.25, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' };
        if (tz > 0.3) { const w = Math.sin(tz * 14) * 0.15; p = { armR: [1.5, 0.3, 0.2 + w], elbowR: 0.2, armL: [0.6, 0.6, 0], elbowL: 1.8, spine: [0.05, 0, 0] }; f = { eyes: 'half', mouth: talk(tz), brow: 'angry' }; } }
      else if (tz < 3.2) { const w = path([MOM_DESK, MOM_IN, MOM_DOOR], 1.65, 3.2, tz); place(mom, w.pos.x, FL, w.pos.z, w.ry); p = walkPose(tz * 9, 0.45); f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
      else { hide(mom); return; }
    } else if (ts < 8.3) { const w = path([V3(2.6, FL, -3.3), MOM_IN, MOM_DOOR], T_RW, 8.25, ts); place(mom, w.pos.x, FL, w.pos.z, w.ry); p = walkPose(ts * 9, 0.45); f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    } else if (ts > 24.05 && ts < 25.75) { // проверка (серый «а если»)
      const w = walkTo(MOM_DOOR, V3(1.95, FL, -3.1), 24.05, 24.5, ts, 9); place(mom, w.pos.x, FL, w.pos.z, w.moving ? w.ry : -1.2); p = w.moving ? w.pose : {};
      if (ts > 24.5) { p = { armR: [0.6, 0.6, 0], elbowR: 1.6, armL: [0.6, 0.6, 0], elbowL: 1.6, head: [0.1, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'angry' }; }
      if (ts > 25.1) { p = { armR: [1.3, 0.2, 0], elbowR: 0.2, armL: [0.6, 0.6, 0], elbowL: 1.6 }; f = { eyes: 'half', mouth: 'scream', brow: 'angry' }; }
    } else if (ts > 34.9 && ts < 37.9) { // заходит, видит «сына» за уроками, гладит по голове, уходит
      if (ts < 35.55) { const w = walkTo(MOM_DOOR, MOM_DESK, 34.9, 35.5, ts, 9); place(mom, w.pos.x, FL, w.pos.z, w.moving ? w.ry : -1.1); p = w.moving ? w.pose : {}; f = { eyes: 'open', mouth: 'smile' }; }
      else if (ts < 37.0) { place(mom, MOM_DESK.x, FL, MOM_DESK.z, -1.1); p = { armR: [0.3, 0.1, 0], armL: [0.3, 0.1, 0], head: [0.1, -0.2, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
        if (ts > 36.1 && ts < 36.85) { const k = smooth(seg(ts, 36.1, 36.3)) * (1 - smooth(seg(ts, 36.65, 36.85))); place(mom, lerp(MOM_DESK.x, 1.58, k), FL, lerp(MOM_DESK.z, -3.42, k), lerp(-1.1, -1.5, k)); const w = Math.sin((ts - 36.1) * 18) * 0.12; p = { armR: [1.9 + w, 0.2, 0], elbowR: 0.5, armL: [0.3, 0.1, 0], spine: [0.15, 0, 0], head: [0.2, 0, 0] }; } }
      else { const w = walkTo(MOM_DESK, MOM_DOOR, 37.0, 37.85, ts, 9); place(mom, w.pos.x, FL, w.pos.z, w.ry); p = w.pose; f = { eyes: 'happy', mouth: 'smile' }; }
    } else { hide(mom); return; }
    mom.pose(p); mom.setFace(f);
  }

  // ---------- состояние мира ----------
  const PODS = []; const pop = (obj, t0, dur = 0.4) => { PODS.push({ obj, t0, dur, s: obj.scale.clone() }); return obj; };
  RU.cozy.forEach((o, i) => pop(o, 31.15 + i * 0.17)); pop(RU.fan, 22.05, 0.35);
  const ledT0 = RU.leds.map((_, i) => 20.45 + i * 0.19);
  const fanBase = RU.fan.position.clone();

  return {
    render(t) {
      const tease = TEASE(t), tz = teaseT(t), ts = DBT || t;
      skyMat.uniforms.top.value.setHex(STYLE4.skyTop); skyMat.uniforms.hor.value.setHex(STYLE4.skyHor); scene.fog.color.copy(skyMat.uniforms.hor.value);
      // ---- попы ----
      for (const P of PODS) { const k = tease ? 1 : easeOutBack(seg(ts, P.t0, P.t0 + P.dur), 2.0); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      // ---- подсветка ----
      RU.leds.forEach((L, i) => { const k = tease ? 1 : smooth(seg(ts, ledT0[i], ledT0[i] + 0.3)); L.grp.visible = k > 0.002; L.grp.scale.set(Math.max(0.001, k), 1, 1); });
      const ledOn = tease ? 1 : smooth(seg(ts, 20.5, 21.7));
      const darkRoom = tease ? 0 : (ts > 11.9 && ts < 13.45) || (ts > 14.95 && ts < 16.95) ? 1 : ts > 18.6 && ts < 21.7 ? 1 - ledOn : 0;
      shade.visible = darkRoom > 0.05; hemi.intensity = lerp(1.15, 0.5, darkRoom); fill.intensity = lerp(0.55, 0.18, darkRoom);
      pinkL.intensity = 4.0 * ledOn; cyanL.intensity = 3.2 * ledOn; roomL.intensity = 2.6 * ledOn;
      // ---- вентиляция ----
      { const k = tease ? 1 : seg(ts, 22.25, 23.0); RU.duct.visible = k > 0.01; RU.duct.geometry.setDrawRange(0, Math.floor(k * 80) * 14 * 6); RU.rings.forEach((r, i) => (r.visible = k >= i / 10 - 0.001 && k > 0.01));
        RU.blades.rotation.y = (tease || ts > 22.4) ? t * 25 : 0; }
      // ---- монитор ----
      const monOn = tease ? tz > 4.8 : ts > T_PLAY + 0.2; RU.gt.userData.draw(t, monOn); RU.scr.emissiveIntensity = monOn ? 1.0 : 0; monL.intensity = monOn ? 1.4 + 0.3 * Math.sin(t * 9) : 0;
      // ---- тревожная лампа ----
      { const on = !tease && ((ts > 30.5 && ts < 30.95) || (ts > 34.95 && ts < 35.6)); RU.bulbM.emissiveIntensity = on && Math.sin(t * 22) > 0 ? 3.0 : 0; RU.bulbM.color.setHex(on ? 0xff4a4a : 0x7a1a1a); }
      // ---- датчик и лучи ----
      { const on = !tease && ts > 29.9; sensor.visible = on; sensor.position.copy(SENS_POS); sensor.rotation.set(0.4, 0, 0); const b = !tease && ((ts > 30.2 && ts < 30.95) || (ts > 34.95 && ts < 35.6)); beams.visible = b;
        if (b) beams.children.forEach((m, i) => { m.rotation.set(0.55 + Math.sin(t * 3 + i) * 0.05, m.userData.a + Math.sin(t * 2) * 0.12, 0); m.scale.z = 1.3; }); sensor.userData.led.material.emissiveIntensity = b && Math.sin(t * 20) > 0 ? 4 : 1; }
      // ---- шкаф: двери, вешалки, боковина ----
      { let a = 0; if (tease) a = tz < 2.75 ? 0 : easeOutBack(seg(tz, 2.75, 2.95), 1.6) * 1.75; else if (ts > 9.0 && ts < 18.4) a = ts < 17.95 ? easeOutBack(seg(ts, 9.0, 9.25), 1.6) * 1.75 : 1.75 * (1 - smooth(seg(ts, 17.95, 18.3))); else if (ts > 25.8 && ts < 27.2) a = ts < 26.8 ? easeOutBack(seg(ts, 25.8, 26.0), 1.6) * 1.75 : 1.75 * (1 - smooth(seg(ts, 26.8, 27.1)));
        const onlyFar = !tease && ts > 25.5 && ts < 27.5; WU.doors.forEach((d) => (d.piv.rotation.y = d.s < 0 ? a : onlyFar ? 0 : -a)); }
      { let k = 0; if (tease) k = smooth(seg(tz, 3.0, 3.35)) * (1 - smooth(seg(tz, 4.8, 5.2))); else if (ts > 9.55 && ts < 17.9) k = smooth(seg(ts, 9.6, 10.15)) * (1 - smooth(seg(ts, 17.25, 17.85))); else if (ts > 25.8 && ts < 27.0) k = smooth(seg(ts, 25.85, 26.1)) * (1 - smooth(seg(ts, 26.5, 26.85)));
        layoutClothes(WU.clothes, k, t); }
      WU.side.visible = true; { const inView = tease ? tz > 2.6 && tz < 4.3 : (ts > 9.1 && ts < 10.9) || (ts > 13.5 && ts < 14.95) || (ts > 17.0 && ts < 17.9); WU.doors[1].piv.visible = !inView; }
      // ---- потайная дверь ----
      { let open = 0, fall = 0, hingeK = 1; const cutK = tease ? 1 : seg(ts, 10.85, 11.75);
        if (tease) { open = tz < 3.4 ? 0 : tz < 4.5 ? easeOutBack(seg(tz, 3.4, 3.8), 1.4) * 1.45 : 1.45 * (1 - smooth(seg(tz, 4.55, 4.8))); }
        else { hingeK = easeOutBack(seg(ts, 15.62, 15.85), 2.2);
          if (ts > 11.85 && ts < 15.5) fall = ts < 12.3 ? easeIn(seg(ts, 11.85, 12.25)) : ts < 14.95 ? 1 : 1 - smooth(seg(ts, 14.95, 15.5));
          if (ts > 16.45 && ts < 16.96) open = Math.sin(seg(ts, 16.45, 16.95) * Math.PI) * 0.9;
          if (ts > 25.8 && ts < 26.6) open = Math.sin(seg(ts, 25.8, 26.55) * Math.PI) * 1.1; }
        SU.piv.rotation.y = -open; SU.hinges.visible = hingeK > 0.01; SU.hinges.scale.setScalar(Math.max(0.001, hingeK));
        const a = fall * (Math.PI / 2); const Pp = V3(X.sec1, HOLE.y0, 0); sd.rotation.set(0, 0, a); const rp = Pp.clone().applyAxisAngle(V3(0, 0, 1), a); sd.position.copy(Pp).sub(rp); sd.position.y -= (HOLE.y0 - FL) * fall;
        // линия реза (на стороне комнаты)
        SU.cutLine[0].seg.material.color.setHex(!tease && ts < 14.9 ? 0xffe2a0 : 0x2a2420);
        SU.cutLine.forEach((c, i) => { const k = clamp(cutK * 4 - i); const show = (tease || ts > 10.85) && fall < 0.001 && open < 0.001 && k > 0; c.seg.visible = show; if (!show) return;
          const A = cutPoint(i / 4), B = cutPoint((i + k) / 4); c.seg.position.copy(A).add(B).multiplyScalar(0.5); c.seg.position.x = X.sec1 - 0.006; c.seg.scale.set(0.01, Math.max(0.012, Math.abs(B.y - A.y) + 0.012), Math.max(0.012, Math.abs(B.z - A.z) + 0.012)); });
        // лезвие лобзика торчит из стены в точке реза
        SU.handle.visible = tease || ts > 15.62; const cutting = !tease && ts > 10.85 && ts < 11.75; bladeOut.visible = cutting; sawL.intensity = cutting ? 2.5 + Math.sin(ts * 50) : 0; if (cutting) sawL.position.copy(cutPoint(cutK)).add(V3(-0.25, 0, 0)); if (cutting) { const cp = cutPoint(cutK); bladeOut.position.set(X.sec1 - 0.05, cp.y + Math.sin(ts * 60) * 0.025, cp.z); }
        holeL.intensity = (!tease && ts > 11.85 && ts < 15.0) ? 2.4 : 0; }
      // ---- книги ----
      { SK.books.forEach((q, i) => { let y = q.y0, ry = q.b.rotation.y, x = q.b.position.x;
          if (tease && tz < 0.13) { const u = tz / 0.13; y = q.y0 + (1 - u * u) * 1.1; }
          else if (tease && tz < 1.0) { y = q.y0 + Math.abs(wobble(tz, 0.13, 3, 6)) * 0.04 * (i / 12); }
          q.b.position.y = y; });
        const wob = tease ? wobble(tz, 0.13, 2.2, 3) * 0.06 : wobble(ts, 27.9, 2, 4) * 0.02; stack.rotation.set(0, 0, wob); }
      // ---- персонажи ----
      const hs = heroUpdate(t, ts, tz) || {}; momUpdate(t, ts, tz); mannUpdate(t, ts);
      hero.group.updateMatrixWorld(true);
      pad.visible = !!hs.padHeld; if (hs.padHeld) { hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); pad.position.copy(tmp).add(tmp2).multiplyScalar(0.5); pad.position.y -= 0.02;
        pad.quaternion.setFromEuler(new THREE.Euler(0, hero.group.rotation.y + Math.PI, 0)).multiply(qq.setFromEuler(new THREE.Euler(0.55, 0, 0))); pad.scale.setScalar(1.4); }
      const phoneFloor = !tease && ts > 14.9 && ts < 18.5; floorPhone.visible = phoneFloor; flashL.intensity = hs.flash ? 5 : phoneFloor ? 4 : 0; if (hs.flash) { phone.getWorldPosition(tmp); flashL.position.copy(tmp).add(V3(0, 0.15, 0.3)); } else if (phoneFloor) flashL.position.set(-1.25, 0.35, -0.75);
      // ---- двери спальни ----
      { let a = 0; if (tease) a = tz > 2.2 && tz < 3.5 ? smooth(seg(tz, 2.2, 2.5)) * 1.3 * (1 - smooth(seg(tz, 3.25, 3.5))) : 0; else if (ts < 8.4) a = 1.3 * (1 - smooth(seg(ts, 8.05, 8.4))); else if (ts > 23.9 && ts < 25.8) a = smooth(seg(ts, 23.9, 24.1)) * 1.3; else if (ts > 34.7 && ts < 38.1) a = smooth(seg(ts, 34.7, 34.95)) * 1.3 * (1 - smooth(seg(ts, 37.8, 38.1)));
        if (bedDoor) bedDoor.rotation.y = -a; }
      // ---- опилки, пыль, воздух ----
      { const on = !tease && ts > 10.85 && ts < 11.8; chips.visible = on; if (on) { const o = cutPoint(seg(ts, 10.85, 11.75)); for (let i = 0; i < 40; i++) { const u = ((ts * 2.2 + hash(i)) % 1) * 0.45; const v = V3(-0.6 - hash(i * 3) * 1.0, 0.4 + hash(i * 5) * 1.0, (hash(i * 7) - 0.5) * 1.2);
          m4.compose(tmp.set(o.x + v.x * u, o.y + v.y * u - 4.9 * u * u, o.z + v.z * u), qq.setFromEuler(new THREE.Euler(i + ts * 5, i, 0)), tmp2.setScalar(1)); chips.setMatrixAt(i, m4); } chips.instanceMatrix.needsUpdate = true; } }
      { const on = !tease && ts > 12.15 && ts < 13.2; dust.visible = on; if (on) { const u0 = seg(ts, 12.15, 13.2); for (let i = 0; i < 24; i++) { const a = hash(i) * 6.28; const r = 0.3 + u0 * (0.6 + hash(i * 3) * 0.8); const s = Math.max(0.001, (1 - u0) * (0.6 + hash(i * 5))); m4.compose(tmp.set(-1.75 + Math.cos(a) * r, FL + 0.08 + u0 * hash(i * 7) * 0.5, -1.6 + Math.sin(a) * r * 0.6), qq.setFromEuler(new THREE.Euler(i, i * 2 + ts, 0)), tmp2.setScalar(s)); dust.setMatrixAt(i, m4); } dust.instanceMatrix.needsUpdate = true; } }
      { const on = tease || ts > 22.9; air.visible = on && (tease ? true : true); if (on) { for (let i = 0; i < 30; i++) { const u = (t * 0.6 + i / 30) % 1; let p; const L1 = 0.45; if (u < L1) { const k = u / L1; p = V3(lerp(-1.75, X.shaft1 + 0.15 - 0.45, k), GRILLE.y, GRILLE.z + 0.0); } else { const k = (u - L1) / (1 - L1); p = V3(-3.7 + Math.sin(k * 12 + i) * 0.08, GRILLE.y + k * 3.4, GRILLE.z + Math.cos(k * 9 + i) * 0.1); }
          const s = u < L1 ? 0.001 : Math.sin(Math.PI * (u - L1) / (1 - L1)) * 0.9 + 0.001; m4.compose(p, qq.setFromEuler(new THREE.Euler(t * 3 + i, i, 0)), tmp2.setScalar(s)); air.setMatrixAt(i, m4); } air.instanceMatrix.needsUpdate = true; } }
      // ---- блёстки при появлении уюта и подсветки ----
      { const on = !tease && ((ts > 31.1 && ts < 32.9) || (ts > 21.5 && ts < 22.2)); glint.visible = on; if (on) { for (let i = 0; i < 24; i++) { const t0 = ts > 30 ? 31.1 + hash(i) * 1.5 : 21.5 + hash(i) * 0.4; const u = seg(ts, t0, t0 + 0.4); const s = Math.sin(u * Math.PI); m4.compose(tmp.set(-3.0 + hash(i * 3) * 2.0, 0.3 + hash(i * 5) * 2.2, -3.6 + hash(i * 7) * 3.2), qq.setFromEuler(new THREE.Euler(ts * 3, i, 0)), tmp2.setScalar(Math.max(0.001, s * 1.3))); glint.setMatrixAt(i, m4); } glint.instanceMatrix.needsUpdate = true; } }
      // ---- конфетти ----
      { const on = !tease && ts > T_CONGR; confetti.visible = on; if (on) { for (let i = 0; i < 160; i++) { const u = ((ts - T_CONGR) * 0.3 + hash(i * 2.3)) % 1; const x = -5 + hash(i) * 10, z = -0.3 - hash(i * 7) * 3.4; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.4, 6.5 - u * 9, z), qq.setFromEuler(new THREE.Euler(ts * 4 + i, ts * 3 + i, 0)), tmp2.setScalar(1)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- цвет ----
      grade.uniforms.time.value = t;
      const vhs = smooth(seg(t, T_NO, T_NO + 0.08)) * (1 - smooth(seg(t, T_RW - 0.08, T_RW)));
      const ifK = !tease ? smooth(seg(ts, 24.05, 24.25)) * (1 - smooth(seg(ts, 25.6, 25.8))) : 0;
      const stuffy = !tease ? smooth(seg(ts, 19.4, 19.7)) * (1 - smooth(seg(ts, 20.4, 20.8))) : 0;
      grade.uniforms.vhs.value = vhs; grade.uniforms.sat.value = STYLE4.sat + 0.2 - ifK * 1.0 - vhs * 0.3; grade.uniforms.contrast.value = 1.2;
      grade.uniforms.tint.value.set(1 + ifK * 0.06 + stuffy * 0.1, 1 + ifK * 0.02 - stuffy * 0.04, 1 - ifK * 0.06 - stuffy * 0.08);
      grade.uniforms.flash.value = tease ? Math.max(0, 1 - Math.abs(tz - 0.13) / 0.07) * 0.18 : 0;
      // ---- камера ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (tease && tz > 0.12 && tz < 0.6 ? wobble(tz, 0.13, 9, 7) * 0.04 : 0) + (!tease && ts > 12.2 && ts < 12.6 ? wobble(ts, 12.22, 10, 8) * 0.03 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004) vel.set(0, 0);
      if (t > T_NO && t < T_RW) vel.multiplyScalar(0.3);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render();
      sd.updateMatrixWorld(true); SU.hinges.getWorldPosition(tmp);
      const stackTop = stack.localToWorld(V3(0, SK.H, 0));
      mann.group.updateMatrixWorld(true);
      hud.draw(t, cam, { ts, hero, mom, mann, stackTop, doorMid: SU.pan.localToWorld(V3(-0.02, 1.4, 0.5)), cutPt: cutPoint(seg(ts, 10.85, 11.75)), HOLE, wallX: X.part1 + 0.03,
        hingePos: V3(X.sec1 - 0.03, 1.7, HOLE.z0), ledPos: V3(-2.2, CEIL - 0.06, ZB + 0.05), ductMid: V3(-2.5, GRILLE.y - 0.1, GRILLE.z), sensorPos: SENS_POS.clone(), mannHead: mann.head.localToWorld(V3(0, 0.55, 0)) });
    },
  };
}
