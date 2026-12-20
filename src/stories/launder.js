// «Отмыв денег» — стиль 4 (блочные персонажи), 9:16, 30 fps. Улица-полоса вдоль x: парк (сумка с неба) → банк →
// спорткар и полиция → ряд бизнесов в разрезе (автомойка, прачечная, кофейня, офис) → аукцион → крипто-обменник →
// прачечная (стирка денег, налоги) → финал у спорткара. Времена = времена озвучки (audio/launder_voice.mp3).
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", "st=секунды" (состояние мира/персонажей на это время при текущей камере).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, makeBlockyTree, makeBlockyBush } from '../blocky.js';
import * as TX from '../tex.js';
import { LaunderHUD } from './launder_hud.js';
import { makeLamp, makeBench, makeBlock } from './tornado_models.js';
import { V3, sm, metal, box, cyl, plane, shadowAll, signM, textTex, dynTex, BILL, billTex, makeStack, makePile, makeBills, makeDuffel, makeBank, SC, makeSportsCar, makePoliceCar, makeHatchback,
  SHOP, makeShopShell, makeShutter, makeWasher, makeRegister, makeCalendar, makeEspresso, makeCup, makeDesk, makeChair, makeCard, makePhone, makePodium, makeGavel, makePaddle, makeEasel, paintingTex, makeVase,
  makeContract, makeKiosk, makeBillboard, makeTaxBox, makeSunglasses, makeMustache, makeFedora, makeBubbles, makeCoins } from './launder_models.js';

export const DURATION = 39.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- раскладка ----------
const PARK = V3(-34.5, 0, 0.25), BAGP = V3(-33.45, 0, 0.4);
const BANK_X = -24;
const CAR_P = V3(-17.8, 0, 2.2), POL_P = V3(-21.95, 0, 2.2);
const WASH = [-6.6, -2.2], LAUN = [-2.2, 2.2], COF = [2.2, 6.6], OFF = [6.6, 10.6], AUC = [12.4, 18.8];
const KIOSK = V3(23.2, 0, -1.2), BOARD = V3(25.7, 0, -2.4);
const REG = V3(4.25, 1.0, -1.55), CPILE = V3(5.95, 0, -2.3), HERO_COF = V3(5.0, 0, -2.25);
const DESK = V3(8.6, 0, -2.55);
const AU = { pod: V3(17.35, 0, -1.9), auc: V3(17.75, 0, -2.25), easel: V3(16.3, 0, -3.85), vase: V3(15.25, 0, -4.15), board: V3(14.55, 2.55, -4.97), hero: V3(14.0, 0, -1.25), st: [V3(13.25, 0, -2.35), V3(14.35, 0, -2.8), V3(13.3, 0, -3.6)] };
const WASHER = V3(0, 0, -3.55);
const FIN_CAR = V3(-1.3, 0, 2.45), FIN_HERO = V3(1.4, 0, 2.7);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- камера: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [-33.85, 0.8, 4.6], [-33.95, 1.05, 0.3], 48],
  [1.05, [-33.85, 0.9, 4.4], [-33.95, 0.95, 0.3], 46],
  [1.5, [-33.85, 2.15, 6.0], [-33.95, 0.8, 0.2], 48],
  [2.6, [-33.9, 2.3, 6.4], [-33.95, 0.85, 0.2], 48],
  [2.92, [-24.8, 1.6, 5.4], [-24.6, 1.75, -1.0], 50, 'whip'],     // банк
  [3.62, [-24.75, 1.55, 5.0], [-24.6, 1.7, -1.0], 50],
  [3.92, [-13.3, 1.9, 6.0], [-18.2, 1.0, 2.1], 42, 'whip'],      // спорткар
  [4.65, [-13.2, 1.95, 6.3], [-18.4, 1.0, 2.1], 43],
  [5.95, [-12.9, 2.1, 6.9], [-18.8, 1.05, 2.1], 45],
  [6.3, [7.8, 2.3, 6.6], [-1.5, 1.7, -1.6], 50, 'whip'],          // ряд бизнесов (по диагонали вдоль улицы)
  [7.85, [7.2, 2.2, 6.2], [-1.8, 1.6, -1.6], 50],
  [8.2, [-4.4, 1.9, 7.6], [-4.4, 1.25, -1.8], 46],                // автомойка
  [9.15, [-4.3, 1.85, 7.2], [-4.4, 1.25, -1.8], 46],
  [9.45, [0.0, 1.9, 7.4], [0.0, 1.2, -1.8], 46],                  // прачечная
  [9.85, [0.1, 1.85, 7.2], [0.0, 1.2, -1.8], 46],
  [10.15, [4.4, 1.9, 7.4], [4.4, 1.3, -1.8], 46],                 // кофейня
  [10.45, [4.5, 1.85, 7.0], [4.4, 1.3, -1.8], 46],
  [10.85, [4.55, 1.8, 5.0], [4.55, 1.25, -2.0], 46],
  [12.35, [4.65, 1.8, 4.8], [4.65, 1.2, -2.0], 46],
  [12.75, [5.0, 1.7, 4.2], [5.2, 0.9, -2.2], 44],
  [13.15, [5.05, 1.7, 4.1], [5.2, 0.9, -2.2], 44],
  [13.5, [8.6, 1.95, 2.6], [8.6, 1.65, -2.8], 50, 'whip'],        // офис
  [15.2, [8.6, 1.95, 2.3], [8.6, 1.65, -2.8], 50],
  [15.6, [8.75, 1.85, 1.6], [8.7, 1.45, -2.8], 48],
  [17.2, [8.8, 1.85, 1.45], [8.7, 1.45, -2.8], 48],
  [17.55, [8.75, 1.6, 0.8], [8.7, 1.3, -2.6], 42],
  [17.95, [8.75, 1.6, 0.7], [8.7, 1.3, -2.6], 42],
  [18.35, [15.75, 2.1, 6.9], [15.75, 1.5, -2.2], 53, 'whip'],      // аукцион
  [19.5, [15.8, 2.05, 6.6], [15.8, 1.5, -2.2], 53],
  [20.0, [15.85, 1.8, 3.0], [15.8, 1.4, -3.8], 46],
  [21.0, [15.9, 1.8, 2.8], [15.8, 1.4, -3.8], 46],
  [21.4, [14.2, 2.0, 3.6], [14.0, 1.4, -2.8], 50],
  [22.95, [14.25, 2.0, 3.4], [14.0, 1.4, -2.8], 50],
  [23.3, [15.6, 1.55, 2.9], [15.6, 1.3, -1.0], 44, 'whip'],
  [24.95, [15.6, 1.5, 2.6], [15.6, 1.3, -1.0], 44],
  [25.35, [23.1, 1.7, 5.0], [23.1, 1.4, -1.0], 48, 'whip'],       // обменник
  [26.7, [23.2, 1.65, 4.6], [23.2, 1.35, -1.0], 48],
  [27.1, [25.2, 2.3, 6.0], [25.6, 2.25, -2.2], 48],
  [28.1, [25.25, 2.3, 5.7], [25.6, 2.25, -2.2], 48],
  [28.4, [24.85, 2.3, 7.8], [24.85, 1.8, -1.8], 52],
  [29.95, [24.9, 2.3, 7.6], [24.9, 1.8, -1.8], 52],
  [30.35, [0.25, 1.55, 3.4], [0.15, 0.95, -2.8], 46, 'whip'],     // прачечная: стирка
  [31.35, [0.3, 1.55, 3.2], [0.2, 0.95, -2.8], 46],
  [31.7, [0.9, 1.7, 4.6], [0.9, 1.15, -2.2], 48],
  [32.4, [0.9, 1.7, 4.4], [0.9, 1.15, -2.2], 48],
  [32.75, [0.1, 1.0, 1.2], [0.0, 0.6, -3.2], 42],
  [33.3, [0.1, 1.0, 1.1], [0.0, 0.6, -3.2], 42],
  [33.6, [0.45, 1.5, 2.8], [0.45, 1.2, -2.6], 44],
  [34.45, [0.45, 1.5, 2.7], [0.45, 1.2, -2.6], 44],
  [34.9, [1.3, 1.55, 8.2], [1.15, 1.15, 2.2], 46, 'whip'],         // финал
  [36.9, [1.25, 1.7, 9.0], [1.1, 1.2, 2.2], 46],
  [39.5, [1.0, 2.25, 11.2], [0.8, 1.55, 1.0], 50],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function camAt(t) {
  const K = CK; if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return lerpK(a, b, k, t); } }
  return K[K.length - 1];
}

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
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -7, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const SUN_OFF = V3(-9, 18, 15);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5); fill.position.set(6, 3, 20); scene.add(fill);
  const roomL = new THREE.DirectionalLight(0xfff0e0, 0.0); roomL.position.set(2, 4, 20); scene.add(roomL); // мягкий фронтальный свет для интерьеров
  const polR = new THREE.PointLight(0xff2a2a, 0, 9, 1.5), polB = new THREE.PointLight(0x2a6aff, 0, 9, 1.5); scene.add(polR, polB);

  // ---------- земля: трава, тротуар, дорога ----------
  const G = new THREE.Group(); scene.add(G);
  const tGrass = TX.grass(8); const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  { const g = new THREE.PlaneGeometry(400, 400, 80, 80); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.position.y = -0.01; m.receiveShadow = true; G.add(m); }
  const swT = TX.tiles(13, '#d8d4cc', '#b8b2a8'); swT.map.repeat.set(48, 1.2); const swM = new THREE.MeshStandardMaterial({ map: swT.map, roughness: 0.85 });
  const roadT = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#4a4e56'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 3000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'; c.fillRect(r() * w, r() * h, 2, 2); } c.fillStyle = '#f2f2ea'; for (let x = 0; x < w; x += 128) c.fillRect(x + 20, h / 2 - 5, 70, 10); }, [30, 1]);
  const roadM = new THREE.MeshStandardMaterial({ map: roadT, roughness: 0.8 });
  { const sw = new THREE.Mesh(new THREE.BoxGeometry(63, 0.12, 1.6, 40, 1, 1), swM); sw.position.set(2.5, 0.05, 0.8); sw.receiveShadow = true; G.add(sw); // тротуар перед домами
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(63, 5, 63, 5), roadM); rd.rotation.x = -Math.PI / 2; rd.position.set(2.5, 0.006, 4.1); rd.receiveShadow = true; G.add(rd);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(63, 0.16, 0.12, 40, 1, 1), sm(0xc8c4bc)); curb.position.set(2.5, 0.07, 1.62); curb.receiveShadow = true; G.add(curb); }
  // парк: лавочка, деревья, дорожка
  { const path = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6, 6, 2), new THREE.MeshStandardMaterial({ map: TX.sand(10).map, roughness: 0.9 })); path.rotation.x = -Math.PI / 2; path.position.set(-34, 0.004, 0.3); path.receiveShadow = true; G.add(path);
    const b = makeBench(); b.position.set(-35.6, 0, -1.2); G.add(b);
    for (const [x, z, h, s] of [[-36.8, -2.2, 5.2, 2], [-31.0, -2.8, 5.8, 4], [-38.5, -5.5, 6.0, 6], [-29.0, -6.0, 5.4, 7], [-33.5, -7.5, 6.4, 3]]) { const tr = makeBlockyTree(h, s, 0x3f7a2e); tr.position.set(x, 0, z); G.add(tr); }
    for (const [x, z, s, sd] of [[-32.2, -1.4, 0.9, 11], [-37.4, -0.6, 0.8, 13]]) { const bb = makeBlockyBush(sd, s); bb.position.set(x, 0, z); G.add(bb); } }
  // фон: дома вдали, деревья, фонари
  { const r = rng(4); const cols = ['#d8c8a8', '#c8d0d8', '#e0b8a0', '#b8c8b0', '#d0c0d8'];
    for (let i = 0; i < 16; i++) { const b = makeBlock(5 + r() * 4, 8 + r() * 12, 6, cols[i % 5], i + 3); b.position.set(-42 + i * 5.6 + r() * 2, 0, -16 - r() * 6); G.add(b); }
    for (let i = 0; i < 14; i++) { const x = -40 + i * 5.3 + r() * 2; const tr = makeBlockyTree(4.5 + r() * 1.5, 20 + i, 0x4a8a34); tr.position.set(x, 0, -9.5 - r() * 2); G.add(tr); }
    for (const x of [-28.6, -11.5, -7.8, 11.2, 20.6, 27.5]) { const l = makeLamp(); l.position.set(x, 0, 1.35); l.rotation.y = 0; G.add(l); } }
  { const r = rng(9); for (let i = 0; i < 12; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-150 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); } }

  // ---------- банк, машины ----------
  const bank = makeBank(); bank.position.set(BANK_X, 0, 0); G.add(bank);
  const car = makeSportsCar(0xe8302a, 'ПОДПИШИСЬ'); scene.add(car);
  const pol = makePoliceCar(); scene.add(pol);

  // ---------- ряд бизнесов ----------
  const wallT = (c1, c2, seed) => canvasTex(512, 512, (c, W, H) => { c.fillStyle = c1; c.fillRect(0, 0, W, H); const r = rng(seed); c.fillStyle = c2; for (let y = 0; y < H; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < W; x += 64) { c.fillRect(x + 10, y + 10, 12, 12); } for (let i = 0; i < 2000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'; c.fillRect(r() * W, r() * H, 2, 2); } }, [3, 2]);
  const tl = (s, a, b) => { const t = TX.tiles(s, a, b); t.map.repeat.set(4, 4); return new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.5 }); };
  const pl = TX.planks(4); pl.map.repeat.set(2, 2); const parquet = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.75 });
  G.add(makeShopShell(...WASH, { wallTex: wallT('#9fd0ee', '#bfe2f6', 3), floorMat: tl(11, '#c8ccd2', '#a8aeb6'), sign: 'АВТОМОЙКА', signBg: '#1e6ad8' }));
  G.add(makeShopShell(...LAUN, { wallTex: wallT('#c8f0e0', '#a8e0cc', 5), floorMat: tl(12, '#f2f2f2', '#d8dce0'), sign: 'ПРАЧЕЧНАЯ', signBg: '#18a88a', leftWall: false }));
  G.add(makeShopShell(...COF, { wallTex: wallT('#f4e2c0', '#e8cf9a', 7), floorMat: parquet, sign: 'КОФЕЙНЯ', signBg: '#7a4a2a', leftWall: false }));
  G.add(makeShopShell(...OFF, { wallTex: wallT('#e6e8f0', '#d4d8e4', 9), floorMat: tl(14, '#c8c0b4', '#b0a898'), sign: 'ОФИС', signBg: '#3a3f58', leftWall: false }));
  const shutters = [WASH, LAUN, COF, OFF].map((r) => { const s = makeShutter(...r); G.add(s); return s; });
  const aucT = TX.woodPanel(6); aucT.map.repeat.set(2, 1);
  const carpet = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#a8282a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e2b23a'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); const r = rng(5); for (let i = 0; i < 1500; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)'; c.fillRect(r() * w, r() * h, 2, 2); } }, [3, 2]), roughness: 0.95 });
  G.add(makeShopShell(...AUC, { wallTex: aucT.map, floorMat: carpet, sign: 'АУКЦИОН', signBg: '#5a1a2a', signFg: '#ffd24a', D: -5.0, H: 3.4 }));

  // автомойка: машина, пистолет-мойка, терминал
  const washCar = makeHatchback(0x3a8ae8); washCar.position.set(-4.2, 0.02, -2.2); G.add(washCar);
  { const term = new THREE.Group(); term.position.set(-6.25, 0, -3.6); G.add(term); box(term, 0.5, 1.5, 0.35, sm(0xf2c21f), 0, 0.75, 0, 0.04); plane(term, 0.4, 0.3, signM(['МОЙКА', '24/7'], { w: 256, h: 192, bg: '#1d2230', fg: '#ffd24a', size: 60 }), 0, 1.2, 0.18); shadowAll(term);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-6.1, 1.3, -3.45), V3(-6.0, 0.6, -2.6), V3(-5.9, 0.4, -1.6), V3(-5.75, 0.9, -1.05)]), 20, 0.025, 6), sm(0x1d1d22)); G.add(hose); }
  // прачечная: три стиралки, лавка, полка
  const washers = [-1.25, 0, 1.25].map((x, i) => { const w = makeWasher(i === 1); w.position.set(x, 0.02, i === 1 ? -3.55 : -3.62); G.add(w); return w; });
  const bigW = washers[1];
  { const sh = new THREE.Group(); sh.position.set(-1.6, 1.85, -3.85); G.add(sh); box(sh, 1.0, 0.05, 0.28, sm(0xffffff), 0, 0, 0); for (let i = 0; i < 4; i++) box(sh, 0.16, 0.26, 0.16, sm([0x3a8ae8, 0xe8302a, 0xf2c21f, 0x3ab86a][i]), -0.36 + i * 0.24, 0.155, 0, 0.03); shadowAll(sh); }
  const launCal = makeCalendar(); launCal.position.set(1.4, 2.05, -3.98); G.add(launCal);
  // кофейня: стойка, касса, кофемашина, меню, календарь
  { const ctr = new THREE.Group(); G.add(ctr); box(ctr, 2.4, 1.0, 0.6, sm(0x7a4a2a, { roughness: 0.6 }), 4.1, 0.5, -1.55, 0.03); box(ctr, 2.5, 0.06, 0.7, sm(0xe8e2d4, { roughness: 0.4 }), 4.1, 1.02, -1.55, 0.02);
    box(ctr, 3.0, 0.9, 0.5, sm(0x7a4a2a), 4.4, 0.45, -3.7, 0.03); box(ctr, 3.1, 0.05, 0.55, sm(0xe8e2d4), 4.4, 0.92, -3.7); shadowAll(ctr);
    plane(G, 1.6, 0.9, signM(['МЕНЮ', 'КАПУЧИНО  3$', 'ЛАТТЕ  4$'], { w: 512, h: 288, bg: '#2a2a2e', fg: '#f4e8c8', size: 54, glow: 0.15 }), 3.6, 2.15, -3.98);
    for (const [x, c] of [[3.2, 0xffffff], [3.45, 0xe8302a], [3.7, 0xffffff]]) { const cp = makeCup(c); cp.position.set(x, 1.05, -1.5); G.add(cp); } }
  const espresso = makeEspresso(); espresso.position.set(3.5, 0.95, -3.7); G.add(espresso);
  const reg = makeRegister(); reg.position.copy(REG).setY(1.05); reg.rotation.y = 0.15; G.add(reg); const RU = reg.userData;
  const cofCal = makeCalendar(); cofCal.position.set(5.6, 2.05, -3.98); G.add(cofCal);
  const cofPile = makePile(140, 0.5, 0.55, 7); cofPile.position.copy(CPILE); G.add(cofPile); cofPile.userData.grow(1);
  // офис: стол, стул, экран на стене, окно, растение
  const desk = makeDesk(); desk.position.copy(DESK); G.add(desk); const DU = desk.userData;
  const offChair = makeChair(0x2a2e36); offChair.position.set(DESK.x, 0, DESK.z - 0.75); G.add(offChair);
  const offScr = (() => { const g = new THREE.Group(); g.position.set(DESK.x, 2.05, -3.96); G.add(g); box(g, 2.7, 1.45, 0.06, sm(0x1d2230), 0, 0, -0.02, 0.02); const t = dynTex(768, 400, () => {}); plane(g, 2.6, 1.35, new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 0, 0.012); return t; })();
  // аукцион: трибуна, мольберт, ваза, стулья, табло
  const podium = makePodium(); podium.position.copy(AU.pod); podium.rotation.y = -0.9; G.add(podium);
  const easel = makeEasel(paintingTex()); easel.position.copy(AU.easel); easel.rotation.y = -0.15; scene.add(easel);
  const vase = makeVase(); vase.position.copy(AU.vase); scene.add(vase);
  const aucBoard = (() => { const g = new THREE.Group(); g.position.copy(AU.board); G.add(g); box(g, 2.3, 0.95, 0.06, sm(0x1d1d22), 0, 0, -0.01, 0.02); const t = dynTex(640, 260, () => {}); plane(g, 2.2, 0.86, new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 0, 0.022); return t; })();
  const chairs = [AU.hero, ...AU.st].map((p) => { const c = makeChair(0x8a2a2a); c.position.copy(p); c.rotation.y = 0.9; G.add(c); return c; });
  for (const [x, z] of [[12.85, -4.6], [18.3, -4.6]]) { const pl2 = new THREE.Group(); pl2.position.set(x, 0, z); cyl(pl2, 0.18, 0.15, 0.4, sm(0xe8e2d4), 0, 0.2, 0, 12); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), sm(0x3a8a3a)); l.position.set(Math.sin(i * 1.3) * 0.12, 0.6 + i * 0.12, Math.cos(i * 1.3) * 0.1); pl2.add(l); } shadowAll(pl2); G.add(pl2); }
  // крипто-обменник и билборд
  const kiosk = makeKiosk(); kiosk.position.copy(KIOSK); G.add(kiosk); const KU = kiosk.userData;
  const board = makeBillboard(3.0, 1.8, 2.75); board.position.copy(BOARD); G.add(board); const BU = board.userData;
  const coinPile = new THREE.Group(); { const cm = metal(0xf2b51f, 0.3); for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 20), cm); c.position.set((hash(i) - 0.5) * 0.4, 0.01 + Math.floor(i / 3) * 0.016, (hash(i * 3) - 0.5) * 0.15); coinPile.add(c); } } coinPile.position.copy(KIOSK).add(V3(0.5, 0.8, 0.82)); scene.add(coinPile);

  // ---------- деньги и сумка ----------
  const bag = makeDuffel(); scene.add(bag); const BGU = bag.userData;
  const parkPile = makePile(230, 0.85, 0.7, 3); parkPile.position.copy(BAGP); scene.add(parkPile);
  const NB = 210; const bills = makeBills(NB); scene.add(bills);
  const cleanPile = makePile(60, 0.35, 0.28, 11, 1.0); cleanPile.position.set(0.0, 1.0, -3.55); scene.add(cleanPile); // на стиралке — чистые деньги
  const bubbles = makeBubbles(70, 0.05); scene.add(bubbles);
  const coins = makeCoins(36); scene.add(coins);
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: 0xfff6c0, toneMapped: false }), 24); sparks.frustumCulled = false; scene.add(sparks);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 160); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 160; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);
  const water = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.08), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.1, emissive: 0x6ab8e8, emissiveIntensity: 0.3 }), 40); water.frustumCulled = false; scene.add(water);
  const steam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }), 10); steam.frustumCulled = false; scene.add(steam);
  const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 1, transparent: true, opacity: 0.7, depthWrite: false }), 16); dust.frustumCulled = false; scene.add(dust);

  // ---------- персонажи ----------
  const sq = { eyeStyle: 'square', top: 'tee', neck: 0.015 };
  const HERO = { ...sq, coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#4a4f58', sole: '#2a2c30', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#f2c49b' };
  const hero = new BlockyChar(HERO);
  const twin = new BlockyChar(HERO); // «подставной покупатель» — тот же герой в усах, очках и шляпе
  const officer = new BlockyChar({ ...sq, top: 'uniform', buttons: '#e2b23a', coat: '#2a4a8a', cuff: '#2a4a8a', pants: '#1d2a4a', shoes: '#1a1a1e', hair: '#3a2416', hairStyle: 'slab', hat: 'peaked', hatColor: '#1d2a4a', browColor: '#2a1a10', eyeColor: '#3a6ad8', skin: '#e8b48a' });
  const auctioneer = new BlockyChar({ ...sq, top: 'jacket', coat: '#2e2e3a', cuff: '#2e2e3a', pants: '#2e2e3a', shoes: '#1a1a1e', hair: '#d8d8dc', hairStyle: 'slab', browColor: '#b8b8bc', eyeColor: '#4a6a8a', skin: '#f0c8a4' });
  const stCols = ['#8a6a4a', '#6a5a48', '#7a6248'];
  const stooges = stCols.map((c, i) => new BlockyChar({ ...sq, top: 'jacket', coat: c, cuff: c, pants: '#3a3a40', shoes: '#2a2224', hair: ['#2a1a10', '#c89a3a', '#1a1a1a'][i], hairStyle: 'slab', browColor: '#2a1a10', eyeColor: '#3a3a3a', skin: ['#f2c49b', '#e8b48a', '#c88a64'][i] }));
  const inspector = new BlockyChar({ ...sq, top: 'shirt', coat: '#e8ecf2', cuff: '#e8ecf2', pants: '#4a4e58', shoes: '#1a1a1e', hair: '#3a2a1a', hairStyle: 'slab', browColor: '#2a1a10', eyeColor: '#5a4a3a', skin: '#f2c49b' });
  const custA = new BlockyChar({ ...sq, top: 'hoodie', coat: '#e8522a', pants: '#3a5a8a', shoes: '#e8e8e8', sole: '#888', hair: '#e0b040', hairStyle: 'slab', browColor: '#b88a2a', eyeColor: '#3a7ad8', skin: '#f5cda8' });
  const custB = new BlockyChar({ ...sq, top: 'shirt', coat: '#c85a9a', cuff: '#c85a9a', skirt: '#3a3a6a', pants: '#e8b896', shoes: '#5a2a3a', hair: '#5a3418', hairStyle: 'long', browColor: '#4a2a14', eyeColor: '#6a4a2a', skin: '#f2c49b' });
  const custC = new BlockyChar({ ...sq, top: 'jacket', coat: '#3ab86a', pants: '#2a2a30', shoes: '#e8e8e8', sole: '#888', hair: '#1a1a1a', hairStyle: 'slab', browColor: '#1a1a1a', eyeColor: '#5a3a1a', skin: '#c88a64' });
  const people = [hero, twin, officer, auctioneer, ...stooges, inspector, custA, custB, custC];
  for (const p of people) { p.group.scale.setScalar(0.74); scene.add(p.group); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // аксессуары на голову
  const onHead = (ch, obj, x, y, z) => { ch.head.add(obj); obj.position.set(x, y, z); return obj; };
  const twinGl = onHead(twin, makeSunglasses(), 0, 0.3, 0.255); onHead(twin, makeMustache(0x3a2214), 0, 0.205, 0.245); onHead(twin, makeFedora(0x5a4a3a), 0, 0, 0); twin.setHatMode(true);
  stooges.forEach((s, i) => { onHead(s, makeSunglasses(), 0, 0.3, 0.255); onHead(s, makeFedora(['#3a3a40', '#5a4a3a', '#2a2a30'][i] ? [0x3a3a40, 0x5a4a3a, 0x2a2a30][i] : 0x3a3a40), 0, 0, 0); s.setHatMode(true); });
  onHead(auctioneer, makeMustache(0xd8d8dc), 0, 0.205, 0.245);
  { const gl = makeSunglasses(); gl.traverse((o) => { if (o.isMesh) o.material = sm(0x2a2e3a, { roughness: 0.3 }); }); gl.children.slice(0, 2).forEach((l) => (l.material = sm(0xcfe6f6, { roughness: 0.1 }))); onHead(inspector, gl, 0, 0.3, 0.255); }
  const heroGl = onHead(hero, makeSunglasses(), 0, 0.3, 0.255);
  // предметы в руках
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const hStack = holdIn(makeStack(1.3), hero, 0, 0); hStack.position.set(0, -0.09, 0.05);
  const hStack2 = holdIn(makeStack(1.3), hero, 1, 0); hStack2.position.set(0, -0.09, 0.05);
  const hCard = holdIn(makeCard(0), hero, 0, -Math.PI / 2); hCard.position.set(0, -0.1, 0.07);
  const cardFan = (() => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const c = makeCard(i + 1); c.position.set(0, 0.04, i * 0.004); c.rotation.z = (i - 1.5) * 0.35; c.geometry.translate(0, 0.05, 0); g.add(c); } return holdIn(g, hero, 1, 0); })(); cardFan.position.set(0, -0.12, 0.1); cardFan.scale.setScalar(1.6);
  const paddle = holdIn(makePaddle(7), hero, 0, 0); paddle.position.set(0, -0.08, 0.03);
  const phone = holdIn(makePhone(), hero, 1, 0); phone.position.set(0, -0.1, 0.07); phone.rotation.set(-0.5, 0, 0);
  const gavel = holdIn(makeGavel(), auctioneer, 0, -Math.PI / 2 + 0.3);
  const stPaddles = stooges.map((s, i) => { const p = holdIn(makePaddle(12 + i * 9), s, 0, 0); p.position.set(0, -0.08, 0.03); return p; });
  const wand = holdIn((() => { const g = new THREE.Group(); box(g, 0.05, 0.05, 0.5, sm(0x1d1d22), 0, -0.04, 0.2); box(g, 0.06, 0.14, 0.06, sm(0xf2c21f), 0, -0.1, 0.0); shadowAll(g); return g; })(), custA, 0, 0);
  const laundry = holdIn((() => { const g = new THREE.Group(); box(g, 0.4, 0.22, 0.3, sm(0x3a8ae8), 0, -0.1, 0.12, 0.04); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), sm([0xffffff, 0xe8302a, 0xf2c21f][i])); s.position.set(-0.1 + i * 0.1, 0.03, 0.12); g.add(s); } shadowAll(g); return g; })(), custB, 1, 0);
  const cofCup = holdIn(makeCup(0xffffff), custC, 0, 0); cofCup.position.set(0, -0.12, 0.06);
  const taxBox = makeTaxBox(); scene.add(taxBox);
  const contract = makeContract(); scene.add(contract);
  const whistle = holdIn((() => { const g = new THREE.Group(); box(g, 0.05, 0.12, 0.05, sm(0xe8e8e8), 0, -0.05, 0.02, 0.01); return g; })(), officer, 1, 0);

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new LaunderHUD(renderer, W, Hh, DURATION);
  const skip = [...car.userData.wheels, KU.coin, washCar, pol, ...washers.map((w) => w.userData.door), ...washers.map((w) => w.userData.drum)];
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: skip });
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler();

  // ---------- позы ----------
  const SIT = { legR: [1.45, 0.12], legL: [1.45, 0.12], kneeR: 1.4, kneeL: 1.4, hipY: -0.44, spine: [0.05, 0, 0] };
  const place = (ch, p, ry, dy = 0) => { ch.group.visible = true; ch.group.position.set(p.x, p.y + dy, p.z); ch.group.rotation.set(0, ry, 0); };
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'smile');
  const walkTo = (A, B, t0, t1, ts, speed = 9, amp = 0.45) => { const u = smooth(seg(ts, t0, t1)); const pos = A.clone().lerp(B, u); const dir = B.clone().sub(A); return { pos, ry: Math.atan2(dir.x, dir.z), moving: ts > t0 && ts < t1, pose: walkPose(ts * speed, amp) }; };
  const SITY = 0.03; // поправка высоты сидящего на стуле (сиденье 0.45)
  const carSeat = () => { car.updateMatrixWorld(true); return car.localToWorld(V3(SC.seatX + 0.02, SC.seatY - 0.33, SC.seatZ)); };

  // ---------- герой ----------
  function heroUpdate(ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.rotation.set(0, 0, 0);
    for (const o of [hStack, hStack2, hCard, cardFan, paddle, phone, heroGl]) o.visible = false;
    let bagHeld = null; // 'R' — в правой руке, 'POUR' — вверх дном над стиралкой
    if (ts < 2.75) { // ---- парк: сумка с неба ----
      let dy = 0, dx = 0;
      if (ts < 0.12) { p = { head: [-0.45, 0.25, 0], armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (ts < 0.5) { const u = seg(ts, 0.12, 0.5); dy = Math.sin(u * Math.PI) * 0.28; dx = -0.18 * smooth(u); p = { armR: [2.5, -0.5, 0], armL: [2.5, -0.5, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.5, 0.1], legL: [0.2, 0.1], kneeR: 0.7 * Math.sin(u * Math.PI), kneeL: 0.5 * Math.sin(u * Math.PI), head: [0.1, 0.3, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else if (ts < 1.2) { dx = -0.18; p = { armR: [1.25, 0.35, -0.3], elbowR: 2.1, armL: [1.25, 0.35, -0.3], elbowL: 2.1, head: [0.15, 0.35, 0], spine: [-0.05, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else if (ts < 2.1) { dx = -0.18; const k = smooth(seg(ts, 1.2, 1.4)); p = mixPose({ armR: [1.25, 0.35, -0.3], elbowR: 2.1, armL: [1.25, 0.35, -0.3], elbowL: 2.1 }, { armR: [1.1, 0.95, 0], elbowR: 0.3, armL: [1.1, 0.95, 0], elbowL: 0.3, head: [-0.1, 0.25, 0], spine: [-0.12, 0, 0] }, k); f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      else { dx = -0.18; const s = Math.sin((ts - 2.1) * 14); p = { armR: [2.4 + s * 0.45, -0.4, 0], elbowR: 0.4, armL: [2.4 - s * 0.45, -0.4, 0], elbowL: 0.4, head: [-0.3, 0.15, 0], spine: [-0.15, 0, 0] }; dy = Math.abs(Math.sin((ts - 2.1) * 9)) * 0.08; f = { eyes: 'happy', mouth: 'grin' }; }
      place(hero, PARK.clone().add(V3(dx, 0, 0)), 0.35, dy);
    } else if (ts < 3.64) { // ---- банк ----
      const A = V3(-26.0, 0.11, 1.25), B = V3(-25.05, 0.11, 0.45); const w = walkTo(A, B, 2.7, 3.12, ts, 10);
      place(hero, w.pos, w.ry); p = { ...w.pose, armR: [0.15, 0.25, 0], elbowR: 0.15 }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; bagHeld = 'R';
      if (ts > 3.12) { const k = smooth(seg(ts, 3.3, 3.62)); place(hero, B, lerp(w.ry, w.ry + 2.6, k)); p = { armR: [0.15, 0.3, 0], elbowR: 0.15, armL: [0.6, 0.6, 0], elbowL: 1.2, head: [0, -0.3 * (1 - k), 0], spine: [-0.1, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
    } else if (ts < 6.08) { // ---- спорткар ----
      const S = carSeat(); place(hero, S, Math.PI / 2); heroGl.visible = ts < 4.75; p = { ...SIT, spine: [-0.1, 0, 0], armR: [1.15, 0.05, 0], elbowR: 0.6, armL: [0.9, 0.3, 0], elbowL: 1.4 }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 4.05 && ts < 4.75) { p = { ...p, armL: [2.6, -0.4, 0], elbowL: 0.4, head: [0, 0.35, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
      if (ts > 4.75) { const k = smooth(seg(ts, 4.75, 4.95)); p = { ...SIT, spine: [-0.1, 0, 0], head: [0, -1.0 * k, 0], armR: [lerp(1.15, 2.85, k), lerp(0.1, -0.35, k), 0], elbowR: 0.5, armL: [lerp(0.9, 2.85, k), lerp(0.3, -0.35, k), 0], elbowL: 0.5 }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
    } else if (ts < 7.9) { // ---- открытие бизнеса: перед кофейней ----
      place(hero, V3(4.4, 0.11, 0.75), 0); const k = smooth(seg(ts, 6.42, 6.8)); p = { armR: [2.6 * k + 0.1, 0.2 - 0.7 * k, 0], armL: [2.6 * k + 0.1, 0.2 - 0.7 * k, 0], elbowR: 0.3, elbowL: 0.3 }; hero.group.position.y += Math.abs(Math.sin((ts - 6.42) * 8)) * 0.1 * k; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 13.26) { // ---- кофейня: подмешивает деньги из кучи в кассу ----
      place(hero, HERO_COF, 0); f = { eyes: 'happy', mouth: 'smile' };
      if (ts < 10.75) { p = { armR: [1.1, 0.2, 0], elbowR: 0.9, armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: talk(ts), brow: null }; }
      else { const P = 0.6, u = ((ts - 10.75) / P) % 1, n = Math.floor((ts - 10.75) / P);
        if (u < 0.4) { const k = smooth(seg(u, 0, 0.18)); place(hero, HERO_COF, lerp(-0.6, 1.25, k)); p = { spine: [0.55 * smooth(seg(u, 0.1, 0.25)), 0, 0], armR: [1.2, 0.1, 0], elbowR: 0.3, armL: [0.9, 0.1, 0], elbowL: 0.4, kneeR: 0.3, kneeL: 0.3, hipY: -0.06, head: [0.3, 0, 0] }; hStack.visible = u > 0.27; f = { eyes: 'half', mouth: 'grin', brow: 'up' }; }
        else { const k = smooth(seg(u, 0.4, 0.58)); place(hero, HERO_COF, lerp(1.25, -0.6, k)); p = { armR: [1.25, 0.05, 0], elbowR: 0.45, armL: [0.3, 0.2, 0], head: [0.25, 0, 0], spine: [0.15, 0, 0] }; hStack.visible = u < 0.72; f = { eyes: 'happy', mouth: 'grin' }; }
        if (ts > 12.5) { f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; } }
    } else if (ts < 18.08) { // ---- офис ----
      const S = V3(DESK.x, SITY, DESK.z - 0.72); place(hero, S, 0); const ty = Math.sin(ts * 22);
      p = { ...SIT, armR: [1.2 + ty * 0.06, 0.05, 0], elbowR: 1.1, armL: [1.2 - ty * 0.06, 0.05, 0], elbowL: 1.1, head: [0.3, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
      if (ts > 13.9 && ts < 15.3) { p.head = [0.05, -0.25, 0]; p = { ...p, head: [-0.15, 0.0, 0] }; }
      if (ts > 15.36 && ts < 17.42) { const sw = Math.sin((ts - 15.36) * 5.5); hCard.visible = true; place(hero, S, -0.25); p = { ...SIT, armR: [1.05, -0.35, 0], elbowR: 0.55 + 0.25 * sw, armL: [0.9, 0.1, 0], elbowL: 1.2, head: [0.35, -0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > 17.42) { cardFan.visible = true; const k = smooth(seg(ts, 17.42, 17.7)); p = { ...SIT, armL: [lerp(0.9, 1.45, k), -0.15, 0], elbowL: lerp(1.2, 0.85, k), armR: [0.6, 0.2, 0], elbowR: 1.2, head: [0, 0, 0.12] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' }; }
    } else if (ts < 23.05) { // ---- аукцион: сидит, покупает дёшево ----
      place(hero, V3(AU.hero.x, SITY, AU.hero.z), 0.9); paddle.visible = true; p = { ...SIT, armR: [0.75, 0.1, 0], elbowR: 1.1, armL: [0.5, 0.15, 0], elbowL: 1.0 }; f = { eyes: 'open', mouth: 'smile', brow: null };
      if (ts > 18.8 && ts < 19.7) { const k = smooth(seg(ts, 18.8, 18.95)); p = { ...SIT, armR: [lerp(0.75, 2.9, k), 0.15, 0], elbowR: 0.15, armL: [0.5, 0.15, 0], elbowL: 1.0, head: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > 21.2) { p = { ...SIT, armR: [0.75, 0.1, 0], elbowR: 1.1, armL: [1.4, 0.3, 0], elbowL: 2.2, head: [0, -0.6, 0.1] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' }; } // хитро смотрит на подставных
    } else if (ts < 25.12) { // ---- сделка сам с собой ----
      place(hero, V3(15.1, 0, -0.95), Math.PI / 2); const sh = ts > 23.95 && ts < 24.7 ? Math.sin((ts - 23.95) * 18) * 0.12 : 0;
      p = { armR: [1.25 + sh, 0.0, 0], elbowR: 0.25, armL: [0.2, 0.15, 0], head: [0, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 24.5) f = { eyes: 'half', mouth: 'grin', brow: 'up' };
    } else if (ts < 30.14) { // ---- обменник ----
      const HP = V3(23.05, 0.11, -0.05);
      if (ts < 26.85) { place(hero, HP, 2.15); const c = ((ts - 25.45) / 0.42); const u = c - Math.floor(c); const push = ts > 25.45 ? Math.sin(u * Math.PI) : 0; hStack.visible = ts > 25.45 && u < 0.6; p = { armR: [1.35 + push * 0.15, 0.0, 0], elbowR: 0.5 - push * 0.4, armL: [0.4, 0.2, 0], spine: [0.1, 0, 0], head: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (ts > 26.1) f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < 28.2) { place(hero, HP, 1.2); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [-0.25, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else { place(hero, HP, 0.7); phone.visible = true; const tap = Math.max(0, Math.sin(ts * 12)); p = { armL: [1.15, -0.05, 0], elbowL: 1.35, armR: [1.0 + tap * 0.1, -0.2, 0], elbowR: 1.5, head: [0.3, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' }; if (ts > 29.3) f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < 34.66) { // ---- прачечная: стирка, налоги, чистые деньги ----
      const HP = V3(0.95, 0, -2.75);
      if (ts < 30.75) { place(hero, HP, -Math.PI / 2); bagHeld = 'POUR'; p = { armR: [2.2, 0.1, 0], elbowR: 0.5, armL: [2.2, 0.1, 0], elbowL: 0.5, spine: [0.3, 0, 0], head: [0.3, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 31.45) { place(hero, HP, -1.2); p = { armR: [0.85, 0.45, -0.4], elbowR: 1.9, armL: [0.85, 0.45, -0.4], elbowL: 1.9, head: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'smile', brow: 'up' }; } // руки скрещены, ждёт
      else if (ts < 32.5) { const k = smooth(seg(ts, 31.45, 31.7)); place(hero, HP, lerp(-1.2, 0.6, k)); hStack.visible = ts < 32.05; const gv = smooth(seg(ts, 31.75, 32.0)); p = { armR: [0.3 + 1.0 * gv * (ts < 32.1 ? 1 : 0), 0.1, 0], elbowR: 0.4, armL: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < 33.4) { place(hero, HP, -1.1); const k = smooth(seg(ts, 32.6, 32.9)); p = { spine: [0.55 * k, 0, 0], kneeR: 0.4 * k, kneeL: 0.4 * k, hipY: -0.08 * k, armR: [1.3 * k, 0.1, 0], elbowR: 0.3, armL: [1.3 * k, 0.1, 0], elbowL: 0.3, head: [0.2, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; hStack.visible = hStack2.visible = ts > 33.05; }
      else { place(hero, V3(0.6, 0, -2.35), 0.1); hStack.visible = hStack2.visible = true; const j = Math.abs(Math.sin((ts - 33.4) * 7)) * 0.06; hero.group.position.y += j; p = { armR: [1.45, 0.75, 0], elbowR: 0.25, armL: [1.45, 0.75, 0], elbowL: 0.25, head: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else { // ---- финал ----
      place(hero, FIN_HERO.clone().setY(0.11), -0.3); heroGl.visible = true; p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts < 35.7) { const j = Math.abs(Math.sin((ts - 34.66) * 6)) * 0.1; hero.group.position.y += j; p = { armR: [2.75, -0.55, 0], armL: [2.75, -0.55, 0], elbowR: 0.15, elbowL: 0.15, head: [-0.15, 0, 0] }; }
      else if (ts < 37.35) { p = { armR: [0.6, 0.6, 0], elbowR: 1.9, armL: [0.2, 0.25, 0], head: [0, 0.2, 0.08], spine: [0, 0, 0.04] }; f = { eyes: 'happy', mouth: talk(ts) }; }
      else { const k = smooth(seg(ts, 37.35, 37.6)); p = { armR: [lerp(0.6, 1.45, k), 0.15, 0], elbowR: lerp(1.9, 0.1, k), armL: [0.2, 0.25, 0], head: [0, 0, 0.08] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
    }
    hero.pose(p); hero.setFace(f); return { bagHeld };
  }
  // ---------- остальные ----------
  function othersUpdate(ts) {
    // полицейский
    { let p = {}, f = { eyes: 'open', mouth: 'smile' }; whistle.visible = false;
      if (ts > 5.05 && ts < 6.1) { const w = walkTo(V3(-21.0, 0.0, 3.7), V3(-19.55, 0.0, 3.7), 5.08, 5.5, ts, 10); place(officer, w.pos, w.moving ? w.ry : 1.2); p = w.pose; f = { eyes: 'open', mouth: 'o', brow: 'angry' };
        if (ts > 5.5) { whistle.visible = true; p = { armR: [1.45, -0.15, 0], elbowR: 0.05, armL: [1.4, 0.3, 0], elbowL: 2.2, head: [0, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; } }
      else if (ts > 34.66) { const w = walkTo(V3(4.4, 0.11, 1.0), V3(2.3, 0.11, 1.55), 34.9, 35.7, ts, 9); place(officer, w.pos, w.moving ? w.ry : -0.65); p = w.pose; f = { eyes: 'open', mouth: 'smile' };
        if (ts > 35.7) { p = { armR: [1.3, 0.2, 0], elbowR: 1.6, armL: [0.2, 0.2, 0], head: [0, 0, -0.1] }; f = { eyes: 'happy', mouth: 'grin' }; } }
      else hide(officer);
      if (officer.group.visible) { officer.pose(p); officer.setFace(f); } }
    // аукционист
    if (ts > 18.0 && ts < 25.2) { place(auctioneer, AU.auc, -0.9); const bang = (t0) => ts > t0 - 0.2 && ts < t0 + 0.15 ? (ts < t0 ? smooth(seg(ts, t0 - 0.2, t0)) : 1 - smooth(seg(ts, t0, t0 + 0.15))) : 0;
      const b = Math.max(bang(18.92), bang(19.45), bang(23.1)); let p = { armR: [1.0 + b * 0.9, 0.1, 0], elbowR: 0.9 - b * 0.6, armL: [0.6, 0.2, 0], elbowL: 0.8, head: [0, 0.3, 0] };
      let f = { eyes: 'open', mouth: talk(ts), brow: 'up' };
      if (ts > 21.2 && ts < 23.0) { const tgt = Math.floor((ts - 21.2) / 0.4) % 3; p = { ...p, armL: [1.5, 0.3, 0], elbowL: 0.1, head: [0, 0.55 + tgt * 0.1, 0] }; f = { eyes: 'wide', mouth: talk(ts * 1.3), brow: 'up' }; }
      auctioneer.pose(p); auctioneer.setFace(f); } else hide(auctioneer);
    // подставные
    stooges.forEach((s, i) => { if (ts > 18.0 && ts < 23.2) { place(s, V3(AU.st[i].x, SITY, AU.st[i].z), 0.9); const tUp = [21.3, 21.7, 22.1, 22.5].map((v) => v + 0); const up = [0, 1, 2, 0].reduce((a, who, k) => (who === i && ts > tUp[k] && ts < tUp[k] + 0.45 ? 1 : a), 0);
        const k = up ? 1 : 0; s.pose({ ...SIT, armR: [0.75 + k * 2.1, 0.1, 0], elbowR: 1.1 - k * 0.95, armL: [0.5, 0.15, 0], elbowL: 1.0 }); s.setFace(up ? { eyes: 'open', mouth: 'grin', brow: 'up' } : { eyes: 'open', mouth: 'smile', brow: 'flat' }); }
      else hide(s); });
    // двойник героя
    if (ts > 23.05 && ts < 25.2) { place(twin, V3(16.15, 0, -1.25), -Math.PI / 2); const sh = ts > 23.95 && ts < 24.7 ? Math.sin((ts - 23.95) * 18) * 0.12 : 0; twin.pose({ armR: [1.25 - sh, 0.0, 0], elbowR: 0.25, armL: [0.9, 0.2, 0], elbowL: 1.1 }); twin.setFace({ eyes: 'open', mouth: 'grin', brow: 'up' }); } else hide(twin);
    // инспектор
    if (ts > 31.2 && ts < 34.7) { const w = walkTo(V3(2.0, 0.02, 0.3), V3(1.85, 0.02, -1.5), 31.2, 31.65, ts, 9); place(inspector, w.pos, w.moving ? w.ry : -0.95); let p = w.moving ? { ...w.pose, armR: [1.0, 0.05, 0], elbowR: 0.6, armL: [1.0, 0.05, 0], elbowL: 0.6 } : { armR: [1.0, 0.05, 0], elbowR: 0.6, armL: [1.0, 0.05, 0], elbowL: 0.6 }; let f = { eyes: 'open', mouth: 'flat', brow: 'flat' };
      if (ts > 32.05) { f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > 32.5) { p = { armR: [1.3, 0.2, 0], elbowR: 1.6, armL: [1.0, 0.05, 0], elbowL: 0.6 }; }
      inspector.pose(p); inspector.setFace(f); } else hide(inspector);
    // клиенты бизнесов
    const inShops = ts > 6.08 && ts < 10.8;
    if (inShops) { place(custA, V3(-5.75, 0.02, -0.75), 0.95); const s = Math.sin(ts * 6) * 0.15; custA.pose({ armR: [1.35, 0.1, s], elbowR: 0.3, armL: [1.1, -0.3, 0], elbowL: 0.6, head: [0.2, 0, 0] }); custA.setFace({ eyes: 'happy', mouth: 'grin' }); } else hide(custA);
    if (inShops) { place(custB, V3(-1.05, 0.02, -2.6), Math.PI); custB.pose({ armR: [0.9, 0.1, 0], elbowR: 0.6, armL: [1.2, 0.1, 0], elbowL: 0.5, spine: [0.25, 0, 0] }); custB.setFace({ eyes: 'open', mouth: 'smile' }); } else hide(custB);
    if (inShops) { const leave = ts > 10.45; const w = walkTo(V3(4.1, 0.02, -0.85), V3(2.6, 0.11, 0.9), 10.45, 11.0, ts, 9); place(custC, leave ? w.pos : V3(4.1, 0.02, -0.85), leave ? w.ry : Math.PI); cofCup.visible = ts > 10.1;
      custC.pose(leave ? { ...w.pose, armR: [0.9, 0.1, 0], elbowR: 1.2 } : { armR: ts > 10.0 ? [0.9, 0.1, 0] : [1.0, 0.1, 0], elbowR: ts > 10.0 ? 1.2 : 0.4 }); custC.setFace({ eyes: 'happy', mouth: 'smile' }); } else hide(custC);
    if (ts > 10.8 && ts < 11.0) { /* уходит */ }
  }

  // ---------- экраны ----------
  const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  function drawOffice(ts) {
    const st = ts < 13.75 ? 0 : ts < 14.25 ? 1 : ts < 15.36 ? 2 : ts < 17.42 ? 3 + Math.min(3, Math.floor((ts - 15.36) / 0.55)) : 7 + Math.min(4, Math.floor((ts - 17.42) / 0.12));
    offScr.userData.draw('o' + st, st);
  }
  offScr.userData.draw = ((orig) => orig)(offScr.userData.draw);
  { const t = offScr; const c = t.image; const g = c.getContext('2d'); const W2 = c.width, H2 = c.height;
    t.userData.draw = (key, st) => { if (t.userData.key === key) return; t.userData.key = key;
      const gr = g.createLinearGradient(0, 0, W2, H2); gr.addColorStop(0, '#2a5ad8'); gr.addColorStop(1, '#6a3ad8'); g.fillStyle = gr; g.fillRect(0, 0, W2, H2);
      const win = (x, y, w, h, title, col) => { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 8, y + 10, w, h); g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w, 46); g.fillStyle = '#fff'; g.font = '800 28px Mont'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(title, x + 16, y + 24); };
      if (st === 0) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = '800 64px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ОФИС', W2 / 2, H2 / 2); return; }
      if (st >= 1 && st < 7) { win(30, 30, 340, 300, 'ВСЁ-ШОП', '#e8302a'); for (let i = 0; i < 4; i++) { const x = 50 + (i % 2) * 160, y = 95 + Math.floor(i / 2) * 115; g.fillStyle = ['#ffd24a', '#7ad8ff', '#7ed957', '#ff9ad8'][i]; g.fillRect(x, y, 140, 70); g.fillStyle = '#1d2230'; g.font = '800 20px Mont'; g.textAlign = 'center'; g.fillText('???', x + 70, y + 92); }
        g.save(); g.translate(300, 300); g.rotate(-0.2); g.strokeStyle = '#e8302a'; g.lineWidth = 6; g.strokeRect(-70, -26, 140, 52); g.fillStyle = '#e8302a'; g.font = '800 34px Mont'; g.textAlign = 'center'; g.fillText('ФЕЙК', 0, 2); g.restore(); }
      if (st >= 2 && st < 7) { win(400, 60, 340, 300, 'СУПЕР-МАРКЕТ', '#18a88a'); g.fillStyle = '#e6e8f0'; g.fillRect(420, 130, 300, 120); g.fillStyle = '#1d2230'; g.font = '800 26px Mont'; g.textAlign = 'center'; g.fillText('ТОВАРОВ: 0', 570, 190); g.fillStyle = '#3ab86a'; g.fillRect(470, 280, 200, 50); g.fillStyle = '#fff'; g.fillText('КУПИТЬ', 570, 306); }
      if (st >= 3 && st < 7) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, W2, H2); win(60, 30, 648, 340, 'ЗАКАЗЫ', '#1d2230');
        const L = [['Консультация по воздуху', '3 000 $'], ['Доставка ничего', '5 000 $'], ['Невидимый ремонт', '7 000 $'], ['Курс «Как дышать»', '9 000 $']];
        for (let i = 0; i < Math.min(4, st - 2); i++) { const y = 105 + i * 62; g.fillStyle = '#1d2230'; g.font = '800 26px Mont'; g.textAlign = 'left'; g.fillText(L[i][0], 84, y); g.textAlign = 'right'; g.fillText(L[i][1], 560, y); g.fillStyle = '#3ab86a'; g.fillRect(578, y - 20, 112, 40); g.fillStyle = '#fff'; g.font = '800 20px Mont'; g.textAlign = 'center'; g.fillText('ОПЛАЧЕНО', 634, y + 1); } }
      if (st >= 7) { g.fillStyle = '#1d2230'; g.font = '800 40px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('ОПЛАТА С КАРТ:', W2 / 2, 70);
        const cc = [['#2a6ad8', '#7ab0ff'], ['#e8302a', '#ffa07a'], ['#1d1d22', '#8a8a96'], ['#e8b020', '#fff0a0']];
        for (let i = 0; i < Math.min(4, st - 6); i++) { const x = 60 + i * 168, y = 140; const gg = g.createLinearGradient(x, y, x + 150, y + 96); gg.addColorStop(0, cc[i][0]); gg.addColorStop(1, cc[i][1]); g.fillStyle = gg; g.fillRect(x, y, 150, 96); g.fillStyle = '#e8c86a'; g.fillRect(x + 14, y + 26, 30, 22); g.fillStyle = '#3ab86a'; g.beginPath(); g.arc(x + 75, y + 160, 30, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.moveTo(x + 60, y + 160); g.lineTo(x + 72, y + 172); g.lineTo(x + 92, y + 148); g.stroke(); }
        g.fillStyle = '#ffd24a'; g.font = '800 44px Mont'; g.fillText('+ 24 000 $', W2 / 2, 360); }
      t.needsUpdate = true; }; }
  { const t = aucBoard; const g = t.image.getContext('2d'); const W2 = t.image.width, H2 = t.image.height;
    t.userData.draw = (key, price, sold, up) => { if (t.userData.key === key) return; t.userData.key = key; g.fillStyle = '#10141e'; g.fillRect(0, 0, W2, H2);
      g.fillStyle = '#e2b23a'; g.font = '800 40px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ЛОТ № 7', W2 / 2, 44);
      g.fillStyle = sold ? '#ff5a4a' : '#3aff8a'; g.font = '800 104px Mont'; g.fillText('$ ' + fmt(price), W2 / 2, 145); if (sold) { g.fillStyle = '#ff5a4a'; g.font = '800 42px Mont'; g.fillText('ПРОДАНО', W2 / 2, 222); }
      if (up) { g.fillStyle = '#3aff8a'; g.beginPath(); g.moveTo(585, 80); g.lineTo(625, 130); g.lineTo(600, 130); g.lineTo(600, 200); g.lineTo(570, 200); g.lineTo(570, 130); g.lineTo(545, 130); g.closePath(); g.fill(); }
      t.needsUpdate = true; }; }
  const nftArt = (g, x, y, s) => { // пиксельный кубо-кот
    const P = ['..XX....XX..', '.XOOX..XOOX.', '.XOOOXXOOOX.', 'XOOOOOOOOOOX', 'XOEEOOOOEEOX', 'XOEWOOOOEWOX', 'XOOOOPPOOOOX', 'XOOOOOOOOOOX', '.XOOMMMMOOX.', '..XXXXXXXX..'];
    const C = { X: '#1d2230', O: '#f7a21f', E: '#1d2230', W: '#ffffff', P: '#ff7ad8', M: '#c8641a' }; P.forEach((row, j) => [...row].forEach((ch, i) => { if (C[ch]) { g.fillStyle = C[ch]; g.fillRect(x + i * s, y + j * s, s, s); } })); };
  { const t = BU.tex; const g = t.image.getContext('2d'); const W2 = t.image.width, H2 = t.image.height;
    t.userData.draw = (key, st, price, own) => { if (t.userData.key === key) return; t.userData.key = key; const gr = g.createLinearGradient(0, 0, W2, H2); gr.addColorStop(0, '#1a1040'); gr.addColorStop(1, '#0e2a50'); g.fillStyle = gr; g.fillRect(0, 0, W2, H2); g.textAlign = 'center'; g.textBaseline = 'middle';
      if (st === 0) { g.fillStyle = '#f7a21f'; g.font = '800 70px Mont'; g.fillText('КРИПТО-ОБМЕН', W2 / 2, 80); g.fillStyle = '#3aff8a'; g.font = '800 120px Mont'; g.fillText('$ → ₿', W2 / 2, 220); g.fillStyle = '#fff'; g.font = '800 40px Mont'; g.fillText('БЕЗ ВОПРОСОВ', W2 / 2, 340); }
      else { g.fillStyle = '#ffffff'; g.fillRect(40, 40, 260, 260); nftArt(g, 56, 70, 19); g.fillStyle = '#fff'; g.font = '800 38px Mont'; g.fillText('NFT «Кубокот»', 470, 80); g.fillStyle = st === 1 ? '#3aff8a' : '#ffd24a'; { const str = '$ ' + fmt(price); g.font = '800 92px Mont'; const k = Math.min(1, 310 / g.measureText(str).width); g.font = `800 ${92 * k}px Mont`; g.fillText(str, 470, 190); }
        if (st === 2) { const cols = ['#3a8ae8', '#e8302a', '#3ab86a']; for (let i = 0; i < 3; i++) { const x = 360 + i * 95, y = 300; g.fillStyle = cols[i]; g.fillRect(x - 38, y - 26, 76, 56); g.fillStyle = '#8a5a32'; g.fillRect(x - 38, y - 26, 76, 14); if (i === own) { g.strokeStyle = '#ffd24a'; g.lineWidth = 6; g.strokeRect(x - 44, y - 32, 88, 68); } g.fillStyle = '#fff'; g.font = '800 22px Mont'; g.fillText('№' + (i + 1), x, y + 50); }
          g.fillStyle = '#fff'; g.font = '800 26px Mont'; g.fillText('ВСЕ КОШЕЛЬКИ — ТВОИ', 470, 370); g.strokeStyle = '#ffd24a'; g.lineWidth = 5; g.beginPath(); g.moveTo(330, 300); g.lineTo(300, 300); g.stroke(); }
        else { g.fillStyle = '#fff'; g.font = '800 34px Mont'; g.fillText('ДЁШЕВО!', 470, 290); } }
      t.needsUpdate = true; }; }
  const MON = ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'];

  // ---------- состояние ----------
  const PODS = []; const pop = (obj, t0, dur = 0.35) => { PODS.push({ obj, t0, dur, s: obj.scale.clone() }); return obj; };
  pop(vase, 19.85); pop(easel, 20.55);
  const KPOS = KIOSK.clone();

  return {
    render(t) {
      const ts = DBT || t; const [, cpos, ctgt] = camAt(t);
      skyMat.uniforms.top.value.setHex(STYLE4.skyTop); skyMat.uniforms.hor.value.setHex(STYLE4.skyHor); scene.fog.color.copy(skyMat.uniforms.hor.value);
      // тени следуют за кадром
      { const f = V3(...ctgt); sun.target.position.copy(f); sun.position.copy(f).add(SUN_OFF); }
      const inside = (ts > 8.0 && ts < 25.12) || (ts > 30.14 && ts < 34.66); roomL.intensity = inside ? 0.7 : 0.15;
      for (const P of PODS) { const k = easeOutBack(seg(ts, P.t0, P.t0 + P.dur), 2.0); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      // ---- машины ----
      if (ts < 34.0) { car.position.copy(CAR_P); car.rotation.set(0, 0, 0); } else { car.position.copy(FIN_CAR); car.rotation.set(0, 0, 0); }
      { let x = POL_P.x, vis = ts > 4.6 && ts < 6.2; if (ts < 5.1) x = lerp(-34, POL_P.x, easeOut(seg(ts, 4.6, 5.1))); pol.visible = vis; pol.position.set(x, 0, POL_P.z); pol.rotation.set(0, 0, ts > 4.95 && ts < 5.15 ? -0.03 * Math.sin((ts - 4.95) * 30) : 0);
        const blink = Math.sin(ts * 14); const on = vis; pol.userData.red.emissiveIntensity = on ? 0.4 + 1.6 * Math.max(0, blink) : 0.2; pol.userData.blue.emissiveIntensity = on ? 0.4 + 1.6 * Math.max(0, -blink) : 0.2;
        polR.position.set(x - 0.2, 2.0, POL_P.z - 0.3); polB.position.set(x - 0.2, 2.0, POL_P.z + 0.3); polR.intensity = on ? 3 * Math.max(0, blink) : 0; polB.intensity = on ? 3 * Math.max(0, -blink) : 0; }
      for (const w of car.userData.wheels) w.rotation.z = 0;
      // ---- шторы ----
      shutters.forEach((s, i) => s.userData.setOpen(ts < 6.0 ? 0 : smooth(seg(ts, 6.42 + i * 0.12, 6.95 + i * 0.12))));
      // ---- герой и все ----
      const hs = heroUpdate(ts); othersUpdate(ts); hero.group.updateMatrixWorld(true);
      // ---- сумка ----
      { bag.visible = true; BGU.flap.rotation.x = 0; BGU.fill.visible = false;
        if (ts < 2.75) { const y = ts < 0.12 ? lerp(2.6, 0, easeIn(ts / 0.12)) : Math.abs(Math.sin((ts - 0.12) * 16)) * 0.08 * Math.exp(-(ts - 0.12) * 10); bag.position.set(BAGP.x, y, BAGP.z); bag.rotation.set(0, 0.25, ts < 0.12 ? 0.25 * (1 - ts / 0.12) : 0); BGU.flap.rotation.x = ts > 0.28 ? -2.2 * easeOutBack(seg(ts, 0.28, 0.42), 1.8) : 0; BGU.fill.visible = ts > 0.28; }
        else if (hs.bagHeld === 'R') { hero.hands[0].getWorldPosition(tmp); bag.position.copy(tmp).add(V3(0, -0.36, 0)); bag.rotation.set(0, hero.group.rotation.y + Math.PI / 2, 0); }
        else if (hs.bagHeld === 'POUR') { hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); bag.position.copy(tmp).add(tmp2).multiplyScalar(0.5).add(V3(-0.15, 0.05, 0)); bag.rotation.set(0, 0, Math.PI * 0.8); BGU.flap.rotation.x = -2.0; }
        else bag.visible = false; }
      // ---- куча в парке ----
      { const k = ts < 2.75 ? easeOut(seg(ts, 0.32, 1.1)) : 0; parkPile.userData.grow(k); parkPile.visible = ts < 2.75; }
      // ---- летящие купюры ----
      { const show = ts < 2.75 || (ts > 30.1 && ts < 30.8); bills.visible = show; let n = 0;
        if (ts < 2.75) for (let i = 0; i < NB; i++) { let o, v, tl;
          if (i < 130) { tl = 0.3 + hash(i) * 0.55; o = V3(BAGP.x, 0.35, BAGP.z); v = V3((hash(i * 3) - 0.5) * 3.4, 4.2 + hash(i * 7) * 3.2, (hash(i * 5) - 0.5) * 2.2 + 0.5); }
          else if (i < 170) { tl = 0.45 + hash(i) * 1.9; o = V3(-34.6 + (hash(i * 3) - 0.5) * 2.4, 3.2, 0.9 + hash(i * 5) * 1.4); v = V3((hash(i * 7) - 0.5) * 0.5, -0.2, 0); } // ближний «дождь» перед камерой
          else { tl = 2.15 + hash(i) * 0.4; o = V3(PARK.x - 0.1, 1.5, PARK.z + 0.1); v = V3((hash(i * 3) - 0.5) * 2.4, 3.0 + hash(i * 7) * 2.0, (hash(i * 5) - 0.2) * 1.4); }
          const tau = ts - tl; if (tau < 0) continue; const kd = 1.6, vt = 0.75, g = 9.8; const tc = Math.max(0, (v.y + vt) / g);
          let y = tau < tc ? o.y + v.y * tau - g * tau * tau / 2 : o.y + v.y * tc - g * tc * tc / 2 - vt * (tau - tc);
          const x = o.x + v.x * (1 - Math.exp(-kd * tau)) / kd + (tau > tc ? Math.sin(tau * 3 + i) * 0.15 : 0), z = o.z + v.z * (1 - Math.exp(-kd * tau)) / kd;
          if (y < 0.012) { y = 0.012 + (i % 7) * 0.0015; ee.set(-Math.PI / 2, 0, i * 1.7); } else ee.set(tau * 5 + i, tau * 3 + i * 2, tau * 4);
          m4.compose(tmp.set(x, y, z), qq.setFromEuler(ee), tmp2.setScalar(1)); bills.setMatrixAt(n++, m4); }
        else if (ts > 30.1 && ts < 30.8) { hero.hands[0].getWorldPosition(tmp2); const door = V3(0, 0.5, -3.0); for (let i = 0; i < 40; i++) { const u = ((ts - 30.1) * 2.6 + hash(i)) % 1; if (ts - 30.1 < hash(i) * 0.3) continue; const p = V3(-0.1, 1.05, -2.85).lerp(door, u); p.y += Math.sin(u * Math.PI) * 0.15; p.x += (hash(i * 3) - 0.5) * 0.25; m4.compose(p, qq.setFromEuler(ee.set(u * 6 + i, i, u * 4)), tmp.setScalar(1)); bills.setMatrixAt(n++, m4); } }
        bills.count = n; bills.instanceMatrix.needsUpdate = true; }
      // ---- пыль от удара ----
      { const on = ts > 0.12 && ts < 0.9; dust.visible = on; if (on) { const u = seg(ts, 0.12, 0.9); dust.material.opacity = 0.45 * (1 - u) * (1 - u); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; const sc = 0.5 + u * 1.0; m4.compose(tmp.set(BAGP.x + Math.cos(a) * (0.35 + u * 1.0), 0.05 + u * 0.12 * hash(i), BAGP.z + Math.sin(a) * (0.3 + u * 0.8)), qq, tmp2.set(sc, sc * 0.45, sc)); dust.setMatrixAt(i, m4); } dust.instanceMatrix.needsUpdate = true; } }
      // ---- автомойка: вода и пена ----
      { const on = ts > 6.0 && ts < 10.6; water.visible = on; bubbles.visible = on || (ts > 32.5 && ts < 34.7);
        if (on) { custA.hands[0].updateMatrixWorld(true); const o = custA.hands[0].localToWorld(V3(0, -0.04, 0.45)); const dir = custA.hands[0].localToWorld(V3(0, -0.04, 1.4)).sub(o).normalize();
          for (let i = 0; i < 40; i++) { const u = ((ts * 2.2 + hash(i)) % 1); const p = o.clone().addScaledVector(dir, u * 1.4).add(V3((hash(i * 3) - 0.5) * 0.15 * u, -0.6 * u * u, (hash(i * 5) - 0.5) * 0.15 * u)); m4.lookAt(o, p, V3(0, 1, 0)); m4.setPosition(p); water.setMatrixAt(i, m4); } water.instanceMatrix.needsUpdate = true;
          for (let i = 0; i < 70; i++) { const x = -5.6 + hash(i) * 2.9, y = 0.65 + hash(i * 3) * 0.75, z = -2.2 + 0.86 * (hash(i * 7) > 0.5 ? 1 : 0.4) + (hash(i * 11) - 0.5) * 0.3; const s = 0.6 + hash(i * 13) * 1.4 + 0.1 * Math.sin(ts * 3 + i); m4.compose(tmp.set(x, y, z), qq.identity(), tmp2.setScalar(s)); bubbles.setMatrixAt(i, m4); } bubbles.instanceMatrix.needsUpdate = true; }
        else if (ts > 32.5 && ts < 34.7) { for (let i = 0; i < 70; i++) { const u = ((ts - 32.5) * 0.5 + hash(i)) % 1; m4.compose(tmp.set((hash(i * 3) - 0.5) * 2.4 + 0.2, 0.4 + u * 2.2, -3.4 + hash(i * 5) * 0.8), qq.identity(), tmp2.setScalar(i < 30 ? 0.35 + hash(i * 7) * 0.5 : 0.001)); bubbles.setMatrixAt(i, m4); } bubbles.instanceMatrix.needsUpdate = true; } }
      // ---- стиралки ----
      washers.forEach((w, i) => { const U = w.userData; let spin = 0, open = 0, drum = false;
        if (i !== 1) { spin = ts > 6.5 && ts < 10.6 ? 1 : 0; drum = spin > 0; }
        else { drum = ts > 30.4; if (ts > 30.0 && ts < 30.7) open = 1; else if (ts > 32.52) open = smooth(seg(ts, 32.52, 32.8)); spin = ts > 30.75 && ts < 32.45 ? 1 : 0; }
        U.drum.visible = drum; U.drum.rotation.z = -ts * 9 * spin; U.door.rotation.y = -1.9 * open; U.foam.forEach((f) => (f.visible = spin > 0 || (i === 1 && ts > 32.5)));
        U.drum.children.forEach((c) => { if (c.material.map) c.material.emissive = new THREE.Color(i === 1 && ts > 32.5 ? 0x335533 : 0x000000); });
        w.position.x = (i - 1) * 1.25 + (i === 1 && spin ? Math.sin(ts * 40) * 0.008 : 0); });
      cleanPile.visible = false;
      // ---- календари ----
      { const d = ts < 10.6 ? 1 : 1 + Math.floor((ts - 10.6) / 0.6); cofCal.userData.tex.userData.draw('c' + d, Math.min(31, d), 'МАЙ', 2026); cofCal.userData.fly.visible = false; }
      { const k = seg(ts, 30.62, 31.45); const days = Math.floor(k * 730); const dd = new Date(2026, 4, 1 + days); launCal.userData.tex.userData.draw('l' + days, dd.getDate(), MON[dd.getMonth()], dd.getFullYear()); }
      // ---- касса: ящик открывается при каждой пачке ----
      { let o = 0; if (ts > 10.75 && ts < 13.26) { const u = ((ts - 10.75) / 0.6) % 1; o = u > 0.45 && u < 0.85 ? Math.sin(seg(u, 0.45, 0.85) * Math.PI) : 0; } RU.setOpen(o);
        const n = ts < 10.75 ? 0 : Math.floor((ts - 10.75 + 0.15) / 0.6); RU.screenTex.userData.draw('r' + n, n); }
      { const t2 = RU.screenTex; const g = t2.image.getContext('2d'); if (!t2.userData.custom) { t2.userData.custom = true; t2.userData.draw = (key, n) => { if (t2.userData.key === key) return; t2.userData.key = key; g.fillStyle = '#0e2a1a'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#3aff8a'; g.font = '800 54px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$ ' + fmt(n * 2000), 128, 50); t2.needsUpdate = true; }; } }
      // ---- экраны ----
      drawOffice(ts);
      DU.termLed.material.color.setHex(ts > 15.36 && ts < 17.42 && Math.sin((ts - 15.36) * 5.5) > 0.6 ? 0x3aff8a : 0x2a8a4a);
      { const sold1 = ts > 18.92 && ts < 21.2, up = ts > 21.24 && ts < 23.05; const price = ts < 21.24 ? 100 : ts < 23.05 ? Math.round(100 * Math.pow(10000, smooth(seg(ts, 21.3, 22.9))) / 100) * 100 : 1000000; aucBoard.userData.draw('a' + price + sold1 + up + (ts > 23.1), price, sold1 || ts > 23.1, up); }
      { const st = ts < 26.85 ? 0 : ts < 28.2 ? 1 : 2; const price = st === 1 ? 5 : Math.round(5 * Math.pow(100000, smooth(seg(ts, 28.3, 29.9)))); const own = Math.floor(Math.max(0, ts - 28.3) / 0.5) % 3; BU.tex.userData.draw('b' + st + price + own, st, price, own); }
      // ---- договор ----
      { const on = ts > 23.2 && ts < 25.12; contract.visible = on; if (on) { const k = easeOutBack(seg(ts, 23.3, 23.6), 1.5); contract.position.set(15.62, 1.25 + Math.sin(ts * 3) * 0.02, -1.1); contract.rotation.set(-0.1, 0, Math.sin(ts * 2) * 0.05); contract.scale.setScalar(Math.max(0.001, k)); contract.userData.tex.userData.draw('k' + (ts > 24.56 ? 1 : 0), ts > 24.56 ? 1 : 0); } }
      // ---- коробка налогов ----
      { const on = inspector.group.visible; taxBox.visible = on; if (on) { inspector.hands[0].getWorldPosition(tmp); inspector.hands[1].getWorldPosition(tmp2); taxBox.position.copy(tmp).add(tmp2).multiplyScalar(0.5).add(V3(0, 0.0, 0)); taxBox.rotation.set(0, inspector.group.rotation.y, 0); } }
      // ---- монеты из обменника ----
      { const on = ts > 25.9 && ts < 30.14; coins.visible = on; coinPile.visible = ts > 26.4 && ts < 30.14; KU.coin.rotation.y = ts * 2.2;
        if (on) { let n = 0; for (let i = 0; i < 36; i++) { const t0 = 25.95 + i * 0.07; const u = (ts - t0) / 0.7; if (u < 0 || u > 1) continue; const o = KPOS.clone().add(V3(0.5, 1.2, 0.75)); const p = o.clone().add(V3((hash(i) - 0.5) * 0.9 * u, 1.6 * u - 2.6 * u * u, 0.35 * u + (hash(i * 3) - 0.3) * 0.3 * u)); m4.compose(p, qq.setFromEuler(ee.set(u * 9 + i, i, u * 7)), tmp.setScalar(1)); coins.setMatrixAt(n++, m4); } coins.count = n; coins.instanceMatrix.needsUpdate = true; } }
      // ---- блёстки ----
      { const on = ts > 32.75 && ts < 34.66; sparks.visible = on; if (on) { const c = ts < 33.4 ? V3(0, 0.45, -3.0) : V3(0.6, 2.0, -2.35); for (let i = 0; i < 24; i++) { const u = ((ts * 1.2 + hash(i)) % 1); const s = Math.sin(u * Math.PI); m4.compose(tmp.set(c.x + (hash(i * 3) - 0.5) * 1.0, c.y + (hash(i * 5) - 0.5) * 0.8, c.z + (hash(i * 7) - 0.2) * 0.5), qq.setFromEuler(ee.set(ts * 3, i, 0)), tmp2.setScalar(Math.max(0.001, s * 1.3))); sparks.setMatrixAt(i, m4); } sparks.instanceMatrix.needsUpdate = true; } }
      // ---- пар кофе ----
      { const on = ts > 9.6 && ts < 13.3; steam.visible = on; if (on) { for (let i = 0; i < 10; i++) { const u = ((ts * 0.6 + i / 10) % 1); m4.compose(tmp.set(3.32 + (i % 2) * 0.36 + Math.sin(ts * 2 + i) * 0.03, 1.1 + u * 0.5, -3.48), qq.identity(), tmp2.setScalar(0.4 + u)); steam.setMatrixAt(i, m4); } steam.instanceMatrix.needsUpdate = true; } }
      // ---- конфетти ----
      { const on = ts > 34.66; confetti.visible = on; if (on) { for (let i = 0; i < 160; i++) { const u = ((ts - 34.66) * 0.32 + hash(i * 2.3)) % 1; const x = -3 + hash(i) * 7.5, z = 0.5 + hash(i * 7) * 4.5; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.4, 5.5 - u * 6, z), qq.setFromEuler(ee.set(ts * 4 + i, ts * 3 + i, 0)), tmp2.setScalar(1)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- цвет ----
      grade.uniforms.time.value = t;
      grade.uniforms.sat.value = STYLE4.sat + 0.2; grade.uniforms.contrast.value = 1.2;
      const busted = smooth(seg(ts, 4.75, 4.9)) * (1 - smooth(seg(ts, 5.95, 6.1)));
      grade.uniforms.tint.value.set(1 + busted * 0.05, 1 - busted * 0.03, 1 + busted * 0.04);
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - 0.13) / 0.08) * 0.2;
      // ---- камера ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov * (ts > 0.12 && ts < 1.2 ? 1 - 0.1 * Math.exp(-(ts - 0.12) * 6) : 1);
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > 0.12 && ts < 0.6 ? wobble(ts, 0.12, 9, 7) * 0.05 : 0) + (ts > 5.05 && ts < 5.4 ? wobble(ts, 5.05, 8, 8) * 0.02 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.06) vel.setLength(0.06); if (vel.length() < 0.004) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render();
      hud.draw(t, cam, { ts, hero, twin, officer, auctioneer, stooges, inspector, car, bagPos: BAGP, reg: REG, pile: CPILE, kiosk: KPOS, board: BOARD, taxBox, contract, vase, easel, hCardFan: cardFan });
    },
  };
}
