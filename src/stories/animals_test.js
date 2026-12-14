// «Тест: Утка и Лис» — стиль 4 (блочные персонажи), 20 с: 0–10 с утка на лугу, 10–20 с лис в комнате геймера.
// Персонажи — BlockyChar с головами зверей (src/stories/animals_models.js). Озвучки нет: реплики — субтитры, рот по словам.
// ?cam=x,y,z,tx,ty,tz,fov — отладочная камера.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, wobble, hash, rng } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, block } from '../blocky.js';
import * as TX from '../tex.js';
import { makeFence } from './bus_models.js';
import { AnimalsHUD, WORDS } from './animals_test_hud.js';
import { V3, pl, glow, mesh, animalFace, setBrows, dressDuck, dressFox, makeGamepad, signTex, makeDirtBlock, makeCloud, makeBlockyTree, makeBlockyBush,
  posterTex, cityTex, makeFigure, makeScreen, drawGame, drawChat } from './animals_models.js';

export const DURATION = 20;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const BX = 200;            // комната лиса стоит далеко от луга (две площадки одного мира)
const T_SW = 10.0;         // смена площадки (середина whip-перелёта)
const SC = 0.74;           // масштаб людей, как в стиле 1

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- камера: [t, pos, target, fov, ease] (луг — у x=0, комната — у x=BX) ----------
const CKA = [
  [0.0, [0.0, 1.2, 3.9], [0, 1.0, 0], 40],
  [0.7, [0.0, 1.15, 3.6], [0, 0.98, 0], 40],
  [2.8, [0.3, 1.32, 2.45], [0, 1.22, 0], 38],
  [3.1, [0.25, 1.22, 2.9], [0, 1.08, 0], 40],
  [5.25, [-1.1, 1.18, 2.75], [0, 1.05, 0], 40],
  [5.7, [0.15, 1.5, 1.75], [0, 1.47, 0], 34],
  [7.0, [0.1, 1.5, 1.65], [0, 1.47, 0], 34],
  [7.35, [0.6, 1.22, 3.0], [0, 1.15, 0], 40],
  [8.4, [0.3, 1.2, 3.3], [0, 1.08, 0], 40],
  [9.7, [0.05, 1.18, 3.1], [0, 1.08, 0], 40],
];
const CKB = [
  [10.3, [BX + 0.75, 1.32, 2.0], [BX + 0.05, 1.05, -0.8], 40],
  [12.25, [BX + 0.45, 1.3, 1.75], [BX, 1.08, -0.8], 40],
  [12.9, [BX + 0.2, 1.42, 1.55], [BX, 1.32, -0.8], 38],
  [15.0, [BX - 0.25, 1.42, 1.7], [BX, 1.3, -0.8], 38],
  [15.35, [BX + 0.35, 1.3, 2.6], [BX, 1.22, -0.8], 42],
  [16.9, [BX - 0.45, 1.28, 2.4], [BX, 1.15, -0.8], 42],
  [17.25, [BX + 0.05, 1.5, 0.95], [BX, 1.47, -0.8], 34],
  [18.6, [BX + 0.05, 1.5, 0.9], [BX, 1.47, -0.8], 34],
  [19.0, [BX + 0.45, 1.3, 1.85], [BX, 1.12, -0.8], 40],
  [20.0, [BX + 0.35, 1.3, 1.7], [BX, 1.12, -0.8], 40],
];
function keyAt(CK, t) {
  if (t <= CK[0][0]) return CK[0]; if (t >= CK[CK.length - 1][0]) return CK[CK.length - 1];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const k = smoother((t - a[0]) / (b[0] - a[0])); return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
}
// whip-перелёт: быстрый разгон вправо со своей площадки → смена площадки → торможение на другой
function camAt(t) {
  if (t < 9.7) return keyAt(CKA, t);
  if (t < T_SW) { const a = CKA[CKA.length - 1]; const k = easeIn(seg(t, 9.7, T_SW)) * 7; return [t, [a[1][0] + k, a[1][1], a[1][2]], [a[2][0] + k * 1.25, a[2][1], a[2][2]], a[3]]; }
  if (t < 10.3) { const b = CKB[0]; const k = (1 - easeOut(seg(t, T_SW, 10.3))) * 7; return [t, [b[1][0] - k, b[1][1], b[1][2]], [b[2][0] - k * 0.8, b[2][1], b[2][2]], b[3]]; }
  return keyAt(CKB, t);
}
// рот: открыт, пока звучит слово (кроме пустых)
const talking = (t) => { for (let i = 0; i < WORDS.length - 1; i++) if (t >= WORDS[i][0] && t < WORDS[i + 1][0]) return WORDS[i][1] ? Math.max(0, Math.sin((t - WORDS[i][0]) / Math.max(0.2, WORDS[i + 1][0] - WORDS[i][0]) * Math.PI * Math.max(1, Math.round((WORDS[i + 1][0] - WORDS[i][0]) / 0.22)))) : 0; return 0; };

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); const fogA = new THREE.Fog(0xc9ecff, 40, 160); scene.fog = fogA;
  const cam = new THREE.PerspectiveCamera(40, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ================= ЛУГ (утка) =================
  const A = new THREE.Group(); scene.add(A);
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(STYLE4.skyTop) }, hor: { value: new THREE.Color(STYLE4.skyHor) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.7)),1.0); }' });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); A.add(sky);
  const hemiA = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); A.add(hemiA);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-6, 14, 10); sun.target.position.set(0, 0, -2); A.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -10, near: 1, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; A.add(sun);
  { const tg = TX.grass(8); const gm = new THREE.MeshStandardMaterial({ map: tg.map, roughness: 0.9 }); const g = new THREE.PlaneGeometry(400, 400); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, gm); m.receiveShadow = true; A.add(m); }
  A.add(makeFence(-9, -2.4, 9, -2.4));
  const treeSpots = [[-3.6, -4.6, 4.6, 1], [3.9, -5.2, 5.0, 2], [-7.5, -6.5, 5.4, 3], [7.8, -7.0, 5.2, 4], [-1.2, -9.5, 4.4, 5], [2.0, -12, 5.0, 6], [-11, -11, 6, 7], [11, -12, 6, 8], [-5, -15, 5, 9], [6, -17, 5.5, 10]];
  for (const [x, z, h, s] of treeSpots) { const tr = makeBlockyTree(h, s, [0x4f9a3a, 0x5aa840, 0x468a34][s % 3]); tr.position.set(x, 0, z); tr.rotation.y = s; A.add(tr); }
  for (const [x, z, s] of [[-2.2, -3.0, 1], [2.6, -3.1, 0.9], [-6, -3.2, 1.1], [5.6, -3.3, 1]]) { const b = makeBlockyBush(x * 3, s); b.position.set(x, 0, z); A.add(b); }
  for (const [x, z, s, r] of [[-1.9, 0.9, 0.55, 0.3], [2.1, -1.1, 0.7, -0.2], [-2.6, -1.4, 0.6, 0.5], [1.7, 1.6, 0.45, 0.1]]) { const d = makeDirtBlock(s); d.position.set(x, 0, z); d.rotation.y = r; A.add(d); }
  { const post = mesh(block(0.12, 1.1, 0.12, 0.03), pl('#7a5232'), A, 3.0, 0.55, -2.0); const bd = new THREE.Mesh(block(1.0, 0.5, 0.06, 0.03), pl('#b07a46')); bd.position.set(3.0, 1.05, -1.95); bd.castShadow = true; A.add(bd);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.45), new THREE.MeshStandardMaterial({ map: signTex('ПОДПИШИСЬ'), roughness: 0.8 })); face.position.set(3.0, 1.05, -1.918); A.add(face); bd.rotation.y = face.rotation.y = -0.25; face.position.x += 0.0; }
  // травинки и цветы
  { const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
    const N = 26000; const gr = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(77); let n = 0; const greens = [0x6fae3e, 0x82bd4a, 0x5a9434, 0x93c85a, 0x7aae44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -12 + r() * 24, z = 4 - Math.pow(r(), 1.2) * 18; if (Math.hypot(x, z) < 0.75) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, 0.12 + r() * 0.16, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; A.add(gr);
  }
  const clouds = []; for (let i = 0; i < 8; i++) { const c = makeCloud(i + 3); const a = -1.3 + i * 0.38; c.position.set(Math.sin(a) * 110, 26 + hash(i) * 16, -Math.cos(a) * 110); c.lookAt(0, c.position.y, 0); A.add(c); clouds.push(c); }

  // ================= КОМНАТА (лис) =================
  const Bg = new THREE.Group(); scene.add(Bg);
  const RW = 7.2, RD = 6.2, RH = 3.2, RZ0 = -4.0; // комната: x ∈ BX±3.6, z ∈ [-4, 2.2]
  { const tp = TX.planks(4, ['#6a4a3a', '#5e4234', '#73503e', '#553a2e']); const fm = new THREE.MeshStandardMaterial({ map: tp.map || tp, roughness: 0.55, color: 0xb8a0c8 }); const g = new THREE.PlaneGeometry(RW, RD); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.6, p.getZ(i) / 1.6); if (fm.map) fm.map.wrapS = fm.map.wrapT = THREE.RepeatWrapping; const f = new THREE.Mesh(g, fm); f.position.set(BX, 0, RZ0 + RD / 2); f.receiveShadow = true; Bg.add(f); }
  const wallM = pl('#3e3470', { roughness: 0.85 });
  const wall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; Bg.add(m); return m; };
  // задняя стена с проёмом окна справа: окно x ∈ [BX+0.9, BX+2.7], y ∈ [0.95, 2.55]
  const WX0 = BX + 0.9, WX1 = BX + 2.7, WY0 = 0.95, WY1 = 2.55;
  wall(WX0 - (BX - RW / 2), RH, (BX - RW / 2 + WX0) / 2, RH / 2, RZ0, 0); wall(BX + RW / 2 - WX1, RH, (WX1 + BX + RW / 2) / 2, RH / 2, RZ0, 0);
  wall(WX1 - WX0, WY0, (WX0 + WX1) / 2, WY0 / 2, RZ0, 0); wall(WX1 - WX0, RH - WY1, (WX0 + WX1) / 2, (WY1 + RH) / 2, RZ0, 0);
  wall(RD, RH, BX - RW / 2, RH / 2, RZ0 + RD / 2, Math.PI / 2); wall(RD, RH, BX + RW / 2, RH / 2, RZ0 + RD / 2, -Math.PI / 2);
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), pl('#2c2550')); c.rotation.x = Math.PI / 2; c.position.set(BX, RH, RZ0 + RD / 2); Bg.add(c); }
  // плинтус
  mesh(block(RW, 0.1, 0.04, 0.015), pl('#2a2448'), Bg, BX, 0.05, RZ0 + 0.02);
  // окно: рама, переплёт, подоконник, город за окном
  { const fr = pl('#2a2240'); const th = 0.08; mesh(block(WX1 - WX0 + th * 2, th, 0.14, 0.02), fr, Bg, (WX0 + WX1) / 2, WY1 + th / 2, RZ0); mesh(block(WX1 - WX0 + th * 2, th, 0.14, 0.02), fr, Bg, (WX0 + WX1) / 2, WY0 - th / 2, RZ0);
    for (const x of [WX0 - th / 2, WX1 + th / 2]) mesh(block(th, WY1 - WY0, 0.14, 0.02), fr, Bg, x, (WY0 + WY1) / 2, RZ0);
    mesh(block(0.05, WY1 - WY0, 0.06, 0.015), fr, Bg, (WX0 + WX1) / 2, (WY0 + WY1) / 2, RZ0); mesh(block(WX1 - WX0, 0.05, 0.06, 0.015), fr, Bg, (WX0 + WX1) / 2, WY0 + (WY1 - WY0) * 0.62, RZ0);
    mesh(block(WX1 - WX0 + 0.3, 0.06, 0.28, 0.02), pl('#4a3f7a'), Bg, (WX0 + WX1) / 2, WY0 - 0.08, RZ0 + 0.1);
    const city = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.5), new THREE.MeshBasicMaterial({ map: cityTex(), toneMapped: false })); city.position.set((WX0 + WX1) / 2 + 0.6, 2.0, RZ0 - 4.5); Bg.add(city);
    const cactus = new THREE.Group(); mesh(block(0.2, 0.16, 0.2, 0.03), pl('#c2603a'), cactus, 0, 0.08, 0); mesh(block(0.1, 0.28, 0.1, 0.03), pl('#4f9a3a'), cactus, 0, 0.3, 0); mesh(block(0.07, 0.12, 0.07, 0.02), pl('#4f9a3a'), cactus, 0.08, 0.3, 0); cactus.position.set(WX1 - 0.25, WY0 - 0.05, RZ0 + 0.12); Bg.add(cactus); }
  // неоновые ленты под потолком
  const ledC = glow('#3ff0ff', 2.2), ledP = glow('#ff4fd8', 2.2), ledV = glow('#a86bff', 2.0);
  mesh(block(RW, 0.05, 0.05, 0.02), ledC, Bg, BX, RH - 0.12, RZ0 + 0.04).castShadow = false;
  mesh(block(0.05, 0.05, RD, 0.02), ledP, Bg, BX - RW / 2 + 0.04, RH - 0.12, RZ0 + RD / 2).castShadow = false;
  mesh(block(0.05, 0.05, RD, 0.02), ledV, Bg, BX + RW / 2 - 0.04, RH - 0.12, RZ0 + RD / 2).castShadow = false;
  // стол, мониторы, клавиатура, мышь, колонки, системник
  const DX = BX - 2.0, DZ = RZ0 + 0.45; const deskM = pl('#2a2a34', { roughness: 0.5 });
  mesh(block(2.1, 0.06, 0.8, 0.02), deskM, Bg, DX, 0.76, DZ); for (const sx of [-1, 1]) mesh(block(0.06, 0.74, 0.7, 0.02), deskM, Bg, DX + sx * 1.0, 0.37, DZ);
  const screens = [];
  for (const [ox, ry] of [[-0.48, 0.12], [0.5, -0.12]]) { const M = new THREE.Group(); M.position.set(DX + ox, 0.79, DZ - 0.12); M.rotation.y = ry; Bg.add(M);
    mesh(block(0.9, 0.54, 0.05, 0.02), pl('#151519'), M, 0, 0.52, 0); mesh(block(0.06, 0.24, 0.05, 0.015), pl('#151519'), M, 0, 0.13, -0.04); mesh(block(0.3, 0.02, 0.2, 0.01), pl('#151519'), M, 0, 0.01, -0.02);
    const S = makeScreen(0.84, 0.48); S.mesh.position.set(0, 0.52, 0.0265); M.add(S.mesh); screens.push(S); }
  { const kb = mesh(block(0.62, 0.03, 0.2, 0.01), pl('#1b1b22'), Bg, DX - 0.05, 0.805, DZ + 0.2); const kl = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.16), new THREE.MeshBasicMaterial({ toneMapped: false, map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const g = c.getContext('2d'); for (let y = 0; y < 4; y++) for (let x = 0; x < 14; x++) { g.fillStyle = `hsl(${(x * 22 + y * 30) % 360},90%,62%)`; g.fillRect(4 + x * 18, 4 + y * 17, 14, 13); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() })); kl.rotation.x = -Math.PI / 2; kl.position.set(DX - 0.05, 0.8215, DZ + 0.2); Bg.add(kl);
    mesh(block(0.07, 0.03, 0.11, 0.012), pl('#1b1b22'), Bg, DX + 0.45, 0.805, DZ + 0.22); mesh(block(0.02, 0.005, 0.04, 0.004), glow('#ff4fd8', 2), Bg, DX + 0.45, 0.822, DZ + 0.19); }
  for (const sx of [-1, 1]) { const sp = new THREE.Group(); sp.position.set(DX + sx * 0.98, 0.79, DZ - 0.05); Bg.add(sp); mesh(block(0.16, 0.3, 0.16, 0.025), pl('#1b1b22'), sp, 0, 0.15, 0);
    for (const [y, r] of [[0.2, 0.055], [0.08, 0.035]]) { mesh(block(r * 2, r * 2, 0.012, r * 0.6), glow('#ff4fd8', 1.8), sp, 0, y, 0.082); mesh(block(r * 1.3, r * 1.3, 0.014, r * 0.4), pl('#0e0e12'), sp, 0, y, 0.084); } }
  const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t }; })();
  { const pc = new THREE.Group(); pc.position.set(DX + 1.35, 0, DZ); Bg.add(pc); mesh(block(0.32, 0.72, 0.6, 0.03), pl('#18181e'), pc, 0, 0.38, 0);
    const pm = new THREE.MeshBasicMaterial({ map: ringTex.t, toneMapped: false }); for (const y of [0.56, 0.28]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), pm); f.position.set(0.162, y, 0.02); f.rotation.y = Math.PI / 2; pc.add(f); }
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.66), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.12, roughness: 0.05 })); fr.position.set(0.163, 0.38, 0.0); fr.rotation.y = Math.PI / 2; pc.add(fr); pc.rotation.y = -0.5; }
  // кресло
  { const ch = new THREE.Group(); ch.position.set(DX - 0.1, 0, DZ + 0.85); ch.rotation.y = 0.4; Bg.add(ch); const cm = pl('#5a2f9a'), cb = pl('#1c1c22');
    mesh(block(0.56, 0.12, 0.52, 0.04), cm, ch, 0, 0.5, 0); mesh(block(0.52, 0.72, 0.12, 0.05), cm, ch, 0, 0.92, 0.28); mesh(block(0.08, 0.4, 0.08, 0.02), cb, ch, 0, 0.25, 0); mesh(block(0.6, 0.05, 0.08, 0.02), cb, ch, 0, 0.04, 0); mesh(block(0.08, 0.05, 0.6, 0.02), cb, ch, 0, 0.04, 0);
    mesh(block(0.4, 0.08, 0.03, 0.02), glow('#3ff0ff', 1.2), ch, 0, 1.1, 0.345); }
  // полки с фигурками, постер
  { const PXs = BX - 0.2; for (const [y, kinds] of [[1.75, ['duck', 'robot', 'cube']], [2.25, ['fox', 'cube', 'robot']]]) { mesh(block(1.2, 0.04, 0.26, 0.012), pl('#4a3060'), Bg, PXs, y, RZ0 + 0.13);
      kinds.forEach((k, i) => { const f = makeFigure(k); f.position.set(PXs - 0.38 + i * 0.38, y + 0.02, RZ0 + 0.14); f.rotation.y = (i - 1) * 0.2; Bg.add(f); }); }
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.12), new THREE.MeshStandardMaterial({ map: posterTex(), roughness: 0.6 })); poster.position.set(BX - RW / 2 + 0.012, 1.95, RZ0 + 1.5); poster.rotation.y = Math.PI / 2; Bg.add(poster); }
  // книжный шкаф справа
  { const bk = new THREE.Group(); bk.position.set(BX + RW / 2 - 0.22, 0, RZ0 + 1.9); bk.rotation.y = -Math.PI / 2; Bg.add(bk); const wm = pl('#5a3a2a');
    mesh(block(1.0, 1.4, 0.04, 0.01), wm, bk, 0, 0.7, -0.17); for (const sx of [-1, 1]) mesh(block(0.04, 1.4, 0.36, 0.01), wm, bk, sx * 0.48, 0.7, 0); for (const y of [0.02, 0.47, 0.92, 1.38]) mesh(block(1.0, 0.04, 0.36, 0.01), wm, bk, 0, y, 0);
    const bc = ['#c8383a', '#3a7fe0', '#3fbf5a', '#f2c230', '#8a4ad8', '#e8692a']; const r = rng(3); for (const y of [0.04, 0.49, 0.94]) { let x = -0.44; while (x < 0.36) { const w = 0.05 + r() * 0.04, h = 0.26 + r() * 0.12; mesh(block(w, h, 0.24, 0.008), pl(bc[Math.floor(r() * 6)]), bk, x + w / 2, y + 0.02 + h / 2, 0.02); x += w + 0.008; if (r() < 0.12) x += 0.1; } } }
  // коврик
  { const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), new THREE.MeshStandardMaterial({ roughness: 0.95, map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 180; const g = c.getContext('2d'); g.fillStyle = '#2b2a52'; g.fillRect(0, 0, 256, 180); g.strokeStyle = '#3ff0ff'; g.lineWidth = 6; g.strokeRect(14, 14, 228, 152); g.strokeStyle = '#ff4fd8'; g.lineWidth = 4; g.strokeRect(28, 28, 200, 124); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() })); rug.rotation.x = -Math.PI / 2; rug.position.set(BX, 0.004, -0.7); rug.receiveShadow = true; Bg.add(rug); }
  // свет комнаты
  const hemiB = new THREE.HemisphereLight(0xb09ae8, 0x40284a, 1.0); Bg.add(hemiB);
  const pC = new THREE.PointLight(0x3ff0ff, 9, 9, 1.6); pC.position.set(BX - 1.5, 2.8, RZ0 + 0.8); Bg.add(pC);
  const pP = new THREE.PointLight(0xff4fd8, 14, 10, 1.5); pP.position.set(BX + 2.6, 2.6, -0.4); Bg.add(pP);
  const pMon = new THREE.PointLight(0x7aa8ff, 4, 4, 1.8); pMon.position.set(DX, 1.4, DZ + 0.6); Bg.add(pMon);
  const key = new THREE.SpotLight(0xf2e8ff, 32, 14, 0.6, 0.6, 1.4); key.position.set(BX + 1.6, 3.0, 1.9); key.target.position.set(BX, 1.0, -0.8); Bg.add(key.target); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; Bg.add(key);
  const rim = new THREE.PointLight(0x3ff0ff, 5, 4, 1.6); rim.position.set(BX - 0.9, 2.0, -2.0); Bg.add(rim);

  // ================= ПЕРСОНАЖИ =================
  const duck = new BlockyChar({ skin: '#f5c51f', coat: '#2f6e4c', pants: '#f08a2a', shoes: '#f2f2f2', sole: '#c8c8c8', shoeStripe: '#f08a2a', hairStyle: 'none', top: 'hoodie' });
  const D = dressDuck(duck); duck.group.scale.setScalar(SC); A.add(duck.group);
  const fox = new BlockyChar({ skin: '#e8692a', coat: '#2b2238', pants: '#3a2a55', cuff: '#6f3bbf', shoes: '#1b1b22', sole: '#3a3a44', shoeStripe: '#a86bff', hairStyle: 'none', top: 'hoodie' });
  const F = dressFox(fox); fox.group.scale.setScalar(SC); Bg.add(fox.group);
  const pad = makeGamepad(); fox.hands[1].add(pad); pad.position.set(-0.16, -0.06, 0.02); pad.rotation.set(Math.PI / 2 + 0.75, 0, 0); pad.scale.setScalar(1.15);
  for (const ch of [duck, fox]) ch.group.traverse((o) => { if (o.isMesh && !o.userData.decal) o.castShadow = true; });

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new AnimalsHUD(renderer, W, Hh);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [sky] });

  // ---------- позы ----------
  const PEACE_R = { armR: [0.35, 1.05, -0.35], elbowR: 2.25 };            // правая рука «V» у лица
  const PLAY = QS.get('play') ? JSON.parse(QS.get('play')) : { armR: [0.45, -0.52, 0.25], elbowR: 1.3, armL: [0.45, -0.3, -0.2], elbowL: 1.25 }; // обе руки на геймпаде
  const HOLD_L = { armL: [0.45, -0.3, -0.2], elbowL: 1.25 };                 // геймпад в левой у живота
  const beat = (t, t0) => (t - t0) / 0.6 * Math.PI;                         // 100 BPM

  function duckUpdate(t) {
    let p = {}, ry = 0, x = 0, y = 0, sq = 1, eyes = 'open', bU = 0, bT = 0, jaw = 0, peace = false, gl = 0;
    if (t < 0.55) { const u = seg(t, 0, 0.55); y = 2.6 * (1 - u * u); p = { armR: [2.6, 0.5, 0], armL: [2.6, 0.5, 0], elbowR: 0.2, elbowL: 0.2, legR: [0.5, 0.1], legL: [0.2, 0.1], kneeR: 0.8, kneeL: 0.4 }; bU = 0.04; jaw = 0.5; ry = (1 - u) * 0.6; }
    else if (t < 1.2) { const k = 1 - smooth(seg(t, 0.55, 1.1)); sq = 1 - 0.16 * wobble(t, 0.55, 2.2, 6) ; p = { hipY: -0.22 * k, kneeR: 0.55 * k, kneeL: 0.55 * k, legR: [0.28 * k, 0.12], legL: [0.28 * k, 0.12], armR: [0.4 * k, 0.6 * k + 0.05, 0], armL: [0.4 * k, 0.6 * k + 0.05, 0], spine: [0.15 * k, 0, 0] }; bU = 0.03 * k; }
    else if (t < 3.0) { const k = smooth(seg(t, 1.2, 1.45)) * (1 - smooth(seg(t, 2.75, 3.0))); p = mixPose({}, { ...PEACE_R, head: [0.05, -0.12, 0.16], spine: [0, -0.1, 0.04], armL: [0.1, 0.25, 0], hipY: -0.02 }, k); peace = k > 0.6; bU = 0.025 * k; bT = 0.1 * k; ry = -0.15 * k;
      if (t > 1.2 && t < 1.32) p.armR = mixPose({ armR: p.armR }, { armR: [0.6, 1.25, -0.35] }, Math.sin(seg(t, 1.2, 1.32) * Math.PI)).armR; }
    else if (t < 5.4) { const ph = beat(t, 3.0); const b = Math.abs(Math.sin(ph)); const k = smooth(seg(t, 3.0, 3.25)) * (1 - smooth(seg(t, 5.15, 5.4)));
      x = Math.sin(ph / 2) * 0.28 * k; ry = Math.sin(ph / 2) * 0.35 * k;
      p = mixPose({}, { hipY: -0.04 - 0.07 * b, kneeR: 0.2 + 0.22 * b, kneeL: 0.2 + 0.22 * b, legR: [0.12 + 0.12 * b, 0.12], legL: [0.12 + 0.12 * b, 0.12], armR: [0.7 + 0.55 * Math.sin(ph), 0.45, 0], elbowR: 1.3, armL: [0.7 - 0.55 * Math.sin(ph), 0.45, 0], elbowL: 1.3, spine: [0.08, 0.22 * Math.sin(ph / 2), 0.07 * Math.sin(ph)], head: [0.1 * b - 0.04, 0, -0.1 * Math.sin(ph)] }, k);
      bU = 0.02 * b; }
    else if (t < 7.05) { // «смотри мне в глаза»: очки на лоб, подмигивание
      const g = smooth(seg(t, 5.75, 5.95)) * (1 - smooth(seg(t, 6.75, 6.95))); gl = g; p = { head: [-0.08 * g + 0.04 * Math.sin(t * 3), 0.05, 0.06 * g], spine: [-0.03, 0, 0], armR: [0.15, 0.12, 0], armL: [0.15, 0.12, 0] };
      bU = 0.03 * g; bT = -0.08 * g; if (t > 6.15 && t < 6.6) eyes = 'wink'; }
    else if (t < 8.35) { // большое «КРЯ!»
      const back = smooth(seg(t, 7.0, 7.22)), out = smooth(seg(t, 7.22, 7.32)) * (1 - smooth(seg(t, 7.95, 8.3)));
      p = { spine: [-0.25 * back * (1 - out) + 0.28 * out, 0, 0], head: [-0.2 * back * (1 - out) + 0.1 * out, 0, 0], armR: [-0.55 * out, 0.3 + 0.3 * out * (0.6 + 0.4 * Math.sin(t * 34)), 0], armL: [-0.55 * out, 0.3 + 0.3 * out * (0.6 + 0.4 * Math.sin(t * 34 + 1)), 0], elbowR: 0.5 * out, elbowL: 0.5 * out, hipY: -0.06 * out, kneeR: 0.2 * out, kneeL: 0.2 * out };
      jaw = Math.max(0.15 * back, 0.75 * out); bU = 0.05 * out; bT = -0.15 * out; }
    else { const k = smooth(seg(t, 8.35, 8.6)); const w = Math.sin((t - 8.35) * 13); p = mixPose({}, { armL: [0.2, 2.55, 0], elbowL: 0.55 + 0.45 * w, armR: [0.1, 0.15, 0], head: [0, 0.08, -0.08], spine: [0, 0.06, -0.04] }, k); ry = 0.08 * k; bU = 0.02; eyes = t > 8.5 && t < 9.3 ? 'happy' : 'open'; }
    if (jaw === 0) jaw = talking(t) * 0.42;
    duck.pose(p); duck.group.position.set(x, y, 0); duck.group.rotation.set(0, ry, 0); duck.group.scale.set(SC * (2 - sq) ** 0.5, SC * sq, SC * (2 - sq) ** 0.5);
    D.jaw.rotation.x = jaw; D.peace.visible = peace; setBrows(D.brows, bU, bT); animalFace(duck, eyes);
    D.shades.position.set(0, lerp(0.385, 0.535, gl), lerp(0.25, 0.297, gl)); D.shades.rotation.x = -0.18 * gl;
  }
  function foxUpdate(t) {
    let p = {}, ry = 0, y = 0, eyes = 'open', bU = 0, bT = 0, peace = false, gl = 0, wag = 2.5, wagA = 0.35, mouthOpen = talking(t) > 0.3;
    if (t < 12.25) { const m = Math.sin(t * 22) * 0.05, ph = beat(t, 10); p = mixPose({ ...PLAY }, { armR: [PLAY.armR[0] + m, PLAY.armR[1], PLAY.armR[2]], armL: [PLAY.armL[0] - m, PLAY.armL[1], PLAY.armL[2]], head: [0.2, 0.04 * Math.sin(ph), 0.05 * Math.sin(ph / 2)], spine: [0.08 + 0.03 * Math.abs(Math.sin(ph)), 0.08 * Math.sin(ph / 2), 0], hipY: -0.02 * Math.abs(Math.sin(ph)), kneeR: 0.06, kneeL: 0.06 }, 1); bT = 0.15; }
    else if (t < 12.95) { const k = smooth(seg(t, 12.25, 12.5)); p = mixPose({ ...PLAY, head: [0.2, 0, 0], spine: [0.08, 0, 0] }, { ...PLAY, head: [-0.06, 0.05, 0.08], spine: [-0.04, 0, 0] }, k); bU = 0.04 * k; bT = -0.1 * k; wag = 4; }
    else if (t < 15.05) { const k = smooth(seg(t, 12.95, 13.2)); p = mixPose({ ...PLAY, head: [-0.06, 0.05, 0.08] }, { ...HOLD_L, ...PEACE_R, head: [0.04, -0.12, 0.15], spine: [0, -0.12, 0.04], hipY: -0.02 }, k); peace = k > 0.6; bU = 0.02; bT = 0.08; wag = 7; wagA = 0.5; ry = -0.12 * k; }
    else if (t < 17.0) { // победа: прыжок, геймпад вверх, танец
      const u = seg(t, 15.05, 15.75); y = Math.sin(u * Math.PI) * 0.42 * (u < 1 ? 1 : 0); const k = smooth(seg(t, 15.05, 15.2)); const ph = beat(t, 15.75); const d = t > 15.75 ? 1 : 0; const b = Math.abs(Math.sin(ph));
      p = mixPose({ ...HOLD_L }, { armL: [0.25, 2.35 + 0.15 * Math.sin(ph) * d, 0], elbowL: 0.3, armR: [0.25, 2.35 - 0.35 * b * d, 0], elbowR: 0.3 + 0.6 * b * d, legR: [0.45 * (1 - d) * Math.sin(u * Math.PI), 0.1], legL: [0.45 * (1 - d) * Math.sin(u * Math.PI), 0.1], kneeR: 0.9 * (1 - d) * Math.sin(u * Math.PI) + 0.2 * b * d, kneeL: 0.9 * (1 - d) * Math.sin(u * Math.PI) + 0.2 * b * d, hipY: -0.06 * b * d, spine: [-0.08, 0.15 * Math.sin(ph / 2) * d, 0.06 * Math.sin(ph) * d], head: [-0.1, 0, -0.1 * Math.sin(ph) * d] }, k);
      eyes = 'happy'; bU = 0.04; wag = 9; wagA = 0.55; ry = 0.5 * Math.sin(ph / 2) * d; mouthOpen = true; }
    else if (t < 18.65) { const g = smooth(seg(t, 17.25, 17.45)) * (1 - smooth(seg(t, 18.25, 18.45))); gl = g; const k = smooth(seg(t, 17.0, 17.3));
      p = mixPose({ armL: [0.25, 2.35, 0], elbowL: 0.3, armR: [0.25, 2.2, 0], elbowR: 0.6 }, { ...HOLD_L, armR: [0.15, 0.12, 0], head: [-0.08 * g + 0.04 * Math.sin(t * 3), 0.05, 0.06 * g] }, k);
      bU = 0.03 * g; bT = -0.08 * g; if (t > 17.6 && t < 18.05) eyes = 'wink'; wag = 4; }
    else { const k = smooth(seg(t, 18.65, 18.95)); p = mixPose({ ...HOLD_L, armR: [0.15, 0.12, 0] }, { ...HOLD_L, ...PEACE_R, head: [0.04, -0.12, 0.15], spine: [0, -0.12, 0.04] }, k); peace = k > 0.6; bU = 0.025; bT = 0.08; ry = -0.12 * k; wag = 6; }
    fox.pose(p); fox.group.position.set(BX, y, -0.8); fox.group.rotation.set(0, ry, 0);
    F.peace.visible = peace; setBrows(F.brows, bU, bT); animalFace(fox, eyes); F.setMouth(mouthOpen);
    F.shades.position.set(0, lerp(0.385, 0.535, gl), lerp(0.25, 0.297, gl)); F.shades.rotation.x = -0.18 * gl;
    F.tail.rotation.set(-0.55, Math.sin(t * wag) * wagA, 0); F.j2.rotation.set(0.5, Math.sin(t * wag - 0.8) * wagA * 0.6, 0); F.j3.rotation.set(0.45, Math.sin(t * wag - 1.6) * wagA * 0.5, 0);
  }

  const tmp = new THREE.Vector3();
  return {
    render(t) {
      const inB = t >= T_SW; A.visible = !inB; Bg.visible = inB; scene.fog = inB ? null : fogA;
      duckUpdate(Math.min(t, 9.99)); foxUpdate(Math.max(t, 10));
      for (const c of clouds) c.position.x += 0;
      // мониторы и вентиляторы ПК
      if (inB) { const win = smooth(seg(t, 15.05, 15.4)) * (1 - smooth(seg(t, 16.9, 17.2))); drawGame(screens[0], t, win); drawChat(screens[1], t);
        const g = ringTex.c.getContext('2d'); g.clearRect(0, 0, 128, 128); g.fillStyle = '#0c0c12'; g.fillRect(0, 0, 128, 128); g.lineWidth = 9; for (let i = 0; i < 24; i++) { g.strokeStyle = `hsl(${(i * 15 + t * 160) % 360},95%,60%)`; g.beginPath(); g.arc(64, 64, 46, i / 24 * 6.283, (i + 1.1) / 24 * 6.283); g.stroke(); }
        g.fillStyle = '#22222c'; g.beginPath(); g.arc(64, 64, 34, 0, 7); g.fill(); g.strokeStyle = '#444455'; g.lineWidth = 6; for (let i = 0; i < 5; i++) { const a = i * 1.2566 + t * 9; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 32, 64 + Math.sin(a) * 32); g.stroke(); } ringTex.t.needsUpdate = true;
        pMon.intensity = 4 + win * 5; }
      // ---- grade ----
      grade.uniforms.time.value = t; grade.uniforms.sat.value = STYLE4.sat;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - 0.56) / 0.1) * 0.25 + Math.max(0, 1 - Math.abs(t - 15.1) / 0.12) * 0.2;
      // ---- камера ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      const shake = wobble(t, 0.55, 9, 7) * 0.05 + wobble(t, 7.25, 11, 7) * 0.025 + wobble(t, 15.75, 9, 8) * 0.02;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; } else cam.position.y += shake;
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      if (Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]) > 20) vel.set(0.08, 0);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render();
      hud.draw(t, cam, { duck, fox, pad });
    },
  };
}
