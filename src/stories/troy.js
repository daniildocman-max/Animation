// «Троянский конь» — plasticine explainer short (9:16, 30 fps). Times = voice-over times (audio/troy_voice.mp3).
// Hook: extreme close-up of the creepy painted eye of a giant wooden horse → pull-back reveal at the gates of Troy → a sleepy
// Trojan opens the gate and freezes. Then: 10-year siege (sepia flashback: ladder pushed off, battering ram «БОНК»), the plan,
// the horse assembled piece by piece, cutaway of the hollow hull, the best warriors climb in, fake retreat by sea, the «gift»,
// the drag into the city, night, warriors climb out, open the gates, Troy falls — and the final creepy horse face.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { makeHammer } from './armor_models.js';
import { TroyHUD } from './troy_hud.js';
import { V3, sm, metal, mk, beam, makeTextures, makeHorse, setHorseCut, setHorseEyes, setLadder, HB, makeWalls, WALL, makeCity, makeOutside,
  makeGreekHelm, makeRoundShield, makeSpear, makeTorch, makeLadder, makeRam, makeAmphora, makeStool, makeNightcap, hullR } from './troy_models.js';

export const DURATION = 35.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const CHK = QS.get('chk');

// ---------- key times (voice) ----------
export const T = {
  DART1: 0.2, DART2: 0.42, PULL: 0.56, WAKE: 1.42, YAWN: 1.62, STAND: 2.28, PUSH: 2.98, SEE: 3.36, HUGE: 3.7, WOOD: 4.42, HORSE: 4.9,
  CROWD: 5.2, TROY: 6.68,
  TEN: 6.96, YEARS: 7.38, GREEKS: 7.64, CAPTURE: 8.22, BUT: 8.96, WALLS: 9.3, RAM2: 9.62, NOT: 10.08,
  THEN: 10.76, IDEA: 11.5, CUNNING: 11.78, PLAN: 12.32,
  BUILD: 12.52, MADE: 13.04, HUGE2: 13.6, HOLLOW: 14.22, WOOD2: 14.74, HORSE2: 15.24,
  HIDE: 15.76, INSIDE: 16.1, BEST: 16.74, WARRIORS: 17.32,
  SELF: 18.0, PRETEND: 18.48, RETREAT: 18.86,
  TROJANS: 19.4, ENEMIES: 20.36, SURRENDER: 20.96, GIFT: 21.78, PRESENT: 22.2,
  WITHOUT: 22.6, DRAG: 23.58, WALLS2: 24.76,
  NIGHT: 25.28, SLEPT: 26.28, WARR2: 26.72, OUT: 27.06, OPEN: 28.06, GATES: 28.32, ARMY: 29.24,
  SO: 29.62, FELL: 30.42, NOT2: 30.66, SIEGE: 31.4, BUT2: 31.78, HUGE3: 32.18, CREEPY: 32.6, HORSE3: 33.02, END: 35.5,
};
const HS = 0.74;                 // character scale
const HZ0 = 11, HZ1 = -12;       // horse centre: at the gate (outside) / in the city square
const STOOL = V3(2.4, 0, -0.3);
const RAMX = 0, LADX = -11.1;

// ---------- shaders ----------
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, sepia: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, sepia; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec3 sp = vec3(l*1.08+0.04, l*0.92+0.02, l*0.7); c = mix(c, sp, sepia);
      vec2 d = vUv-0.5; c *= mix(1.0-vignette-sepia*0.25, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain+sepia*0.05);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera keys: [t, pos, target, fov, ease] ('whip' = fast move with blur, 'cut' = jump) ----------
const EYE = [0.62, 8.12, HZ0 - 3.5];
const CK = [
  // hook: the eye
  [0.0, [2.05, 8.2, HZ0 - 3.75], EYE, 30],
  [0.56, [2.15, 8.18, HZ0 - 3.8], EYE, 31],
  [1.38, [9.5, 3.4, 27], [0, 6.0, 5.5], 50, 'whip'],
  // inside the gate: the Trojan wakes up and opens the gate
  [1.42, [-1.9, 1.75, -5.8], [2.0, 0.95, -0.3], 46, 'cut'],
  [2.9, [-1.0, 1.85, -4.6], [2.1, 1.15, 0.2], 46],
  [3.36, [-0.5, 1.95, -3.8], [2.1, 1.4, 0.6], 48],
  [3.78, [4.6, 2.5, -4.4], [0.8, 4.2, HZ0 - 3.0], 56, 'whip'],
  [5.2, [4.9, 2.4, -5.0], [0.6, 4.8, HZ0 - 3.0], 58],
  // crowd + Troy (outside, crane up)
  [5.22, [7.0, 2.6, 8.6], [0, 3.6, 4.5], 50, 'cut'],
  [6.9, [14, 11, 24], [0, 5.5, 4], 52],
  // flashback: the siege (sepia)
  [6.96, [-8.5, 3.4, 18.5], [-3.5, 4.6, 3.0], 50, 'cut'],
  [7.9, [-4.8, 3.4, 13.4], [-0.6, 2.5, 3.0], 50],
  [8.95, [-4.4, 3.3, 12.8], [-0.4, 2.5, 3.0], 50],
  [9.1, [-6.2, 4.6, 15.2], [-10.6, 7.2, 3.8], 54, 'whip'],
  [9.5, [-6.0, 4.2, 15.0], [-10.8, 6.0, 4.8], 54],
  [9.58, [-4.2, 3.4, 12.8], [-0.4, 2.5, 3.0], 50, 'whip'],
  [10.72, [-5.0, 3.8, 14.0], [-1.6, 3.4, 3.0], 52],
  // the plan (commander at his tent)
  [10.78, [15.8, 2.1, 13.8], [12.0, 1.25, 17.4], 44, 'cut'],
  [12.45, [15.0, 1.9, 14.6], [12.0, 1.3, 17.4], 40],
  // the build (side view from +x)
  [12.52, [19, 6.0, 15.5], [0, 4.3, 10.6], 50, 'cut'],
  [14.15, [17.5, 5.8, 14.0], [0, 4.4, 10.6], 50],
  [14.4, [13.5, 5.6, 11.2], [-0.4, 4.7, 10.9], 44, 'whip'],
  [15.4, [13.0, 5.4, 11.1], [-0.4, 4.6, 10.9], 44],
  // warriors climb in
  [15.62, [10.5, 3.2, 17.2], [0.2, 3.0, 10.8], 46, 'whip'],
  [16.9, [10.0, 3.3, 16.6], [0.2, 3.1, 10.8], 46],
  [17.1, [5.2, 5.0, 11.4], [-0.6, 4.75, 11.0], 46, 'whip'],
  [17.7, [5.0, 5.0, 11.2], [-0.6, 4.75, 11.0], 46],
  // fake retreat (from the wall top, over the horse, to the sea)
  [17.74, [-3.6, 13.8, -0.4], [2.0, 3.5, 30], 50, 'cut'],
  [19.35, [-3.0, 13.2, 0.4], [3.5, 2.5, 52], 26],
  // the «gift» (morning)
  [19.42, [4.4, 2.0, 9.6], [-0.8, 2.4, 3.6], 52, 'cut'],
  [21.6, [4.7, 2.2, 10.2], [-0.6, 2.9, 3.6], 54],
  [21.95, [6.2, 6.2, 5.4], [0.6, 6.4, 8.8], 50, 'whip'],
  [22.55, [6.0, 6.1, 5.6], [0.6, 6.4, 8.8], 50],
  // the drag into the city
  [22.62, [-4.8, 5.0, 21.5], [0, 3.8, 8], 54, 'cut'],
  [23.6, [-4.5, 6.0, 18.5], [0, 3.8, 4], 54],
  [24.3, [-4.0, 13.5, 14.0], [0, 3.0, -4], 56],
  [24.95, [-2.8, 21.0, 5.0], [0, 2.0, -10], 56],
  // night in the city
  [25.1, [10.5, 4.4, -3.5], [0, 3.2, -11.5], 52, 'cut'],
  [25.86, [10.0, 4.6, -4.2], [0, 3.4, -11.5], 52],
  [26.05, [6.4, 5.2, -12.4], [-0.6, 4.9, -12.0], 44, 'whip'],
  [26.95, [6.1, 5.1, -12.2], [-0.6, 4.85, -12.0], 44],
  [27.1, [7.4, 2.4, -6.8], [0.2, 2.3, -11.6], 50, 'whip'],
  [28.02, [7.2, 2.3, -6.4], [0.5, 2.0, -10.5], 50],
  // the gates open from inside
  [28.06, [-3.6, 2.7, -9.0], [0.4, 4.0, 3.0], 52, 'cut'],
  [29.55, [-3.0, 2.4, -7.6], [0.2, 3.2, 3.0], 54],
  // Troy falls (outside, high)
  [29.62, [16, 15, 32], [0, 8.5, 0], 46, 'cut'],
  [31.72, [13.5, 13.0, 27.5], [0, 8.0, 0.5], 46],
  // the creepy horse face, pull back to the Trojan
  [31.8, [3.6, 8.4, HZ1 - 6.5], [0.25, 7.95, HZ1 - 3.6], 42, 'cut'],
  [33.2, [3.2, 8.3, HZ1 - 6.0], [0.25, 7.95, HZ1 - 3.6], 40],
  [34.6, [7.0, 3.2, HZ1 - 9.6], [0.8, 4.4, HZ1 - 2.8], 52],
  [35.5, [7.3, 3.1, HZ1 - 9.9], [0.8, 4.4, HZ1 - 2.8], 52],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camAt(t) {
  if (t <= CK[0][0]) return [CK[0][1], CK[0][2], CK[0][3]];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t < b[0]) { if (b[4] === 'cut') return [a[1], a[2], a[3]];
      const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u);
      return [a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  const l = CK[CK.length - 1]; return [l[1], l[2], l[3]];
}
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
const BEATS = [T.PULL, T.HUGE, T.CAPTURE, T.RAM2, T.WALLS + 0.7, T.IDEA, T.HUGE2, T.SURRENDER, T.GIFT, T.FELL + 0.55, T.CREEPY];
const bump = (t, t0, amp, f = 9, dec = 6) => (t < t0 ? 0 : Math.sin((t - t0) * f) * Math.exp(-(t - t0) * dec) * amp);
const tri = (x) => 1 - Math.abs(((x % 2) + 2) % 2 - 1); // 0..1 triangle wave

// scene phases
const isHook = (t) => t < T.TEN;
const isSiege = (t) => t >= T.TEN && t < T.THEN;
const isPlan = (t) => t >= T.THEN && t < T.BUILD;
const isBuild = (t) => t >= T.BUILD && t < 17.74;
const isRetreat = (t) => t >= 17.74 && t < T.TROJANS;
const isMorning = (t) => t >= T.TROJANS && t < 25.08;
const isNight = (t) => t >= 25.08;

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  makeTextures();
  const scene = new THREE.Scene();
  const skyTex = (stops) => canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, [1, 1]);
  const SKY = { dawn: skyTex([[0, '#4a72c8'], [0.45, '#a8b8e8'], [0.75, '#f6c0a0'], [1, '#ffe2b0']]), day: skyTex([[0, '#3a8ae0'], [0.55, '#9fd0f5'], [1, '#f2ecd8']]),
    night: skyTex([[0, '#070d24'], [0.6, '#16244e'], [1, '#2e3e6e']]) };
  scene.background = SKY.dawn; scene.fog = new THREE.Fog(0xf0d8c0, 60, 230);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.1, 600); const camPrev = cam.clone(); scene.add(cam);
  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xfff8ec, 0x8a7a5a, 1.1); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45; }
  const key = new THREE.DirectionalLight(0xfff0dc, 2.0); scene.add(key.target); key.castShadow = true; key.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 120 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04; scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8d8ff, 0.5); fill.position.set(-6, 4, 14); scene.add(fill); scene.add(fill.target);
  const torchL = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff9a40, 0, 14, 1.4); scene.add(l); return l; });
  // moon + stars (night)
  const moon = mk(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d8, fog: false, toneMapped: false }), scene, -60, 95, -260); moon.castShadow = false;
  const stars = new THREE.Points((() => { const g = new THREE.BufferGeometry(); const p = []; const r = rng(4); for (let i = 0; i < 700; i++) { const a = r() * Math.PI * 2, e = 0.15 + r() * 1.2; p.push(Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; })(),
    new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9, depthWrite: false })); scene.add(stars);

  // ---------- world ----------
  const walls = makeWalls(scene); const WP = walls.userData;
  const city = makeCity(scene);
  const outside = makeOutside(scene); const OP = outside.userData;
  const horse = makeHorse(); scene.add(horse); const HP = horse.userData.parts;
  const ladder = makeLadder(11.75); scene.add(ladder);
  const ram = makeRam(); scene.add(ram);
  const stool = makeStool(); stool.position.copy(STOOL); scene.add(stool);
  const amph = [0xc0643a, 0xa84a2a, 0xc87a3a, 0xb05a30].map((c) => { const a = makeAmphora(c); scene.add(a); return a; });
  const torchStands = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 5.2, 0, -6.5); scene.add(g); mk(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), sm(0x4a3a2a), g, 0, 1.1, 0); mk(new THREE.CylinderGeometry(0.22, 0.12, 0.3, 12), metal(0x4a4642, 0.5), g, 0, 2.3, 0);
    const fl = mk(new THREE.ConeGeometry(0.2, 0.6, 12), new THREE.MeshBasicMaterial({ color: 0xffa030, toneMapped: false }), g, 0, 2.7, 0); fl.castShadow = false; g.userData.flame = fl; return g; });
  // ---------- characters ----------
  const people = [];
  const mkC = (o, sc = HS) => { const c = new Char3D({ smooth: true, ...o }); scene.add(c.group); c.group.scale.setScalar(sc); people.push(c); return c; };
  const SK = ['#f2c49b', '#e8b48a', '#d8a078', '#f0c098'];
  const belt = (c, col = '#6a4426') => { const b = mk(new THREE.TorusGeometry(0.245, 0.03, 8, 32), sm(col), c.hips, 0, 0.08, 0); b.rotation.x = Math.PI / 2; b.scale.y = 0.76; };
  const tunic = (coat, skin, extra = {}) => ({ coat, pants: skin, skin, shoes: '#8a5a2a', sole: '#4a2f1f', coatLen: 0.34, hair: '#4a2a14', ...extra });
  const hero = mkC(tunic('#f4f0e6', '#f2c49b', { hair: '#6a3a1a' })); belt(hero, '#3a6ad8');
  { const cap = makeNightcap(); hero.head.add(cap); hero.hair.children.forEach((o, i) => { if (i > 0) o.visible = false; }); hero.nightcap = cap; }
  const trojans = [['#e8a838', 0, { mustache: '#3a2a1a' }], ['#7a4ab8', 1, {}], ['#3a9a8a', 2, { beard: '#4a2a14' }], ['#d85a3a', 3, {}], ['#4a7ad8', 1, { skirt: '#c84a8a', hair: '#2a1a0a' }], ['#f2e6c8', 2, { mustache: '#6a4a2a', hair: '#8a6a4a' }]]
    .map(([c, k, ex]) => { const ch = mkC(tunic(c, SK[k], ex)); belt(ch); return ch; });
  const defender = mkC(tunic('#3a5ab8', SK[1])); belt(defender); { const h = makeGreekHelm(0x2a5ad8, 0xb8bec8); defender.head.add(h); defender.hair.visible = false; }
  const greekLook = (c, crest, shield = true) => { belt(c, '#4a2a14'); const h = makeGreekHelm(crest); c.head.add(h); c.hair.visible = false; c.helm = h;
    const g = new THREE.Group(); g.scale.z = 0.76; const prof = [[0.13, 0.7], [0.262, 0.655], [0.276, 0.42], [0.29, 0.15], [0.305, -0.005]];
    const loop = [...prof, ...prof.map(([r, y], i) => [r - 0.014, i < 2 ? y - 0.014 : y]).reverse(), prof[0]].map(([r, y]) => new THREE.Vector2(r, y)); mk(new THREE.LatheGeometry(loop, 40), metal(0xc8903a, 0.35), g); c.spine.add(g);
    if (shield) { const s = makeRoundShield(); s.scale.setScalar(0.85); c.hands[1].add(s); s.position.set(0, -0.08, 0.17); s.rotation.x = 1.8; c.shield = s; } };
  const greeks = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const c = mkC(tunic('#c8402e', SK[i % 4], i % 3 === 0 ? { beard: '#3a2418' } : i % 3 === 1 ? { mustache: '#3a2418' } : {})); greekLook(c, 0xd8302a, i !== 1 && i !== 2); return c; });
  const elite = [0, 1, 2, 3, 4].map((i) => { const c = mkC(tunic('#a82a24', SK[(i + 1) % 4], i % 2 ? { beard: '#2a1a10' } : { mustache: '#2a1a10' })); greekLook(c, 0xf2c21f, false); return c; });
  const boss = mkC(tunic('#7a2a8a', SK[1], { beard: '#5a3a20', coatLen: 0.5 })); greekLook(boss, 0xf2c21f, false); boss.helm.scale.setScalar(1.08);
  // props in hands
  const torches = greeks.map((c) => { const tr = makeTorch(); c.hands[0].add(tr); tr.rotation.set(Math.PI, 0, 0); tr.position.set(0, -0.04, 0); tr.visible = false; return tr; });
  const spears = [3, 4, 5].map((i) => { const s = makeSpear(2.4); greeks[i].hands[0].add(s); s.rotation.set(Math.PI / 2, 0, 0); s.position.set(0, -0.05, 0.0); return s; });
  const hammers = elite.map((c) => { const h = makeHammer(); c.hands[0].add(h); h.rotation.set(Math.PI, 0, 0); h.scale.setScalar(1.4); return h; });
  const pole = mk(new THREE.CylinderGeometry(0.03, 0.03, 1, 8), sm(0x6a4a2a), scene); // defender's push-pole (scaled by beam)
  const poleFork = mk(new THREE.TorusGeometry(0.16, 0.025, 6, 14, Math.PI), metal(0x5a5650, 0.4), scene);
  const whiteFlag = new THREE.Group(); { mk(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), sm(0x6a4a2a), whiteFlag, 0, 0.5, 0); const fg = new THREE.PlaneGeometry(0.7, 0.45, 8, 2); fg.translate(0.35, 0, 0); const fm = mk(fg, sm(0xffffff, { side: THREE.DoubleSide }), whiteFlag, 0.02, 1.0, 0); whiteFlag.userData.cloth = fm; whiteFlag.userData.base = fg.attributes.position.array.slice(); }
  boss.hands[0].add(whiteFlag); whiteFlag.rotation.set(Math.PI, 0, 0); whiteFlag.position.set(0, -0.04, 0);
  const ropes = [0, 1, 2, 3, 4, 5, 6, 7].map(() => mk(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), sm(0xc8a46a, { roughness: 0.95 }), scene));
  for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // smooth back of the head: the default spiky cluster pokes out of the hair cap like thorns, keep only the top tuft and the fringe
  for (const p of people) p.hair.children.forEach((o, i) => { if (i > 0 && (o.position.z < -0.15 || Math.abs(o.position.x) > 0.2)) o.visible = false; });

  // ---------- plasticine look (people, except face, metal and transparent) ----------
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
  { const done = new Set(); const faces = new Set(people.map((p) => p.faceMesh));
    for (const p of people) p.group.traverse((o) => { if (!o.isMesh || faces.has(o)) return; for (const m of [].concat(o.material)) { if (done.has(m) || !m.isMeshStandardMaterial || m.transparent || m.emissive?.r > 0.1) continue; done.add(m);
      if (m.metalness > 0.4) { m.bumpMap = clayBump; m.bumpScale = 2.0; m.needsUpdate = true; continue; }
      if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = Math.max(m.roughness, 0.5); m.metalness = 0; m.needsUpdate = true; } }); }

  // ---------- particles (dust puffs, sparks/chips) ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 70; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.02, 0.1), sm(0xc89a5a), 240); chips.frustumCulled = false; scene.add(chips);
  const embers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false }), 80); embers.frustumCulled = false; scene.add(embers);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.55; composer.addPass(ao);
    // GTAO trap: hide sprites/transparent and the background texture during the AO pass (see README «Ловушка GTAO»)
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && (m.transparent || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); const bg = scene.background; scene.background = null; aoRender(...args); scene.background = bg; for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.25, 0.5, 0.92); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  renderer.localClippingEnabled = false;
  const hud = new TroyHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.quaternion.setFromEuler(eu.set(0, ry, 0)); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const face = (ch, f, t, ph = 0) => { if (f.eyes === 'open' && blink(t, ph)) f = { ...f, eyes: 'closed' }; ch.setFace({ brow: null, ...f }); };
  const tb = new THREE.Box3();
  const minYOf = (objs) => { let m = Infinity; for (const o of objs) { o.updateWorldMatrix(true, true); tb.setFromObject(o); m = Math.min(m, tb.min.y); } return m; };
  // put the lowest sole point on height y (feet never sink into the floor / float)
  const ground = (ch, y = 0) => { ch.group.updateMatrixWorld(true); ch.group.position.y += y + 0.003 - minYOf(ch.feet); };
  // seated: lowest point of pelvis/thighs on the seat
  const seatOn = (ch, y) => { ch.group.updateMatrixWorld(true); const hipM = ch.hips.children.find((o) => o.isMesh); ch.group.position.y += y + 0.004 - minYOf([hipM, ch.legs[0].children[0], ch.legs[1].children[0]]); };
  // lying on the back (face up), head toward angle a (radians around y): whole body bottom on the floor
  const lieDown = (ch, x, y, z, a, pose = {}) => { ch.pose(pose); ch.group.position.set(x, y + 0.5, z); ch.group.quaternion.setFromEuler(eu.set(-Math.PI / 2, a, 0, 'YXZ')); ch.group.updateMatrixWorld(true); tb.setFromObject(ch.group); ch.group.position.y += y + 0.004 - tb.min.y; };
  const SIT = { legR: [1.25, 0.08], legL: [1.25, 0.08], kneeR: 1.3, kneeL: 1.3, hipY: -0.32 };
  const handsMid = (ch) => { ch.group.updateMatrixWorld(true); const a = ch.hands[0].localToWorld(V3(0, -0.04, 0)), b = ch.hands[1].localToWorld(V3(0, -0.04, 0)); return a.add(b).multiplyScalar(0.5); };
  // climbing pose (ph advances 1 per rung)
  const climbPose = (ph) => { const s = Math.sin(ph * Math.PI); return { armR: [2.6 + 0.35 * s, 0.1, 0], armL: [2.6 - 0.35 * s, 0.1, 0], elbowR: 0.5 - 0.3 * s, elbowL: 0.5 + 0.3 * s, legR: [0.9 + 0.5 * s, 0.05], legL: [0.9 - 0.5 * s, 0.05], kneeR: 1.2 + 0.5 * s, kneeL: 1.2 - 0.5 * s, spine: [0.1, 0, 0], head: [-0.25, 0, 0] }; };
  const sneakPose = (ph) => { const w = walkPose(ph, 0.35); return { ...w, spine: [0.35, 0, 0], hipY: -0.12, kneeR: w.kneeR + 0.35, kneeL: w.kneeL + 0.35, armR: [0.9, 0.5, 0], elbowR: 1.6, armL: [0.9, 0.5, 0], elbowL: 1.6, head: [-0.3, 0, 0] }; };
  const cheerPose = (t, i) => { const j = Math.abs(Math.sin(t * 6.5 + i)); return { p: { armR: [2.8, 0.45, 0], armL: [2.8, 0.45, 0], elbowR: 0.25, elbowL: 0.25, legR: [0.25 * j, 0.1], legL: [0.25 * j, 0.1], kneeR: 0.45 * j, kneeL: 0.45 * j }, y: j * 0.18 }; };

  // ---------- horse state ----------
  const horseZ = (t) => (t < 22.85 ? HZ0 : t < 25.0 ? lerp(HZ0, HZ1, smoother(seg(t, 22.85, 25.0))) : HZ1);
  // build progress per part (0 hidden … 1 done)
  const buildK = (t, t0, d = 0.32) => (t < T.TEN ? 1 : t < T.BUILD ? 0 : easeOutBack(seg(t, t0, t0 + d), 1.6));
  const cutOn = (t) => (t > T.HOLLOW && t < 15.0) || (t > 16.95 && t < 17.74) || (t > 26.05 && t < 26.98);
  function horseUpdate(t) {
    const vis = t < T.TEN || t >= T.BUILD; horse.visible = vis; if (!vis) return;
    const z = horseZ(t); horse.position.set(0, 0, z);
    // wheels roll while dragged
    HP.wheels.forEach((w) => (w.rotation.x = -(HZ0 - z) / 0.62));
    // assembly: platform → legs → hull → neck/head → mane/tail; parts drop in from above with a squash
    const parts = [[HP.platform, 12.6], ...HP.legs.map((l, i) => [l, 12.86 + i * 0.07]), [HP.full, 13.3, 0.42], [HP.neck, 13.72], [HP.head, 13.86], [HP.mane, 14.0], [HP.tail, 14.06]];
    for (const [o, t0, d] of parts) { const k = buildK(t, t0, d || 0.3); o.visible = k > 0.001; if (!o.userData.base) o.userData.base = o.position.clone(); o.position.copy(o.userData.base); if (k < 1) o.position.y += (1 - clamp(k)) * 4; const s = 0.4 + 0.6 * clamp(k * 1.5); o.scale.set(1, 1, 1); if (k < 1) o.scale.set(s, s, s); }
    HP.neck.parent.children.filter((o) => o.geometry?.type === 'SphereGeometry' && o.position.distanceTo(HP.neckTop) < 0.01).forEach((o) => (o.visible = HP.neck.visible));
    // cutaway
    const fullVis = HP.full.visible; const cut = cutOn(t) && fullVis; setHorseCut(horse, cut); HP.full.visible = fullVis && !cut; if (!cut) HP.legs.forEach((l, i) => (l.visible = buildK(t, 12.86 + i * 0.07) > 0.001));
    // eyes: hidden until painted (build), creepy moves
    const painted = t < T.TEN || t > 15.0; HP.eyes.forEach((e) => { e.eg.visible = painted && HP.head.visible; e.eg.scale.setScalar(t > 15.0 && t < 15.3 ? easeOutBack(seg(t, 15.0, 15.25), 2) + 0.001 : 1); });
    let dx = 0.5, dy = 0, lid = 0, brow = 0;
    if (t < T.PULL) { dx = t < T.DART1 ? 0.7 : t < T.DART2 ? -0.85 : 0.0; dy = t < T.DART1 ? 0 : t < T.DART2 ? 0.25 : 0; lid = t > 0.47 && t < 0.53 ? 2 : 0; brow = 0.25; }
    else if (t < T.TEN) { dx = 0.6 * Math.sin(t * 1.3); dy = -0.4; lid = t > 4.6 ? 1 : 0; brow = 0.2; }
    else if (t < 25) { dx = Math.sin(t * 0.9) * 0.6; dy = Math.sin(t * 0.7) * 0.3; lid = t > 19.4 && t < 22.6 ? 1 : 0; brow = 0.15; if (blink(t, 1.1)) lid = 2; }
    else if (t < T.BUT2) { dx = 0.2; dy = -0.6; lid = 1; brow = 0.2; }
    else { const u = t - T.BUT2; dx = t < T.CREEPY ? 0.8 : t < 33.0 ? Math.cos(u * 9) * 0.9 : -0.6; dy = t < T.CREEPY ? 0 : t < 33.0 ? Math.sin(u * 9) * 0.8 : -0.85; lid = t > 33.0 ? 1 : 0; brow = t > T.CREEPY ? 0.35 : 0.1; }
    setHorseEyes(horse, dx, dy, lid, brow);
    if (t > 34.6 && t < 34.95) HP.eyes.forEach((e) => { if (e.s > 0) { e.lidF.visible = true; e.lid.visible = false; } });
    // hatch + rope ladder
    let hk = 0, lk = 0; if (t > 15.4 && t < 17.45) { hk = Math.min(smooth(seg(t, 15.4, 15.6)), 1 - smooth(seg(t, 17.3, 17.5))); lk = Math.min(smooth(seg(t, 15.5, 15.68)), 1 - smooth(seg(t, 17.12, 17.3))); }
    if (t > 26.98) { hk = smooth(seg(t, 26.98, 27.14)); lk = smooth(seg(t, 27.06, 27.24)); }
    HP.hatch.rotation.x = hk * 1.75; setLadder(horse, lk); HP.ladder.rotation.x = Math.sin(t * 3) * 0.03 * lk;
    // gift bow, ribbon, tag
    const gift = t > T.GIFT - 0.2 && t >= T.TROJANS; HP.bow.visible = gift && !cut; HP.tag.visible = t > T.PRESENT - 0.15 && t >= T.TROJANS;
    HP.bow.position.y = HB.BY + hullR(1.3) - 0.02 + (t < T.GIFT + 0.15 ? (1 - easeIn(seg(t, T.GIFT - 0.2, T.GIFT + 0.15))) * 5 : 0); HP.bow.scale.setScalar(t < T.GIFT + 0.35 && t > T.GIFT + 0.15 ? 1 + bump(t, T.GIFT + 0.15, 0.25, 22, 8) : 1);
    HP.band.forEach((b) => { b.visible = t > T.GIFT + 0.1 && t >= T.TROJANS && !(cut && b.userData.side > 0); b.scale.set(1, 1, 3.0 * clamp(seg(t, T.GIFT + 0.1, T.GIFT + 0.3) + 0.01)); });
    HP.tag.rotation.z = Math.sin(t * 2.2) * 0.06 + bump(t, T.PRESENT - 0.15, 0.3, 10, 3);
    HP.tag.scale.setScalar(easeOutBack(seg(t, T.PRESENT - 0.15, T.PRESENT + 0.15), 2) + 0.001);
    // horse wobble while dragged and when stopping (soldiers inside!)
    const drag = t > 22.85 && t < 25.3; horse.rotation.z = drag ? Math.sin(t * 9) * 0.008 : 0; horse.rotation.x = bump(t, 25.0, 0.03, 9, 4);
  }

  // ---------- gate + flags + plaque ----------
  function gateUpdate(t) {
    let k = 0;
    if (t < T.TEN) k = easeOut(seg(t, 3.08, 3.75));
    else if (t < T.TROJANS) k = 0;
    else if (t < 25.08) k = 1;
    else k = easeOut(seg(t, T.OPEN + 0.05, T.OPEN + 0.7));
    // ram hits make the closed leaves shudder
    const sh = isSiege(t) ? bump(t, T.CAPTURE, 0.03, 30, 7) + bump(t, T.RAM2, 0.035, 30, 7) : 0;
    WP.doors.forEach((d, i) => { const s = i === 0 ? -1 : 1; d.rotation.y = s * (Math.PI / 2 * 0.97 * k + sh); });
    // flags: Trojan until the fall, Greek hoisted at «так Троя и пала»
    for (const f of WP.flags) { const greek = f.key === 'greek'; if (greek) { const u = seg(t, T.SO + 0.15, T.FELL - 0.05); f.cl.visible = t > T.SO + 0.1; f.cl.position.y = lerp(14.6, 17.4, easeOut(u)); }
      else { const u = seg(t, T.SO, T.SO + 0.45); f.cl.visible = t < T.SO + 0.5; f.cl.position.y = lerp(17.4, 14.6, easeIn(u)); } }
    WP.waveFlags(t);
    // plaque «ТРОЯ» falls at «пала»
    const pl = WP.plaque; pl.position.copy(WP.plaque0); pl.rotation.set(0, 0, 0);
    if (t > T.FELL - 0.1 && t >= T.SO) { const u = seg(t, T.FELL - 0.1, T.FELL + 0.45); const y = lerp(WP.plaque0.y, 0.08 + 0.5, easeIn(u)); pl.position.set(0.3 * u, y, WP.plaque0.z + 1.6 * u); pl.rotation.set(-Math.PI / 2 * easeIn(u), 0, 0.12 * u);
      if (u >= 1) { pl.position.y = 0.09 + Math.abs(bump(t, T.FELL + 0.45, 0.25, 18, 9)); pl.rotation.set(-Math.PI / 2, 0, 0.12); } }
  }

  // ---------- the hero (Trojan in a nightcap) ----------
  function heroUpdate(t) {
    const H = hero; H.group.visible = false; let p = {}, f = { eyes: 'open', mouth: 'smile' }, x = STOOL.x, z = STOOL.z, ry = Math.PI, sit = false, yb = 0;
    if (t < T.TEN) {
      H.group.visible = t > 1.0;
      if (t < T.STAND) { sit = true; const yawn = seg(t, T.YAWN, T.YAWN + 0.6); p = { ...SIT, armR: [0.5, 0.25, 0], elbowR: 1.4, armL: [0.5, 0.25, 0], elbowL: 1.4, spine: [0.3, 0, 0.12], head: [0.4, 0.1, 0.25] }; f = { eyes: 'closed', mouth: 'o' };
        if (t > T.YAWN) { const k = Math.sin(Math.PI * clamp(yawn * 1.1)); p = mixPose(p, { ...SIT, armR: [2.9, 0.5, 0], elbowR: 0.6, armL: [2.9, 0.5, 0], elbowL: 0.6, spine: [-0.15, 0, 0], head: [-0.35, 0, 0] }, k); f = k > 0.3 ? { eyes: 'squeeze', mouth: 'scream' } : { eyes: 'half', mouth: 'o' }; if (yawn >= 1) f = { eyes: 'half', mouth: 'flat' }; } }
      else if (t < 2.95) { const u = smooth(seg(t, T.STAND, T.STAND + 0.3)); p = mixPose({ ...SIT, spine: [0.2, 0, 0] }, {}, u); sit = u < 0.5; ry = lerp(Math.PI, 0, smooth(seg(t, 2.42, 2.78)));
        if (t > 2.6) { const w = seg(t, 2.6, 2.95); z = lerp(STOOL.z, 0.32, smooth(w)); p = walkPose(w * 5, 0.35); } f = { eyes: 'half', mouth: 'flat' }; }
      else { z = 0.32 + 0.45 * smooth(seg(t, 3.2, 3.6)); ry = 0;
        const push = smooth(seg(t, 2.95, 3.12)) * (1 - smooth(seg(t, 3.4, 3.6)));
        p = mixPose({}, { armR: [1.45, 0.25, 0], elbowR: 0.3, armL: [1.45, 0.25, 0], elbowL: 0.3, spine: [0.2, 0, 0] }, push); f = { eyes: 'half', mouth: 'flat' };
        if (t > T.SEE) { p.head = [-0.55 * smooth(seg(t, T.SEE, T.SEE + 0.3)), 0, 0]; f = { eyes: 'open', mouth: 'flat', brow: 'up' }; }
        if (t > T.HUGE) { const j = Math.sin(Math.PI * clamp((t - T.HUGE) / 0.45)); yb = j * 0.25; z -= 0.25 * smooth(seg(t, T.HUGE, T.HUGE + 0.4)); p = { armR: [2.4, 1.1, 0], elbowR: 0.4, armL: [2.4, 1.1, 0], elbowL: 0.4, head: [-0.6, 0, 0], legR: [0.3 * j, 0.15], legL: [0.1, 0.15], kneeR: 0.5 * j };
          f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; if (t > T.HUGE + 0.5) { p = { armR: [0.3, 0.35, 0], elbowR: 0.2, armL: [0.3, 0.35, 0], elbowL: 0.2, head: [-0.62, 0, 0], spine: [-0.08, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
        if (t > T.CROWD) { p = { armR: [0.3, 0.35, 0], elbowR: 0.2, armL: [0.3, 0.35, 0], elbowL: 0.2, head: [-0.5, 0.3 * Math.sin(t * 1.5), 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
      x = STOOL.x;
    } else if (isMorning(t)) {
      H.group.visible = true;
      if (t < 22.7) { x = 2.9; z = 5.4; ry = 0.6; p = { armR: [0.4, 0.3, 0], elbowR: 0.6, armL: [0.4, 0.3, 0], elbowL: 0.6, head: [-0.45, 0, 0] }; f = { eyes: 'open', mouth: 'smile' };
        if (t > T.SURRENDER) { const c = cheerPose(t, 0.5); p = c.p; yb = c.y; f = { eyes: 'happy', mouth: 'grin' }; }
        if (t > T.GIFT) { p = { armR: [0.6, 0.5, 0], elbowR: 1.0, armL: [0.6, 0.5, 0], elbowL: 1.0, head: [-0.5, 0.2, 0] }; yb = 0; f = { eyes: 'happy', mouth: 'grin' }; } }
      else return pullerUpdate(H, t, 6);
    } else if (isNight(t) && t < T.BUT2) {
      H.group.visible = true; lieDown(H, 4.0, 0, -4.2, Math.PI * 0.5, { armR: [1.2, 0.3, 0], elbowR: 1.6, armL: [0.4, 0.6, 0], elbowL: 0.5, legR: [0.2, 0.1], legL: [0, 0.15], kneeR: 0.4, head: [0.1, 0.4, 0] });
      H.setFace({ eyes: 'closed', mouth: 'o', brow: null }); return;
    } else if (t >= T.BUT2) {
      H.group.visible = true; x = 2.3; z = HZ1 - 4.6; ry = -0.35; p = { armR: [0.2, 0.3, 0], elbowR: 0.3, armL: [0.2, 0.3, 0], elbowL: 0.3, head: [-0.6, 0.25, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (t > 33.6) { const k = smooth(seg(t, 33.6, 34.0)); p = mixPose(p, { armR: [1.4, 0.0, 0], elbowR: 2.3, armL: [0.2, 0.3, 0], elbowL: 0.3, head: [-0.5, 0.2, 0.15] }, k); f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
    }
    if (!H.group.visible) return;
    place(H, x, 0, z, ry); H.pose(p); if (sit) seatOn(H, STOOL.y + 0.505); else { ground(H, 0); H.group.position.y += yb; }
    face(H, f, t, 0.2);
  }
  // pullers: two ropes from the front ring; k = slot (0..6)
  function pullerUpdate(ch, t, k) {
    const z = horseZ(t), ring = V3(0, 0.9, z - 3.86); const side = k % 2 ? 1 : -1, j = Math.floor(k / 2);
    const px = side * (0.95 + j * 0.12), pz = ring.z - 1.5 - j * 1.35; const moving = t > 22.85 && t < 25.0; const sp = moving ? (HZ0 - HZ1) / 2.15 : 0;
    place(ch, px, 0, pz, Math.PI); const lean = t > 22.62 ? 0.35 : 0.1; const ph = (HZ0 - z) * 1.6 + k;
    const w = moving ? walkPose(ph, 0.6, 1) : {}; ch.pose({ ...w, armR: [0.75, 0.05, 0], elbowR: 0.35, armL: [0.75, 0.05, 0], elbowL: 0.35, spine: [lean, 0, 0], head: [-0.2, 0, 0] });
    ground(ch, 0); face(ch, { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }, t, k);
    return { side, j, hand: handsMid(ch) };
  }

  // ---------- Trojans ----------
  const CROWD = [[-2.5, 4.5], [-0.9, 5.6], [0.7, 4.2], [-1.6, 2.6], [-2.9, 3.4], [1.7, 6.3]];
  const SLEEP = [[-3.8, -10.0, 0.3], [4.2, -13.6, Math.PI * 0.6], [-3.6, -15.0, -0.4], [4.4, -9.0, 0.2], [-3.4, -6.6, -1.3], [-5.6, -8.6, 0.9]];
  function trojansUpdate(t) {
    const ropeEnds = [[], []]; let ropeHero = null;
    trojans.forEach((c, i) => { c.group.visible = false;
      if (t >= T.CROWD && t < T.TEN) { c.group.visible = true; const [tx, tz] = CROWD[i]; const t0 = T.CROWD + i * 0.12; const u = seg(t, t0, t0 + 1.0); const x = lerp(tx * 0.8, tx, u), z = lerp(-5.5 - i * 0.6, tz, smooth(u)); const ry = lerp(0, Math.atan2(-tx, HZ0 - tz) * 0.5, u);
        place(c, x, 0, z, ry); const p = u < 1 ? walkPose(t * 11 + i, 0.5) : { armR: [0.3, 0.3, 0], elbowR: 0.4, armL: [0.3, 0.3, 0], elbowL: 0.4, head: [-0.5, 0.25 * Math.sin(t * 1.3 + i), 0] }; if (u >= 1) p.head = [-0.5, 0.2 * Math.sin(t * 1.3 + i), 0];
        c.pose(p); ground(c, 0); face(c, u < 1 ? { eyes: 'open', mouth: 'smile' } : { eyes: 'wide', mouth: 'o', brow: 'up' }, t, i); }
      else if (isMorning(t) && t < 22.7) { c.group.visible = true; const [tx, tz] = CROWD[i]; place(c, tx, 0, tz + 0.4, Math.atan2(-tx, HZ0 - tz) * 0.5 + 0.5); let p = { armR: [0.3, 0.3, 0], elbowR: 0.4, armL: [0.3, 0.3, 0], elbowL: 0.4, head: [-0.45, 0.2 * Math.sin(t + i), 0] }; let yb = 0; let f = { eyes: 'open', mouth: 'o', brow: 'up' };
        if (t > T.ENEMIES) f = { eyes: 'open', mouth: 'smile' };
        if (t > T.SURRENDER) { const ch = cheerPose(t, i); p = ch.p; yb = ch.y; f = { eyes: 'happy', mouth: 'grin' }; }
        c.pose(p); ground(c, 0); c.group.position.y += yb; face(c, f, t, i); }
      else if (isMorning(t)) { c.group.visible = true; const r = pullerUpdate(c, t, i); ropeEnds[r.side > 0 ? 1 : 0][r.j] = r.hand; }
      else if (isNight(t) && t < T.SO) { c.group.visible = true; const [x, z, a] = SLEEP[i]; lieDown(c, x, 0, z, a, { armR: [0.3 + 0.2 * (i % 2), 0.5, 0], elbowR: 0.5, armL: [1.4, 0.2, 0], elbowL: 1.8, legR: [0.15 * (i % 3), 0.12], legL: [0, 0.1], kneeL: 0.3 * (i % 2), head: [0.15, 0.3 * (i % 2 ? 1 : -1), 0] });
        c.setFace({ eyes: 'closed', mouth: i % 2 ? 'o' : 'wavy', brow: null }); } });
    if (isMorning(t) && t >= 22.7) { const r = pullerUpdate(hero, t, 6); ropeEnds[1][3] = r.hand; ropeHero = r; }
    // ropes: ring → each puller's hands, per side
    ropes.forEach((r) => (r.visible = false));
    if (isMorning(t) && t >= 22.7) { const z = horseZ(t); const ring = V3(0, 0.9, z - 3.86); let n = 0;
      for (const s of [0, 1]) { let a = ring.clone(); for (const h of ropeEnds[s]) { if (!h) continue; const rp = ropes[n++]; rp.visible = true; beam(rp, a, h); a = h; } } }
  }

  // ---------- siege (sepia flashback) ----------
  const LAD_FOOT = V3(LADX, 0, 4.8), LAD_L = 11.75, LAD_TH0 = -Math.asin(3.23 / LAD_L);
  const ladderTheta = (t) => (t < T.WALLS ? LAD_TH0 : t < 10.2 ? lerp(LAD_TH0, Math.PI / 2, easeIn(seg(t, T.WALLS, 10.2))) : Math.PI / 2 - Math.abs(bump(t, 10.2, 0.06, 20, 8)));
  const ramZ = (t) => { // ram centre z: run → hit (door at z 1.3 + ram nose 2.06) → bounce → run again → hit → stagger
    const HIT = 3.38; if (t < T.CAPTURE) return lerp(9.5, HIT, easeIn(seg(t, 7.2, T.CAPTURE))); if (t < 8.6) return lerp(HIT, 5.2, easeOut(seg(t, T.CAPTURE, 8.6)));
    if (t < 9.15) return lerp(5.2, 7.6, smooth(seg(t, 8.6, 9.15))); if (t < T.RAM2) return lerp(7.6, HIT, easeIn(seg(t, 9.15, T.RAM2))); return lerp(HIT, 5.0, easeOut(seg(t, T.RAM2, 10.0))); };
  function siegeUpdate(t) {
    const on = isSiege(t); ladder.visible = ram.visible = pole.visible = poleFork.visible = defender.group.visible = on; if (!on) return;
    // ladder
    const th = ladderTheta(t); ladder.position.copy(LAD_FOOT); ladder.quaternion.setFromEuler(eu.set(th, 0, 0)); if (th > 1.4) ladder.position.y = 0.07;
    // climber (greeks[0]) on the ladder, falls off backwards when it is pushed
    const g0 = greeks[0]; g0.group.visible = true;
    if (t < T.WALLS + 0.15) { const u = lerp(0.04, 0.6, seg(t, T.TEN, T.WALLS)); const pt = V3(0, u * LAD_L, 0.34).applyQuaternion(ladder.quaternion).add(ladder.position);
      g0.group.position.copy(pt); g0.group.quaternion.setFromEuler(eu.set(th, Math.PI, 0, 'XYZ')); g0.pose(climbPose(u * 20)); face(g0, { eyes: 'open', mouth: 'grin', brow: 'angry' }, t);
      if (t > T.WALLS) face(g0, { eyes: 'wide', mouth: 'scream', brow: 'up' }, t); }
    else if (t < 10.05) { const u = seg(t, T.WALLS + 0.15, 10.05); const a = V3(0, 0.6 * LAD_L, 0.34).applyQuaternion(new THREE.Quaternion().setFromEuler(eu.set(ladderTheta(T.WALLS + 0.15), 0, 0))).add(LAD_FOOT);
      const b = V3(LADX - 1.5, 0.4, 11.5); const pt = V3().lerpVectors(a, b, u); pt.y = lerp(a.y, b.y, easeIn(u)) + Math.sin(Math.PI * u) * 1.5; g0.group.position.copy(pt);
      g0.group.quaternion.setFromEuler(eu.set(-u * 2.2, Math.PI, u * 0.8, 'YXZ')); g0.pose({ armR: [2.7, 1.0, 0], armL: [2.7, 1.0, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.6, 0.3], legL: [-0.2, 0.3], kneeR: 0.6 }); face(g0, { eyes: 'wide', mouth: 'scream', brow: 'up' }, t); }
    else { lieDown(g0, LADX - 1.6, 0, 11.6, Math.PI, { armR: [0.4, 1.2, 0], armL: [0.4, 1.2, 0], legR: [0.1, 0.25], legL: [0.1, 0.25] }); g0.setFace({ eyes: 'dizzy', mouth: 'wavy', brow: null }); }
    // defender on the wall pushes the ladder with a forked pole through the crenel
    { const d = defender; const D = V3(LADX, WALL.H, 0.15); place(d, D.x, D.y, D.z, 0); const top = V3(0, LAD_L, 0.0).applyQuaternion(ladder.quaternion).add(ladder.position);
      const push = t > T.WALLS - 0.35 && t < T.WALLS + 0.5; const k = push ? Math.sin(Math.PI * seg(t, T.WALLS - 0.35, T.WALLS + 0.5)) : 0;
      d.pose({ armR: [0.75 + 0.25 * k, 0.15, 0], elbowR: 0.5 - 0.3 * k, armL: [0.75 + 0.25 * k, -0.05, 0], elbowL: 0.6 - 0.3 * k, spine: [0.15 + 0.2 * k, 0, 0], legR: [0.25 * k, 0.05], kneeR: 0.2 * k }); ground(d, WALL.H);
      face(d, t > T.WALLS + 0.3 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'open', mouth: 'grin', brow: 'angry' }, t, 0.5);
      const h = handsMid(d); const tip = t < T.WALLS + 0.25 ? V3(LADX, Math.min(top.y, WALL.H + 0.25), Math.max(top.z, 1.6)) : V3().lerpVectors(h, V3(LADX, WALL.H + 0.4, 2.3), 0.9);
      const dir = V3().subVectors(tip, h).normalize(); const a = h.clone().addScaledVector(dir, -0.18); beam(pole, a, tip, 1); poleFork.position.copy(tip); poleFork.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); }
    // battering ram carried by greeks[1], greeks[2]
    const rz = ramZ(t); ram.position.set(RAMX, 1.0, rz); ram.rotation.set(0, 0, 0);
    const stag = t > T.NOT - 0.1;
    [greeks[1], greeks[2]].forEach((c, i) => { c.group.visible = true; const s = i ? 1 : -1; const cz = rz + (i ? -0.6 : 0.7);
      if (!stag) { place(c, RAMX + s * 0.56, 0, cz, Math.PI); const run = t < T.CAPTURE || (t > 9.15 && t < T.RAM2); const w = run ? walkPose(rz * 4 + i, 0.55, 0.6) : {};
        c.pose({ ...w, armR: [0.85, s > 0 ? -0.35 : 0.35, 0], elbowR: 0.5, armL: [0.85, s > 0 ? -0.35 : 0.35, 0], elbowL: 0.5, spine: [0.15, 0, 0] }); ground(c, 0);
        const hit = (t > T.CAPTURE && t < T.CAPTURE + 0.45) || (t > T.RAM2 && t < T.RAM2 + 0.45); face(c, hit ? { eyes: 'squeeze', mouth: 'wavy' } : { eyes: 'open', mouth: 'grin', brow: 'angry' }, t, i); }
      else { lieDown(c, RAMX + s * 1.3, 0, rz + (i ? -1.0 : 1.1), s * 0.4 + Math.PI, { armR: [0.6, 1.0, 0], armL: [0.6, 1.0, 0], legR: [0.2, 0.2], legL: [0, 0.2] }); c.setFace({ eyes: 'dizzy', mouth: 'wavy', brow: null }); } });
    if (stag) { ram.position.set(RAMX, 0.25, ramZ(T.NOT - 0.1)); ram.rotation.set(0, 0.25, 0); }
    // spearman shaking his spear, shieldbearer
    { const c = greeks[3]; c.group.visible = true; place(c, -4.5, 0, 6.5, Math.PI + 0.3); const k = Math.sin(t * 9); c.pose({ armR: [2.2 + 0.25 * k, 0.3, 0], elbowR: 0.5, armL: [0.9, 0.2, 0], elbowL: 1.2 }); ground(c, 0); face(c, { eyes: 'open', mouth: 'scream', brow: 'angry' }, t, 3); }
    [[5, -2.4, 7.2, 0.2], [6, 2.2, 7.6, -0.25], [7, 2.9, 9.9, -0.1]].forEach(([i, x, z, r]) => { const c = greeks[i]; if (!c) return; c.group.visible = true; place(c, x, 0, z, Math.PI + r); const k = Math.sin(t * 8 + i);
      c.pose({ armR: [2.3 + 0.3 * k, 0.35, 0], elbowR: 0.4, armL: [0.9, 0.2, 0], elbowL: 1.2, ...walkPose(t * 5 + i, 0.15) }); ground(c, 0); face(c, { eyes: 'open', mouth: 'scream', brow: 'angry' }, t, i); });
    { const c = greeks[4]; c.group.visible = true; place(c, 5.5, 0, 10.5, Math.PI - 0.35); const k = Math.sin(t * 7 + 1); c.pose({ armR: [2.4 + 0.2 * k, 0.4, 0], elbowR: 0.4, armL: [0.9, 0.2, 0], elbowL: 1.2, ...walkPose(t * 6, 0.2) }); ground(c, 0); face(c, { eyes: 'open', mouth: 'grin', brow: 'angry' }, t, 4); }
  }

  // ---------- plan / build / climb-in (greeks: boss + elite) ----------
  const CLIMB0 = 15.6, CLIMBD = 0.22;
  function greeksUpdate(t) {
    boss.group.visible = false; elite.forEach((c) => (c.group.visible = false)); whiteFlag.visible = false; hammers.forEach((h) => (h.visible = false));
    torches.forEach((tr) => (tr.visible = false)); spears.forEach((s) => (s.visible = isSiege(t)));
    for (const g of greeks) if (!isSiege(t)) g.group.visible = false; else if (![0, 1, 2, 3, 4, 5, 6, 7].includes(greeks.indexOf(g))) g.group.visible = false;
    if (isPlan(t)) { const c = boss; c.group.visible = true; place(c, 12, 0, 17.4, 2.35); let p = { armR: [1.25, 0.35, 0], elbowR: 2.35, armL: [0.6, 0.6, 0], elbowL: 1.9, head: [-0.15, 0.1, 0.2], spine: [0.05, 0, 0] }; let f = { eyes: 'half', mouth: 'wavy', brow: 'worried' };
      if (t > T.IDEA) { const k = smooth(seg(t, T.IDEA, T.IDEA + 0.2)); p = mixPose(p, { armR: [2.7, 0.25, 0], elbowR: 0.15, armL: [0.3, 0.3, 0], elbowL: 0.3, head: [-0.2, 0, 0], spine: [-0.05, 0, 0] }, k); f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      if (t > T.PLAN - 0.2) { const k = smooth(seg(t, T.PLAN - 0.2, T.PLAN + 0.1)); p = mixPose(p, { armR: [1.3, 0.25, 0], elbowR: 0.5, armL: [1.3, 0.25, 0], elbowL: 0.5, head: [0.15, 0, 0] }, k); f = { eyes: 'happy', mouth: 'grin' }; }
      c.pose(p); ground(c, 0); face(c, f, t); return; }
    if (isBuild(t)) {
      // boss supervises
      { const c = boss; c.group.visible = t < 17.74; place(c, 5.2, 0, 16.0, -2.2); const k = Math.sin(t * 5); c.pose(t < CLIMB0 ? { armR: [1.5, 0.1 + 0.1 * k, 0], elbowR: 0.1, armL: [0.2, 0.3, 0], elbowL: 0.6, head: [-0.2, 0, 0] } : { armR: [1.8 + 0.4 * k, 0.6, 0], elbowR: 0.5, armL: [0.2, 0.3, 0], elbowL: 0.6, head: [-0.1, 0.3, 0] }); ground(c, 0); face(c, { eyes: 'open', mouth: 'grin' }, t, 2); }
      const SPOT = [[2.6, HZ0 - 0.9, -Math.PI / 2], [2.6, HZ0 + 1.4, -Math.PI / 2], [3.4, HZ0 - 2.4, -Math.PI / 2], [-2.5, HZ0 + 1.0, Math.PI / 2], [-2.5, HZ0 - 1.0, Math.PI / 2]];
      elite.forEach((c, i) => { const ti = CLIMB0 + i * CLIMBD; const climbEnd = ti + 0.62; c.group.visible = true;
        if (t < ti - 0.5) { // hammering
          const [x, z, ry] = SPOT[i]; place(c, x, 0, z, ry); hammers[i].visible = true; const ph = ((t - 12.55) * 4 + i * 0.37) % 1; const up = ph < 0.6 ? smooth(ph / 0.6) : 1 - easeIn((ph - 0.6) / 0.4);
          c.pose({ armR: [0.7 + 1.7 * up, 0.15, 0], elbowR: 0.3 + 0.9 * up, armL: [0.5, 0.3, 0], elbowL: 0.6, spine: [0.25, 0, 0], legR: [0.25, 0.05], kneeR: 0.25, head: [0.2, 0, 0] }); ground(c, 0); face(c, { eyes: up < 0.15 ? 'squeeze' : 'open', mouth: 'grin', brow: 'angry' }, t, i); return; }
        if (t < ti) { const u = seg(t, ti - 0.5, ti); const [x0, z0] = SPOT[i]; const x = lerp(x0 > 0 ? x0 : -x0 + 0.6, 2.1, u), z = lerp(z0, HZ0 + 0.25, u); place(c, x, 0, z, -Math.PI / 2); c.pose(walkPose(t * 14 + i, 0.55, 0.6)); ground(c, 0); face(c, { eyes: 'open', mouth: 'grin' }, t, i); return; }
        if (t < ti + 0.18) { const u = seg(t, ti, ti + 0.18); place(c, lerp(2.1, 0.0, u), 0, HZ0 + 0.25, lerp(-Math.PI / 2, Math.PI, u)); c.pose({ legR: [0.8, 0.1], legL: [0.3, 0.1], kneeR: 1.0, kneeL: 0.6, armR: [1.8, 0.3, 0], armL: [1.8, 0.3, 0] }); ground(c, 0); c.group.position.y += lerp(0, HB.PL, u) + Math.sin(Math.PI * u) * 0.5; face(c, { eyes: 'open', mouth: 'grin' }, t, i); return; }
        if (t < climbEnd) { const u = seg(t, ti + 0.18, climbEnd); place(c, 0, 0, HZ0 + 0.26, Math.PI); c.pose(climbPose(u * 6)); ground(c, 0); c.group.position.y += lerp(HB.PL, HB.BY - HB.R - 0.1, u); face(c, { eyes: 'open', mouth: 'grin' }, t, i); if (c.group.position.y > HB.BY - HB.R - 0.35) c.group.visible = false; return; }
        // seated inside (seen only in the cutaway)
        c.group.visible = cutOn(t) && t < 17.74; if (!c.group.visible) return; place(c, -0.8, 0, HZ0 - 1.6 + i * 0.8, Math.PI / 2); c.pose({ ...SIT, armR: [0.6, 0.2, 0], elbowR: 1.5, armL: [0.6, 0.2, 0], elbowL: 1.5, spine: [0.05, 0, 0] }); seatOn(c, HB.DECK + 0.42);
        face(c, { eyes: i === 2 ? 'happy' : 'open', mouth: 'grin', brow: i % 2 ? 'angry' : null }, t, i); });
      return; }
    if (isRetreat(t)) { // on the ships: wave goodbye; the boss waves a white flag
      const slots = [[0, -0.5, -2.4], [0, 0.5, -1.2], [0, -0.4, 1.4], [1, 0.4, -2.0], [1, -0.4, 0.2], [2, 0.3, -1.8], [2, -0.3, 1.2], [3, 0, -1.5]];
      const all = [...greeks, ...elite.slice(0, 2)];
      all.forEach((c, i) => { if (i >= slots.length) return; const [sh, dx, dz] = slots[i]; const s = OP.ships[sh]; c.group.visible = true; s.updateMatrixWorld(true); const p = V3(dx, s.userData.deckY, dz).applyMatrix4(s.matrixWorld);
        place(c, p.x, p.y, p.z, Math.PI); const k = Math.sin(t * 10 + i); c.pose({ armR: [2.7, 0.6 + 0.3 * k, 0], elbowR: 0.3, armL: [0.3, 0.3, 0], elbowL: 0.4 }); face(c, { eyes: 'happy', mouth: 'grin' }, t, i); });
      { const c = boss; const s = OP.ships[1]; c.group.visible = true; s.updateMatrixWorld(true); const p = V3(0.2, s.userData.deckY, -4.0).applyMatrix4(s.matrixWorld); place(c, p.x, p.y, p.z, Math.PI); whiteFlag.visible = true; const k = Math.sin(t * 8);
        c.pose({ armR: [2.6, 0.3 + 0.25 * k, 0], elbowR: 0.2, armL: [0.3, 0.3, 0], elbowL: 0.4 }); face(c, { eyes: t > T.PRETEND && t < T.PRETEND + 0.5 ? 'squeeze' : 'happy', mouth: 'grin' }, t); }
      return; }
    if (isNight(t)) {
      // inside the hull (cutaway): awake, «тсс»
      elite.forEach((c, i) => { const ti = 27.15 + i * 0.2; const lane = 2.3 + 0.65 * (i % 2);
        if (t < 26.98) { c.group.visible = cutOn(t); if (!c.group.visible) return; place(c, -0.8, 0, HZ1 - 1.6 + i * 0.8, Math.PI / 2); const shh = i === 2;
          c.pose({ ...SIT, armR: shh ? [1.55, -0.25, 0] : [0.6, 0.2, 0], elbowR: shh ? 2.3 : 1.5, armL: [0.6, 0.2, 0], elbowL: 1.5, head: [0, 0.3 * Math.sin(t * 2 + i), 0] }); seatOn(c, HB.DECK + 0.42); face(c, { eyes: 'open', mouth: shh ? 'o' : 'grin', brow: 'angry' }, t, i); return; }
        if (t < ti) return;
        if (t < ti + 0.32) { const u = seg(t, ti, ti + 0.32); c.group.visible = true; place(c, 0, 0, HZ1 + 0.26, Math.PI); c.pose(climbPose(u * 4)); ground(c, 0); c.group.position.y += lerp(HB.BY - HB.R - 0.12, HB.PL, u); face(c, { eyes: 'open', mouth: 'grin' }, t, i); return; }
        if (t < ti + 0.52) { const u = seg(t, ti + 0.32, ti + 0.52); c.group.visible = true; place(c, lerp(0, lane, u), 0, HZ1 + 0.26 + u * 0.4, lerp(Math.PI, 0.1, u)); c.pose({ legR: [0.6, 0.1], legL: [0.2, 0.1], kneeR: 0.8, kneeL: 0.5, armR: [1.2, 0.6, 0], armL: [1.2, 0.6, 0] }); ground(c, 0); c.group.position.y += lerp(HB.PL, 0, easeIn(u)) + Math.sin(Math.PI * u) * 0.35; face(c, { eyes: 'wide', mouth: 'o' }, t, i); return; }
        if (t < T.OPEN) { const u = t - (ti + 0.52); c.group.visible = true; place(c, lane, 0, HZ1 + 0.66 + u * 1.6, 0.05); c.pose(sneakPose(u * 9 + i)); ground(c, 0); face(c, { eyes: 'half', mouth: 'grin', brow: 'angry' }, t, i); return; }
        // opening the gates (two of them push the leaves); the rest stand aside
        if (t < T.SO) { c.group.visible = i < 2; if (!c.group.visible) return; const s = i ? 1 : -1; const k = smooth(seg(t, T.OPEN, T.OPEN + 0.5)); place(c, s * lerp(1.6, 2.8, k), 0, lerp(0.5, 1.6, k), s * 0.15);
          c.pose({ armR: [1.5, 0.2, 0], elbowR: 0.4, armL: [1.5, 0.2, 0], elbowL: 0.4, spine: [0.3, 0, 0], ...walkPose(t * 8, 0.25) }); ground(c, 0); face(c, { eyes: 'squeeze', mouth: 'grin' }, t, i); } });
      // the army with torches rushes in
      greeks.forEach((c, i) => { if (!(t > T.OPEN && t < T.SO)) return; c.group.visible = true; torches[i].visible = true; if (c.shield) c.shield.visible = true;
        const row = Math.floor(i / 3), col = i % 3; const x = (col - 1) * 1.6 + (row % 2) * 0.5, z0 = 4.5 + row * 1.6; const st = T.OPEN + 0.55 + row * 0.12; const u = seg(t, st, st + 0.95); const z = lerp(z0, z0 - 10, u);
        place(c, x, 0, z, Math.PI); const run = u > 0 && u < 1; c.pose({ ...(run ? walkPose(t * 15 + i, 0.6, 1) : {}), armR: [2.8, 0.35, 0], elbowR: 0.25 }); ground(c, 0); face(c, { eyes: 'open', mouth: 'scream', brow: 'angry' }, t, i); });
      // soldiers on the wall top cheering (the fall)
      if (t >= T.SO && t < T.BUT2) [0, 1, 2, 3, 4, 5].forEach((i) => { const c = greeks[i]; c.group.visible = true; torches[i].visible = i % 2 === 0; const x = [-2.2, 2.4, -14.5, 13.8, -18.5, 18.0][i]; place(c, x, WALL.H, 0.25, 0); const ch = cheerPose(t, i); c.pose(ch.p); ground(c, WALL.H); c.group.position.y += ch.y * 0.6; face(c, { eyes: 'happy', mouth: 'grin' }, t, i); });
    }
  }

  // ---------- ships (retreat) ----------
  function shipsUpdate(t) { OP.ships.forEach((s, i) => { const z0 = [52, 56, 50, 58][i]; const u = seg(t, T.RETREAT - 0.1, T.TROJANS); s.visible = t < T.TROJANS; s.position.z = z0 + easeIn(u) * 40 + (t < T.TEN ? 0 : 0); s.position.y = Math.sin(t * 1.6 + i) * 0.08; s.rotation.z = Math.sin(t * 1.3 + i) * 0.03;
    if (t >= T.TEN && t < T.TROJANS) s.visible = true; else s.visible = isHook(t) ? false : false; }); }

  // ---------- props by scene ----------
  function propsUpdate(t) {
    stool.visible = t < 25.08; // the hook stool stays by the gate (also during the drag; the horse passes beside it)
    const night = isNight(t);
    amph.forEach((a, i) => { a.visible = night && t < T.SO || (t >= T.BUT2 && i === 0); const P = [[4.25, -7.25, 0.9], [-2.6, -9.4, 0], [2.9, -16.8, 0], [-0.6, -5.2, 1.4]][i]; a.position.set(P[0], 0, P[1]); a.rotation.set(0, 0, 0); if (P[2]) { a.rotation.set(0, i, Math.PI / 2 * 0.98); a.position.y = 0.25; } });
    if (t >= T.BUT2) { amph[0].position.set(3.0, 0, HZ1 - 4.0); amph[0].rotation.set(0, 0, 0); }
    torchStands.forEach((g, i) => { g.visible = night; g.userData.flame.scale.set(1 + Math.sin(t * 20 + i) * 0.1, 1 + Math.sin(t * 17 + i * 2) * 0.15, 1); });
    torches.forEach((tr, i) => { if (tr.visible) tr.userData.flame.scale.set(1, 1 + Math.sin(t * 22 + i) * 0.2, 1); });
  }

  // ---------- lighting / sky per phase ----------
  const LP = { dawn: { sky: 0xffe8d8, gnd: 0x8a7a5a, hemi: 1.05, key: 0xffd0a0, keyI: 2.3, off: [10, 9, 10], fog: 0xf0d8c0, env: 0.45 },
    day: { sky: 0xfff8ec, gnd: 0x8a7a5a, hemi: 1.1, key: 0xfff0dc, keyI: 2.1, off: [6, 11, 9], fog: 0xdfeaf2, env: 0.45 },
    night: { sky: 0x5a6aa8, gnd: 0x1a1a30, hemi: 0.55, key: 0x9ab4ff, keyI: 0.85, off: [-7, 11, 8], fog: 0x1a2448, env: 0.18 } };
  const phaseW = (t) => { if (t >= 25.08) return { night: 1 }; if (isHook(t) || isMorning(t)) return { dawn: 1 }; return { day: 1 }; };
  const c1 = new THREE.Color(), c2 = new THREE.Color();
  function lightUpdate(t, ct) {
    const w = phaseW(t); const name = Object.keys(w)[0]; const L = LP[name];
    scene.background = SKY[name]; scene.fog.color.setHex(L.fog); hemi.color.setHex(L.sky); hemi.groundColor.setHex(L.gnd); hemi.intensity = L.hemi; key.color.setHex(L.key); key.intensity = L.keyI; scene.environmentIntensity = L.env;
    fill.intensity = name === 'night' ? 0.25 : 0.5; moon.visible = stars.visible = name === 'night';
    const tg = V3(ct[0], 1.0, ct[2]); key.target.position.copy(tg); key.position.copy(tg).add(V3(...L.off).multiplyScalar(2.2)); fill.target.position.copy(tg); fill.position.copy(tg).add(V3(-8, 5, 10));
    // torches (night): stands by the horse, the army, the cabin lantern is inside the horse
    torchL.forEach((l) => (l.intensity = 0));
    if (name === 'night') { torchL[0].position.set(-5.2, 2.9, -6.5); torchL[1].position.set(5.2, 2.9, -6.5); torchL[0].intensity = torchL[1].intensity = 22 + Math.sin(t * 17) * 3;
      if (t > T.OPEN && t < T.SO) { const lead = greeks[4].group.position; torchL[2].position.set(lead.x, 3.0, lead.z); torchL[2].intensity = 40; torchL[3].position.set(0, 3, 6); torchL[3].intensity = 30; }
      if (t >= T.SO && t < T.BUT2) { torchL[2].position.set(0, 13, 3); torchL[2].intensity = 120; torchL[3].position.set(0, 6, -6); torchL[3].intensity = 160; torchL[3].color.setHex(0xff7a30); }
      if (t >= T.BUT2) { torchL[2].position.set(3.5, 7.5, HZ1 - 6); torchL[2].intensity = 45; torchL[2].distance = 16; } }
    // shadow frustum: wide for wide shots
    const [cp] = camAt(t); const d = Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2]); const ext = clamp(d * 0.55, 9, 34);
    if (key.shadow.camera.right !== ext) { Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); key.shadow.camera.updateProjectionMatrix(); }
  }

  // ---------- particles ----------
  function particlesUpdate(t) {
    let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
    const dust = (t0, pos, cnt = 8, R = 1.2, col = 0xd8c09a, life = 0.8) => { if (t < t0 || t > t0 + life) return; const u = (t - t0) / life; for (let i = 0; i < cnt; i++) { const a = i / cnt * 6.283 + hash(t0 + i); put(V3(pos.x + Math.cos(a) * u * R, pos.y + 0.2 + u * 0.6 + hash(i) * 0.3, pos.z + Math.sin(a) * u * R), 0.5 + u * 1.2, col, 0.7 * (1 - u)); } };
    if (isSiege(t)) { dust(T.CAPTURE, V3(0, 1.0, 1.5), 8, 1.5); dust(T.RAM2, V3(0, 1.0, 1.5), 8, 1.5); dust(10.2, V3(LADX, 0, 10.0), 10, 2.5, 0xd8c09a, 1.0); dust(10.05, V3(LADX - 1.6, 0, 11.6), 6, 1.2); }
    if (isBuild(t)) for (const [t0, x, y, z] of [[12.6, 0, 0.6, HZ0], [12.86, 0.85, 1.2, HZ0 - 2], [13.3, 0, 3.4, HZ0], [13.72, 0, 6.2, HZ0 - 2.6]]) dust(t0 + 0.25, V3(x, y, z), 10, 2.2, 0xe8d8b8, 0.7);
    if (isMorning(t) && t > 22.85 && t < 25.2) for (let i = 0; i < 6; i++) { const u = ((t * 2 + i / 6) % 1); const z = horseZ(t); put(V3((i % 2 ? 1.8 : -1.8), 0.25 + u * 0.4, z + 2.8 + u * 1.5), 0.4 + u * 0.9, 0xd8c8a8, 0.5 * (1 - u)); }
    if (t > T.FELL + 0.4 && t < T.FELL + 1.4) dust(T.FELL + 0.45, V3(0.3, 0.1, WP.plaque0.z + 1.6), 12, 2.2, 0xd8c8b0, 1.0);
    if (t > 26.98 && t < 27.6) dust(27.0, V3(0, HB.BY - HB.R - 0.2, HZ1), 6, 0.6, 0xc8a878, 0.5);
    for (let i = n; i < puffs.length; i++) puffs[i].visible = false;
    // wood chips from hammering + build pops
    let c = 0; if (isBuild(t) && t < CLIMB0) for (let i = 0; i < 5; i++) { const per = 0.25; const ph = ((t - 12.55) * 4 + i * 0.37) % 1; if (ph < 0.6 || ph > 0.9) continue; const u = (ph - 0.6) / 0.3;
      const SP = [[1.95, HZ0 - 2.75], [1.95, HZ0 + 2.65], [1.95, HZ0 - 0.9], [-1.95, HZ0 + 0.6], [-1.95, HZ0 - 1.9]][i]; for (let k = 0; k < 6; k++) { const a = hash(i * 7 + k) * 6.28; m4.compose(V3(SP[0] + Math.cos(a) * u * 0.5, 0.95 + Math.sin(u * 3) * 0.4 - u * u * 0.6, SP[1] + Math.sin(a) * u * 0.5), qq.setFromEuler(eu.set(u * 9 + k, k, 0)), V3(1, 1, 1)); chips.setMatrixAt(c++, m4); } }
    chips.count = c; chips.instanceMatrix.needsUpdate = true; chips.visible = c > 0;
    let e = 0; if (isNight(t)) { const src = [...torchStands.map((g) => g.position.clone().add(V3(0, 2.8, 0)))]; for (const s of src) for (let i = 0; i < 10; i++) { const u = (t * 0.7 + hash(i * 3 + s.x)) % 1; m4.compose(V3(s.x + Math.sin(t * 2 + i) * 0.2 * u, s.y + u * 2.2, s.z + Math.cos(t * 1.7 + i) * 0.2 * u), qq.identity(), V3(1 - u, 1 - u, 1 - u)); embers.setMatrixAt(e++, m4); } }
    embers.count = e; embers.instanceMatrix.needsUpdate = true; embers.visible = e > 0;
  }

  // ---------- collision self-check (?chk=1) ----------
  function check(t) { if (!CHK) return; const out = []; const bx = new THREE.Box3(), by = new THREE.Box3();
    const hullBox = (z) => new THREE.Box3(V3(-HB.R, HB.BY - HB.R, z - HB.L), V3(HB.R, HB.BY + HB.R, z + HB.L));
    for (const p of people) { if (!p.group.visible) continue; p.group.updateMatrixWorld(true); bx.setFromObject(p.group); if (bx.min.y < -0.03) out.push(['below-ground', people.indexOf(p), bx.min.y.toFixed(2)]);
      if (horse.visible && !cutOn(t)) { const hb = hullBox(horse.position.z); by.copy(hb); by.expandByScalar(-0.15); if (bx.intersectsBox(by) && bx.min.y > 1.0 && bx.max.y < HB.BY + 2) out.push(['in-hull?', people.indexOf(p)]); } }
    // person ↔ obstacles (wheels, horse legs, torch stands, door leaves, stool) and person ↔ person
    const obs = [];
    const addObs = (o, name) => { if (!o || !o.visible) return; let v = true; o.traverseAncestors((a) => { if (!a.visible) v = false; }); if (!v) return; o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); if (!b.isEmpty()) obs.push([name, b]); };
    if (horse.visible) { HP.wheels.forEach((w, i) => addObs(w, 'wheel' + i)); if (!cutOn(t)) HP.legs.forEach((l, i) => addObs(l, 'leg' + i)); }
    torchStands.forEach((g, i) => addObs(g, 'torch' + i)); WP.doors.forEach((d, i) => addObs(d, 'door' + i)); addObs(stool, 'stool');
    const pb = people.map((p) => { if (!p.group.visible) return null; const b = new THREE.Box3(); b.setFromObject(p.group); return b.expandByScalar(-0.1); });
    pb.forEach((b, i) => { if (!b) return; for (const [n, ob] of obs) if (b.intersectsBox(ob) && !(n === 'stool' && people[i] === hero)) out.push(['hit', i, n]);
      for (let j = i + 1; j < pb.length; j++) if (pb[j] && b.intersectsBox(pb[j])) { const a = b.clone().intersect(pb[j]); const sz = a.getSize(V3()); if (sz.x > 0.12 && sz.z > 0.12) out.push(['pp', i, j, sz.x.toFixed(2), sz.z.toFixed(2)]); } });
    window.CHK = out; }

  return {
    render(t) {
      const [cp1, ct1, fov] = camAt(t);
      lightUpdate(t, ct1);
      horseUpdate(t); gateUpdate(t); shipsUpdate(t); propsUpdate(t);
      people.forEach((p) => (p.group.visible = false));
      heroUpdate(t); trojansUpdate(t); siegeUpdate(t); greeksUpdate(t); particlesUpdate(t);
      // white flag cloth
      if (whiteFlag.visible) { const cl = whiteFlag.userData.cloth, b = whiteFlag.userData.base, p = cl.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.setZ(i, Math.sin(x * 9 - t * 10) * 0.06 * x * 2); } p.needsUpdate = true; }
      OP.sea.material.map.offset.set(t * 0.004, t * 0.01);
      // ---- grade ----
      grade.uniforms.time.value = t;
      grade.uniforms.sepia.value = isSiege(t) ? 0.85 * Math.min(seg(t, T.TEN, T.TEN + 0.15), 1 - seg(t, T.THEN - 0.1, T.THEN)) : 0;
      const night = isNight(t); grade.uniforms.sat.value = night ? 1.05 : 1.14; grade.uniforms.contrast.value = 1.06; grade.uniforms.tint.value.set(night ? 0.95 : 1, night ? 0.97 : 1, night ? 1.08 : 1);
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = flp(T.CAPTURE, 0.06, 0.2) + flp(T.RAM2, 0.06, 0.2) + flp(T.HUGE, 0.05, 0.15) + flp(T.FELL + 0.55, 0.07, 0.2);
      grade.uniforms.vignette.value = night ? 0.42 : 0.3;
      // ---- camera ----
      let cp = cp1, ct = ct1, fv = fov; const [cq0, ctq0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp); cam.lookAt(...ct); cam.fov = fv;
      if (!DBG) { const d = Math.min(20, Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2])); const amp = 0.0025 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fv * (1 - 0.05 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.008 + Math.sin(t * 0.37 + 1) * 0.006); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cq0); camPrev.lookAt(...ctq0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const shake = bump(t, T.CAPTURE, 0.04, 40, 7) + bump(t, T.RAM2, 0.05, 40, 7) + bump(t, 10.2, 0.04, 40, 7) + bump(t, T.FELL + 0.45, 0.05, 40, 7) + bump(t, T.HUGE2, 0.03, 40, 7) + bump(t, 25.0, 0.02, 30, 6);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      // motion blur from camera motion (whips); cuts get a short directional smear instead of a jump
      const fp = V3(...ct); const a = fp.clone().project(cam), b = fp.clone().project(camPrev); const velS = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (velS.length() > 0.03) velS.setLength(0.03);
      const jump = Math.hypot(cp[0] - cq0[0], cp[1] - cq0[1], cp[2] - cq0[2]); const isCut = CUTS.some((c) => t >= c - 0.001 && t < c + 1 / 30 + 0.001);
      if (jump > 3 || isCut) velS.set(0, 0);
      const vl = velS.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) velS.multiplyScalar(ve / vl);
      // cut smear: 2 frames after a cut, a quick horizontal blur that decays
      let cs = 0; for (const c of CUTS) if (t >= c && t < c + 0.1) cs = Math.max(cs, 1 - (t - c) / 0.1);
      if (cs > 0 && !DBG) velS.set(0.022 * cs, 0);
      blur.enabled = !DBG && velS.length() > 0.0015; blur.uniforms.vel.value.copy(velS).multiplyScalar(-0.9);
      if (QS.get('nobloom')) bloom.enabled = false;
      check(t);
      composer.render();
      // ---- HUD ----
      const P = (v) => hud.proj(v, cam);
      horse.updateMatrixWorld(true);
      const eyeW = HP.eyes[1].eg.getWorldPosition(V3()); const tagW = HP.tagCard.getWorldPosition(V3()); const cabin = horse.localToWorld(V3(-0.5, HB.BY + 0.2, 0));
      hud.draw(t, cam, { hero, trojans, boss, elite, greeks, defender, horse, horseTop: P(horse.localToWorld(V3(0, 9.05, -3.3))), horseFoot: P(horse.localToWorld(V3(0, 0, -3.3))), eye: P(eyeW), tag: P(tagW), cabin: P(cabin),
        bow: P(horse.localToWorld(V3(0, HB.BY + HB.R + 0.5, 1.3))), gate: P(V3(0, 4.5, 1.6)), plaque: P(V3(0, 10.25, 1.9)), plaqueDown: P(WP.plaque.getWorldPosition(V3())), ships: P(OP.ships[1].getWorldPosition(V3()).add(V3(0, 4, 0))),
        door: P(V3(0, 1.2, 1.5)), ladderTop: P(V3(LADX, 9.5, 3)), hatch: P(horse.localToWorld(V3(0, HB.BY - HB.R, 0))) });
    },
  };
}
