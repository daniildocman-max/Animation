// «Умный солдат» — plasticine soldiers in a ruined house corner: the hero bends his rifle barrel, the sergeant yells, a comrade
// peeks out and loses his helmet to the machine-gunner, the hero explains (X-ray tube + garden hose), pokes only the bent tip
// around the corner, aims with a little mirror and knocks the gunner out. 9:16, 30 fps. Times = voice-over (audio/soldier_voice.mp3).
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
import { SoldierHUD } from './soldier_hud.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, WALL, GUN, MOUND_H, skyTex, makeWorld, makeRifle, RIFLE, barrelPoint, makeMG, makeHelmet, makeHose, makeTap, makeNozzle, makeBullet } from './soldier_models.js';

export const DURATION = 44.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- key times (voice) ----------
export const T = {
  SNAP: 0.95, PUZZ: 2.28, SGT: 4.3, YELL: 5.56, LAST: 8.0, WAIT: 9.22, TELL: 11.58, WALK1: 12.84, PEEK: 13.94, HIT1: 15.66, MG1: 16.42,
  POS: 17.48, CTRL: 19.42, KNEW: 20.94, IDEA: 21.74, SEE: 23.54, TUBE: 25.24, HOSE: 25.68, BENDH: 26.78, SPLASH: 27.08, BUL: 27.62, BUL1: 28.55,
  SAID: 29.62, THEN: 30.58, TIP: 31.8, MIRROR: 33.54, POV0: 34.62, POV1: 36.12, NOTICE: 36.18, SHOT: 38.44, KO: 38.95, FIN: 39.94, RIFLE: 40.6, CONG: 41.26, END: 42.3,
};
const HS = 0.82; // soldier scale
const HB = V3(1.0, 0, -1.3);     // hero spot (inside the corner)
const AP = V3(0.38, 0, -0.78);   // hero aiming spot (rifle along the wall, bent tip around the corner)
const CA = V3(1.95, 0, -2.15), C1 = V3(0.56, 0, -0.5), C2 = V3(0.4, 0, 0.32); // comrade A: rest, at the corner, peeking out (past the wall end)
const CS = V3(0.56, 0, -1.85);   // comrade A in the flashback: starts in the free gap between the wall and the hero // comrade A: rest, at the corner, peeking out
const CB = V3(2.85, 0, -1.65);   // comrade B (hose)
const SG = V3(2.05, 0, -0.95);   // sergeant
const TAP = V3(3.3, 0.85, -4.98);

// ---------- shaders ----------
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera keys: [t, pos, target, fov, ease] ----------
const CK = [
  // hook: close on the hero bending the barrel, bullets over the wall
  [0.0, [1.85, 1.15, 1.55], [1.3, 1.5, -1.3], 46],
  [0.95, [1.8, 1.15, 1.75], [1.3, 1.5, -1.3], 48],
  [2.25, [1.9, 1.3, 2.1], [1.1, 1.5, -1.4], 48],
  // comrades puzzled
  [2.6, [2.5, 1.55, 2.6], [1.55, 1.2, -1.6], 46, 'whip'],
  [4.3, [2.35, 1.55, 2.35], [1.6, 1.2, -1.5], 46],
  // sergeant arrives
  [4.65, [3.3, 1.65, 2.7], [2.3, 1.2, -0.9], 48, 'whip'],
  [5.6, [3.1, 1.6, 2.2], [1.9, 1.3, -1.0], 46],
  // yelling — over the hero's shoulder onto the sergeant
  [5.95, [0.55, 1.75, 0.85], [1.95, 1.5, -0.95], 44, 'whip'],
  [7.9, [0.7, 1.75, 0.6], [1.95, 1.52, -0.95], 40],
  [8.25, [1.75, 1.7, 2.0], [1.5, 1.35, -1.1], 46, 'whip'],
  [9.15, [1.7, 1.66, 1.85], [1.5, 1.35, -1.1], 45],
  // «wait»
  [9.5, [1.35, 1.5, 1.5], [1.1, 1.4, -1.3], 44, 'whip'],
  [11.45, [1.3, 1.5, 1.3], [1.1, 1.42, -1.3], 42],
  // sergeant tells (flashback): wide, then the peeking comrade from the street side
  [11.85, [3.0, 1.9, 2.3], [1.2, 1.15, -1.3], 46, 'whip'],
  [13.55, [2.8, 1.85, 2.0], [0.9, 1.15, -1.1], 46],
  [13.9, [-1.95, 1.62, 2.75], [0.35, 1.35, 0.1], 40, 'whip'],
  [15.6, [-1.8, 1.58, 2.55], [0.38, 1.38, 0.16], 38],
  [16.3, [-0.55, 1.6, 2.6], [0.6, 1.0, -0.4], 42],
  // the machine-gunner
  [16.65, [-8.3, 2.05, 0.75], [-10.55, 1.95, -1.5], 42, 'whip'],
  [17.45, [-7.95, 2.15, 0.95], [-10.6, 1.95, -1.5], 44],
  [19.2, [-5.9, 3.7, 3.9], [-10.6, 1.6, -1.5], 48],
  // top view: the danger zone
  [19.75, [5.0, 15.5, -0.9], [-4.2, 0, -0.9], 46, 'whip'],
  [20.95, [4.6, 14.8, -0.9], [-4.2, 0, -0.9], 46],
  // the hero knows how
  [21.3, [1.45, 1.5, 1.0], [0.95, 1.4, -1.3], 40, 'whip'],
  [23.4, [1.35, 1.5, 0.8], [0.95, 1.4, -1.3], 37],
  // X-ray: the barrel is just a tube
  [23.8, [1.3, 1.6, 1.75], [1.2, 1.45, -1.05], 36, 'whip'],
  [25.45, [1.28, 1.58, 1.5], [1.2, 1.45, -1.05], 35],
  // the hose
  [25.85, [3.75, 1.6, 1.6], [2.5, 1.2, -1.3], 44, 'whip'],
  [27.45, [3.5, 1.55, 1.25], [2.4, 1.3, -1.2], 41],
  // the bullet in the bent tube
  [27.8, [1.3, 1.6, 1.75], [1.2, 1.47, -1.05], 36, 'whip'],
  [29.4, [1.28, 1.58, 1.5], [1.2, 1.47, -1.05], 35],
  // «said our soldier»
  [29.8, [1.9, 1.65, 2.0], [1.3, 1.3, -1.2], 44, 'whip'],
  [30.6, [1.85, 1.65, 1.9], [1.2, 1.3, -1.1], 44],
  [31.45, [1.7, 1.85, 1.4], [0.45, 1.25, -0.7], 46],
  // only the tip around the corner (enemy side)
  [31.85, [-6.0, 1.9, -0.7], [-0.1, 1.25, 0.15], 16, 'whip'],
  [33.15, [-5.6, 1.85, -0.65], [-0.1, 1.25, 0.15], 12],
  // the little mirror
  [33.45, [0.12, 1.45, -0.28], [0.24, 1.29, 0.24], 34, 'whip'],
  [34.55, [0.05, 1.5, -0.42], [0.24, 1.29, 0.24], 27],
  // (34.62 … 36.12: POV through the mirror, see povCam)
  [36.15, [-8.85, 2.35, 0.25], [-10.85, 2.05, -1.5], 38, 'cut'],
  [37.6, [-8.65, 2.32, 0.15], [-10.85, 2.05, -1.5], 35],
  // the shot
  [37.85, [-6.0, 1.9, -0.7], [-0.1, 1.25, 0.15], 16, 'whip'],
  [38.44, [-5.7, 1.86, -0.66], [-0.1, 1.25, 0.15], 13],
  // (38.46 … 38.95: bullet chase)
  [38.97, [-8.75, 2.4, 0.45], [-10.9, 1.9, -1.5], 40, 'cut'],
  [39.9, [-8.2, 2.7, 0.95], [-10.9, 1.7, -1.5], 45],
  // finale
  [40.3, [1.6, 1.8, 3.2], [1.15, 1.5, -1.1], 46, 'whip'],
  [42.5, [1.7, 2.0, 3.7], [1.2, 1.55, -1.1], 48],
  [44.5, [1.6, 3.0, 6.3], [0.9, 1.55, -1.4], 50],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camAt(t) {
  if (t <= CK[0][0]) return [CK[0][1], CK[0][2], CK[0][3]];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { if (b[4] === 'cut') return [a[1], a[2], a[3]];
      const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u);
      return [a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  const l = CK[CK.length - 1]; return [l[1], l[2], l[3]];
}
const CUTS = [...CK.filter((k) => k[4] === 'cut').map((k) => k[0]), T.POV0, T.POV1, T.SHOT + 0.02];
const BEATS = [T.SNAP, T.YELL, T.LAST, T.HIT1, T.MG1, T.CTRL, T.IDEA, T.SPLASH, T.BUL1, T.SHOT, T.KO, T.CONG];
const bump = (t, t0, amp, f = 9, dec = 6) => (t < t0 ? 0 : Math.sin((t - t0) * f) * Math.exp(-(t - t0) * dec) * amp);
// machine-gun bursts [t0, t1, target kind]
const FIRE = [[0.0, 2.35, 'over'], [14.5, 14.75, 'miss'], [15.42, 15.62, 'miss'], [16.42, 17.5, 'over'], [19.5, 20.9, 'over']];
const RATE = 0.085, TLIFE = 0.24;

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.background = skyTex(); scene.fog = new THREE.Fog(0xe6dcc8, 25, 90);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 400); const camPrev = cam.clone(); scene.add(cam);
  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xfff4e4, 0x7a6a52, 1.05); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45; }
  const key = new THREE.DirectionalLight(0xfff0d8, 2.1); scene.add(key.target); key.castShadow = true; key.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8d8ff, 0.5); fill.position.set(-6, 4, 14); scene.add(fill); scene.add(fill.target);
  const flashL = new THREE.PointLight(0xffb040, 0, 5, 1.5); scene.add(flashL);

  // ---------- world ----------
  const world = makeWorld(scene);
  const tap = makeTap(); tap.position.copy(TAP); scene.add(tap);
  const hose = makeHose(); scene.add(hose); const nozzle = makeNozzle(); scene.add(nozzle);

  // ---------- characters (soldiers as in «Шпион»: smooth Char3D, belt with a buckle, helmets) ----------
  const people = [];
  const mkSoldier = (o, sc = HS, helmCol = 0x56663a, wide = false) => { const s = new Char3D({ smooth: true, coat: '#5f6f3f', pants: '#4a5530', shoes: '#2a2a2a', sole: '#141414', coatLen: 0.25, buttons: '#2a2a1a', cuff: '#4a5530', skin: '#e8b48a', hair: '#3a2a1a', ...o });
    scene.add(s.group); s.group.scale.setScalar(sc); people.push(s);
    box(s.hips, 0.5, 0.07, 0.36, sm(0x3a2a1a), 0, 0.06, 0, 0.02); box(s.hips, 0.08, 0.07, 0.03, metal(0xc8a040), 0, 0.06, 0.18);
    const helm = makeHelmet(helmCol, wide); s.head.add(helm); s.helm = helm; s.hair.visible = false;
    const bangs = new THREE.Group(); s.head.add(bangs); for (const [x, rz] of [[-0.15, 0.35], [-0.03, 0.05], [0.1, -0.25]]) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 12), s.M.hair); sp.position.set(x, 0.47, 0.25); sp.rotation.set(2.2, 0, rz); bangs.add(sp); } s.bangs = bangs;
    return s; };
  const hero = mkSoldier({ skin: '#f2c49b', hair: '#8a4a22' });
  const comA = mkSoldier({ stubble: true, coat: '#5a6a3a', skin: '#e8b48a' });
  const comB = mkSoldier({ mustache: '#3a2a1a', coat: '#647443', skin: '#d8a078' });
  const sarge = mkSoldier({ mustache: '#2a1a10', coat: '#56663a', skin: '#e0a884', buttons: '#c8a040' }, 0.9);
  for (const i of [0, 1]) for (let k = 0; k < 3; k++) { const ch = new THREE.Group(); sarge.arms[i].add(ch); ch.position.set((i ? 1 : -1) * 0.075, -0.1 - k * 0.04, 0); ch.rotation.y = (i ? 1 : -1) * Math.PI / 2;
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.01), sm(0xf2c21f)); b.position.set(s * 0.025, 0, 0); b.rotation.z = s * 0.6; ch.add(b); } }
  const gunner = mkSoldier({ coat: '#7d8186', pants: '#5c6066', cuff: '#5c6066', buttons: '#2a2a2a', skin: '#ecb894', hair: '#c89a5a', stubble: true }, HS, 0x5a5e64, true);
  // plasticine look (all people incl. helmets; not faces)
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
  { const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh) return; o.castShadow = true; const m = o.material; if (done.has(m) || !m.isMeshStandardMaterial || m.transparent) return; done.add(m);
      if (m.metalness > 0.4) { m.bumpMap = clayBump; m.bumpScale = 2.0; m.needsUpdate = true; return; } if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; }); }
  const sargeSkin = sarge.M.skin, sargeSkin0 = sargeSkin.color.clone(), heroSkin = hero.M.skin, heroSkin0 = heroSkin.color.clone();

  // ---------- props ----------
  const rifle = makeRifle(); hero.group.add(rifle);
  const mirror = rifle.userData.mirror; const mirrorGlass = mirror.userData.glass;
  const mirrorRT = new THREE.WebGLRenderTarget(256, 256, { samples: 2 }); mirrorRT.texture.colorSpace = THREE.SRGBColorSpace; mirrorGlass.material.map = mirrorRT.texture; mirrorGlass.material.needsUpdate = true;
  const mirrorCam = new THREE.PerspectiveCamera(10, 1, 0.05, 200);
  const mg = makeMG(); scene.add(mg); mg.position.set(GUN.x + 0.42, MOUND_H + 0.66, GUN.z); mg.rotation.y = Math.PI / 2;
  const tipFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: mg.userData.flashT, transparent: true, depthWrite: false, toneMapped: false })); tipFlash.visible = false; scene.add(tipFlash);
  const bullet = makeBullet(); scene.add(bullet); bullet.visible = false;
  const tubeBullet = makeBullet(); rifle.add(tubeBullet); tubeBullet.scale.setScalar(1.0); tubeBullet.userData.trail.visible = false; tubeBullet.visible = false;
  // tracers
  const tracers = new THREE.InstancedMesh((() => { const g = new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6); g.rotateX(Math.PI / 2); return g; })(), new THREE.MeshBasicMaterial({ color: 0xffd860, toneMapped: false }), 40); tracers.frustumCulled = false; scene.add(tracers);
  // danger sector (top view) — rays from the gun, clipped by the wall (the safe «shadow»)
  const sector = (() => { const pts = []; const A0 = -0.55, A1 = 0.55, N = 120, R = 19; const ox = GUN.x + 0.9, oz = GUN.z;
    for (let i = 0; i <= N; i++) { const a = lerp(A0, A1, i / N); const dx = Math.cos(a), dz = Math.sin(a); let L = R; const s = (WALL.x0 - ox) / dx; const zz = oz + s * dz; if (s > 0 && zz > WALL.z0 && zz < WALL.z1) L = Math.min(L, s); pts.push(new THREE.Vector2(ox + dx * L, -(oz + dz * L))); }
    const sh = new THREE.Shape(); sh.moveTo(ox, -oz); for (const p of pts) sh.lineTo(p.x, p.y); sh.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 2), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.renderOrder = 3; scene.add(m); return m; })();
  // water drops
  const water = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshStandardMaterial({ color: 0x7fd0ff, roughness: 0.1, emissive: 0x1a4a6a, emissiveIntensity: 0.15 }), 90); water.frustumCulled = false; scene.add(water);
  // particles
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 70; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.025, 0.03), new THREE.MeshStandardMaterial({ color: 0xa8583a, roughness: 0.9 }), 160); chips.frustumCulled = false; scene.add(chips);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.05, 0.008), new THREE.MeshBasicMaterial({ color: 0xffd060, toneMapped: false }), 80); sparks.frustumCulled = false; scene.add(sparks);
  const shells = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 6), metal(0xd8a840, 0.3), 30); shells.frustumCulled = false; scene.add(shells);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.25, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.6; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && (m.transparent || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); const bg = scene.background; scene.background = null; aoRender(...args); scene.background = bg; for (const o of hid) o.visible = true; hid.length = 0; }; }
  // sanitize: kill NaN/Inf pixels (GTAO edge cases) before bloom smears them across the frame
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = clamp(c, 0.0, 6.0); }' }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.25, 0.5, 0.92); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new SoldierHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const talk = (t, on = true) => (on ? (Math.sin(t * 17) > 0 ? 'open' : Math.sin(t * 9) > 0 ? 'o' : 'flat') : 'flat');
  const face = (ch, f, t, ph = 0) => { if (f.eyes === 'open' && blink(t, ph)) f = { ...f, eyes: 'closed' }; ch.setFace({ brow: null, ...f }); };
  const angTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  function reach(ch, side, base, target, tipLocal, k = 1) { const key = side ? 'armL' : 'armR', ek = side ? 'elbowL' : 'elbowR'; let a = [...(base[key] || [1.2, 0.3, 0])], e = base[ek] ?? 0.3; const tip = V3();
    const err = () => { ch.pose({ ...base, [key]: a, [ek]: e }); ch.group.updateMatrixWorld(true); ch.hands[side].localToWorld(tip.copy(tipLocal)); return tip.distanceTo(target); };
    let best = err(); for (let it = 0; it < 50; it++) { const st = 0.2 * Math.pow(0.92, it); for (const [i, d] of [[0, st], [0, -st], [1, st], [1, -st], [2, st], [2, -st]]) { const old = i < 2 ? a[i] : e; if (i < 2) a[i] += d; else e = clamp(e + d, 0, 2.4); const v = err(); if (v < best) best = v; else { if (i < 2) a[i] = old; else e = old; } } }
    const p0 = base[key] || [0.2, 0.1, 0]; const out = { ...base, [key]: [lerp(p0[0], a[0], k), lerp(p0[1], a[1], k), 0], [ek]: lerp(base[ek] ?? 0.3, e, k) }; ch.pose(out); return out; }
  const FIST = V3(0, -0.045, 0);
  // helmet following a head (helmets live in the scene so they can be knocked off)
  const knock = [];
  function helmetFree(ch, tHit, vel, spin) { const h = ch.helm; ch.head.remove(h); scene.add(h); h.scale.setScalar(ch.group.scale.x); knock.push({ ch, h, tHit, vel, spin, M: null }); }
  helmetFree(comA, T.HIT1, V3(1.3, 3.0, -1.1), [9, 5, 3]); helmetFree(gunner, T.KO, V3(0.5, 3.6, 2.5), [8, 4, 6]); /* lands beside the nest, not inside the mound / wall */
  const tmpM = new THREE.Matrix4(), tp = V3(), tq = new THREE.Quaternion(), ts = V3();
  function helmetsUpdate(t) { for (const K of knock) { const { ch, h, tHit, vel, spin } = K; const reattach = ch === comA && t > 21.0;
      if (t < tHit || reattach || !K.M) { ch.group.updateMatrixWorld(true); h.matrixAutoUpdate = true; ch.head.matrixWorld.decompose(tp, tq, ts); h.position.copy(tp); h.quaternion.copy(tq); h.scale.copy(ts); h.visible = ch.group.visible; ch.bangs.visible = true; ch.hair.visible = false; continue; }
      ch.hair.visible = true; ch.bangs.visible = false; /* helmet knocked off: real hair, not a bald head */
      const u = t - tHit; K.M.decompose(tp, tq, ts); const tland = (vel.y + Math.sqrt(vel.y * vel.y + 2 * 9.8 * Math.max(0, tp.y - 0.42 * ts.y))) / 9.8; const uu = Math.min(u, tland);
      h.position.set(tp.x + vel.x * uu, Math.max(0.05, tp.y + vel.y * uu - 4.9 * uu * uu), tp.z + vel.z * uu); h.quaternion.copy(tq); h.rotateX(spin[0] * uu); h.rotateY(spin[1] * uu); h.rotateZ(spin[2] * uu);
      if (u > tland) { h.rotation.set(0.12, spin[1] * tland, 0.1); h.position.y = -0.42 * ts.y + 0.03 + Math.abs(bump(u, tland, 0.05, 18, 8)); }
      h.visible = true; } }

  // ---------- rifle placement (in hero-group local coordinates) ----------
  const Q_HOLD = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)); // muzzle → hero's left, bend up
  const Q_AIM = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));  // muzzle forward, bend → -x (around the corner)
  const P_HOLD = (y) => V3(-0.55, y, 0.4), P_AIM = V3(-0.12, 1.45, 0.25);
  const bendAt = (t) => (t < T.SNAP - 0.1 ? lerp(0.12, 0.86, smooth(seg(t, 0, T.SNAP - 0.1))) + Math.sin(t * 40) * 0.012 : t < T.SNAP ? lerp(0.86, 1, easeIn(seg(t, T.SNAP - 0.1, T.SNAP))) : 1 + bump(t, T.SNAP, 0.04, 30, 9));
  const xrayOn = (t) => (t > T.SEE + 0.12 && t < T.HOSE - 0.15) || (t > T.BUL - 0.15 && t < T.SAID - 0.1);

  function heroUpdate(t) {
    const H = hero; let x = HB.x, z = HB.z, y = 0, ry = 0.25; let p = {}; let f = { eyes: 'open', mouth: 'smile' }; let blinkOK = true;
    let rp = P_HOLD(1.22), rq = Q_HOLD.clone(), k = 1, hands = [1, 1], leftT = null, rightT = null; const br = Math.sin(t * 2.2) * 0.02;
    if (t < T.PUZZ) { // hook: bending the barrel with all his might
      ry = 0.55; k = bendAt(t); rp = V3(-0.95, 1.3 + (t < T.SNAP ? Math.sin(t * 37) * 0.006 : 0), 0.48); /* bend point centred in front of the chest */
      p = { spine: [0.06 + (t < T.SNAP ? Math.sin(t * 31) * 0.02 : 0), 0, t < T.SNAP ? Math.sin(t * 23) * 0.03 : 0], legR: [0.15, 0.12], legL: [-0.1, 0.12], kneeR: 0.15, hipY: -0.02, head: [0.12, 0.1, 0] };
      f = t < T.SNAP ? { eyes: 'squeeze', mouth: 'grin', brow: 'angry' } : { eyes: 'happy', mouth: 'grin' }; blinkOK = false;
      if (t > T.SNAP + 0.5) { f = { eyes: 'open', mouth: 'smile' }; p.head = [0, 0.3 * Math.sin((t - 1.4) * 2), 0]; blinkOK = true; }
    } else if (t < T.SGT) { ry = 0.35; rp = V3(-0.95, 1.3, 0.48).lerp(P_HOLD(lerp(1.5, 1.3, seg(t, T.PUZZ, T.PUZZ + 0.4)) + 0.03 * Math.sin(t * 3)), smooth(seg(t, T.PUZZ, T.PUZZ + 0.4))); p = { head: [0, 0.45, 0.05] }; f = { eyes: 'happy', mouth: 'grin' }; if (t > 3.2) { p.head = [0.05, 0.25, 0]; f = { eyes: 'open', mouth: 'smile' }; } }
    else if (t < T.WAIT) { ry = lerp(0.35, 0.75, smooth(seg(t, T.SGT + 0.3, T.SGT + 0.9))); rp = P_HOLD(1.2);
      const yk = t > T.YELL ? 1 : 0; p = { spine: [-0.12 * yk - (t > T.LAST ? 0.04 : 0), 0, 0], head: [-0.08 * yk, 0.1, 0.06 * yk * Math.sin(t * 9)] };
      f = t < T.YELL ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; blinkOK = false; if (t > 4.6 && t < T.YELL) { p.head = [0, 0.6, 0]; } }
    else if (t < T.TELL) { ry = lerp(0.75, 0.45, smooth(seg(t, T.WAIT, T.WAIT + 0.4))); rp = P_HOLD(1.15); hands = [1, 0];
      const up = smooth(seg(t, T.WAIT + 0.15, T.WAIT + 0.5)) * (1 - smooth(seg(t, 11.2, 11.5))); p = { armL: [lerp(0.1, 0.9, up), lerp(0.1, 1.3, up), 0], elbowL: lerp(0.2, 1.5, up), head: [0, 0.2, -0.08 * up] };
      f = { eyes: t > 10.0 ? 'half' : 'open', mouth: 'smile', brow: t > 10.0 ? 'flat' : null }; blinkOK = t < 10; }
    else if (t < T.SEE) { ry = 0.45; rp = P_HOLD(1.18); p = { head: [0, 0.35, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' };
      if (t > T.KNEW) { ry = lerp(0.45, 0.15, smooth(seg(t, T.KNEW, T.KNEW + 0.4))); p = { head: [0, -0.05, 0.08] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; blinkOK = false; if (t > T.IDEA) { p.head = [-0.08, 0, -0.08]; f = { eyes: 'happy', mouth: 'grin' }; } } }
    else if (t < T.SAID) { ry = 0.5; const xr = xrayOn(t) || (t > T.SEE && t < T.HOSE); rp = P_HOLD(xr ? 1.62 : 1.2); if (t > T.SEE && t < T.SEE + 0.35) rp = P_HOLD(lerp(1.2, 1.62, smooth(seg(t, T.SEE, T.SEE + 0.35))));
      if (t > T.HOSE && t < T.BUL) { ry = 0.5; rp = P_HOLD(lerp(1.62, 1.2, smooth(seg(t, T.HOSE, T.HOSE + 0.3)))); }
      if (t > T.BUL - 0.3 && t < T.BUL) rp = P_HOLD(lerp(1.2, 1.62, smooth(seg(t, T.BUL - 0.3, T.BUL))));
      p = { head: [0.1, -0.15, 0] }; f = { eyes: 'open', mouth: talk(t, t < 25.2 || (t > 27.5 && t < 29.3)) };
      if (t > T.HOSE && t < T.BUL) { p = { head: [0, 0.55, 0] }; f = { eyes: t > T.SPLASH ? 'happy' : 'open', mouth: t > T.SPLASH ? 'grin' : 'smile' }; } }
    else if (t < T.THEN) { ry = 0.3; rp = P_HOLD(1.34); p = { spine: [-0.06, 0, 0], head: [-0.1, 0.1, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    else if (t < T.FIN) { // walk to the corner, aim along the wall, mirror, shot
      const u = smooth(seg(t, T.THEN + 0.1, 31.5)); x = lerp(HB.x, AP.x, u); z = lerp(HB.z, AP.z, u); const moving = t > T.THEN + 0.1 && t < 31.5;
      ry = moving ? angTo(HB, AP) * Math.sin(Math.PI * u) * 0.6 : 0; if (moving) p = { ...walkPose(t * 9, 0.35) };
      const a = smooth(seg(t, 31.35, 31.85)); rp = P_HOLD(1.2).lerp(P_AIM, a); rq = Q_HOLD.clone().slerp(Q_AIM, a);
      if (t > 31.85) { p = { spine: [0.05, 0, 0], head: [0.18, 0.08, 0.05], legR: [0.1, 0.05], legL: [-0.15, 0.08], kneeR: 0.1, hipY: -0.03 }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; blinkOK = false;
        if (t > T.SHOT) { const w = Math.exp(-(t - T.SHOT) * 7); rp = P_AIM.clone().add(V3(0, 0.02 * w, -0.06 * w)); p.spine = [0.05 - 0.12 * w, 0, 0]; f = { eyes: t < T.SHOT + 0.25 ? 'squeeze' : 'open', mouth: t < T.SHOT + 0.25 ? 'grin' : 'o', brow: 'up' }; }
        if (t > T.KO + 0.2) { f = { eyes: 'happy', mouth: 'grin' }; } } }
    else { // finale: step out, rifle overhead
      const u = smooth(seg(t, T.FIN, T.FIN + 0.5)); x = lerp(AP.x, HB.x, u); z = lerp(AP.z, -1.05, u); ry = 0.1;
      const a = smooth(seg(t, T.FIN, T.FIN + 0.35)); const up = easeOutBack(seg(t, 40.2, 40.7), 1.6);
      rp = P_AIM.clone().lerp(P_HOLD(1.25), a).lerp(V3(-0.6, 1.58, 0.45), up); rq = Q_AIM.clone().slerp(Q_HOLD, a); f = { eyes: 'happy', mouth: 'grin' }; blinkOK = false;
      if (t > T.CONG) { const j = Math.abs(Math.sin((t - T.CONG) * 4.6)); y = j * 0.16 * (t < 43.8 ? 1 : 0); p = { legR: [0.25 * j, 0.1], legL: [0.25 * j, 0.1], kneeR: 0.4 * j, kneeL: 0.4 * j }; } }
    if (!p.spine) p.spine = [0, 0, 0]; p.spine = [p.spine[0] + br * 0.3, p.spine[1], p.spine[2]];
    if (t > T.TELL && t < 17.55) { x = 1.4; z = -2.05; } /* flashback: hero stands back so comrade A can pass to the corner */
    H.group.position.set(x, y, z); H.group.rotation.set(0, ry, 0); H.pose(p);
    rifle.position.copy(rp); rifle.quaternion.copy(rq); rifle.userData.setBend(t < T.PUZZ ? Math.min(1, bendAt(t)) : 1, xrayOn(t));
    H.group.updateMatrixWorld(true);
    // hands on the rifle
    const aim = t > 31.4 && t < T.FIN + 0.3;
    const hb = smooth(seg(t, T.PUZZ, T.PUZZ + 0.4)); /* hook grip -> normal grip */ const gR = rifle.localToWorld(V3(0, -0.035, lerp(0.82, RIFLE.gripZ, hb))); /* hook: right fist on the forestock just before the bend */ let base = p;
    if (hands[0]) base = reach(H, 0, base, gR, FIST, 1);
    if (hands[1]) { const gL0 = rifle.localToWorld(V3(0, -0.03, aim ? 0.56 : RIFLE.foreZ)); const gL = hb < 1 ? rifle.localToWorld(barrelPoint(t < T.PUZZ ? Math.min(1, bendAt(t)) : 1, 0.42)[0].add(V3(0, -0.02, 0))).lerp(gL0, hb) : gL0; base = reach(H, 1, base, gL, FIST, 1); }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; H.setFace({ brow: null, ...f });
    // red face from the effort (hook) / sergeant's anger
    heroSkin.color.copy(heroSkin0).lerp(new THREE.Color(0xf07a6a), t < T.SNAP ? 0.35 * smooth(seg(t, 0, 0.5)) : 0.35 * (1 - seg(t, T.SNAP, T.SNAP + 0.4)));
  }

  function comAUpdate(t) {
    const c = comA; let x = CA.x, z = CA.z, ry = -0.35, y = 0, p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat' }; c.group.visible = true;
    if (t < T.WALK1) { p.head = [0, 0, 0]; if (t > T.TELL) { x = CS.x; z = CS.z; ry = angTo(CS, C1); }
      if (t > T.PUZZ + 0.1 && t < T.SGT + 0.2) { p = { armR: [0.4, 0.2, 0], elbowR: 1.9, armL: [0.15, 0.1, 0], head: [0, -0.3, 0.2] }; f = { eyes: 'open', mouth: 'o', brow: 'worried' }; }
      if (t > T.YELL && t < T.WAIT) { p = { armR: [0.3, 0.5, 0], elbowR: 1.2, armL: [0.3, 0.5, 0], elbowL: 1.2, head: [0, -0.4, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
    else if (t < T.PEEK) { const u = smooth(seg(t, T.WALK1, T.PEEK - 0.1)); x = lerp(CS.x, C1.x, u); z = lerp(CS.z, C1.z, u); ry = t < T.PEEK - 0.15 ? angTo(CS, C1) : -0.9; p = walkPose(t * 9.5, 0.42); f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; }
    else if (t < T.HIT1) { const u = smooth(seg(t, T.PEEK, T.PEEK + 0.45)); x = lerp(C1.x, C2.x, u); z = lerp(C1.z, C2.z, u); ry = -0.9;
      p = { spine: [0.05, 0, 0.32 * u], head: [0.05, -0.45 * u + 0.1 * Math.sin(t * 2) * u, -0.1 * u], armR: [0.2, 0.1, 0], armL: [0.4, 0.4, 0], elbowL: 0.8, legR: [0.05, 0.25 * u], kneeR: 0.1 }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
    else if (t < 21.0) { const u = easeOut(seg(t, T.HIT1, T.HIT1 + 0.3)); const sit = smooth(seg(t, T.HIT1 + 0.35, T.HIT1 + 0.7)); x = lerp(C2.x, C1.x + 0.15, u); z = lerp(C2.z, C1.z - 0.05, u); ry = lerp(-0.9, -0.2, u);
      p = mixPose({ spine: [-0.25, 0, 0], head: [-0.2, 0, 0.2], armR: [0.6, 0.7, 0], elbowR: 1.2, armL: [0.6, 0.7, 0], elbowL: 1.2, legR: [0.3, 0.1], kneeR: 0.3 }, { spine: [-0.1, 0, 0], head: [0.1, 0, 0.15 * Math.sin(t * 4)], armR: [0.4, 0.45, 0], elbowR: 0.4, armL: [0.4, 0.45, 0], elbowL: 0.4, legR: [1.45, 0.18], legL: [1.45, 0.18], kneeR: 0.25, kneeL: 0.35, hipY: -0.8 }, sit);
      f = t < T.HIT1 + 0.35 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'dizzy', mouth: 'wavy' }; if (t > 18) f = { eyes: 'open', mouth: 'frown', brow: 'worried' }; }
    else { // helmet back on, watches
      p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0], head: [0, -0.25, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' };
      if (t > T.SPLASH && t < T.SAID) f = { eyes: 'happy', mouth: 'grin' };
      if (t > T.KO + 0.2) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      if (t > T.FIN) { x = 2.05; z = -1.95; ry = -0.2; const j = t > T.CONG - 0.6 ? Math.abs(Math.sin((t - T.CONG) * 4.4 + 1)) : 0; y = j * 0.14 * (t < 43.8 ? 1 : 0); p = { armR: [2.8, 0.35, 0], elbowR: 0.3, armL: [2.8, 0.35, 0], elbowL: 0.3, legR: [0.2 * j, 0.1], legL: [0.2 * j, 0.1], kneeR: 0.35 * j, kneeL: 0.35 * j }; f = { eyes: 'happy', mouth: 'grin' }; } }
    place(c, x, y, z, ry); c.pose(p); face(c, f, t, 1.1);
  }
  // hose nozzle in comrade B's hand: direction turns from forward to the sergeant's face when bent
  const sargeFace = () => { sarge.group.updateMatrixWorld(true); return sarge.head.localToWorld(V3(0, 0.3, 0.3)); };
  const hoseOn = (t) => t > T.TUBE && t < 28.1;
  const hoseLift = (t) => smooth(seg(t, T.TUBE, T.TUBE + 0.3)) * (1 - smooth(seg(t, 27.8, 28.1)));
  function comBUpdate(t) {
    const c = comB; let x = CB.x, z = CB.z, ry = -0.55, y = 0, p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat' };
    if (t > T.PUZZ + 0.25 && t < T.SGT + 0.2) { p = { armR: [0.3, 0.3, 0], elbowR: 1.5, armL: [0.3, 0.3, 0], elbowL: 1.5, head: [0, -0.4, -0.15] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
    if (t > T.YELL && t < T.WAIT) { p = { head: [0, -0.5, 0], spine: [-0.05, 0, 0] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; }
    if (t > T.KNEW) { p = { head: [0, -0.35, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; }
    place(c, x, y, z, ry); c.pose(p);
    if (hoseOn(t)) { const L = hoseLift(t); c.group.updateMatrixWorld(true); const fw = V3(Math.sin(ry), 0, Math.cos(ry)); const p0 = V3(x, 0.5, z).add(fw.clone().multiplyScalar(0.45)); const p1 = V3(x, 1.12, z).add(fw.clone().multiplyScalar(0.42));
      const bend = smooth(seg(t, T.BENDH, T.BENDH + 0.25)); const toS = sargeFace().sub(p1).normalize(); const tgt = p1.clone().add(toS.clone().multiplyScalar(-0.05)).lerp(p1, 1 - bend);
      reach(c, 0, { ...p, armL: [0.3, 0.2, 0] }, V3().lerpVectors(p0, tgt, L), FIST, 1); f = bend > 0.5 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'open', mouth: 'smile' }; }
    if (t > T.FIN) { const j = t > T.CONG - 0.4 ? Math.abs(Math.sin((t - T.CONG) * 4.2 + 2)) : 0; c.group.position.y = j * 0.14 * (t < 43.8 ? 1 : 0); c.pose({ armR: [2.7, 0.4, 0], elbowR: 0.3, armL: [0.4, 0.4, 0], elbowL: 1.4, legR: [0.2 * j, 0.1], legL: [0.2 * j, 0.1], kneeR: 0.35 * j, kneeL: 0.35 * j }); f = { eyes: 'happy', mouth: 'grin' }; }
    face(c, f, t, 2.2);
  }
  function sargeUpdate(t) {
    const c = sarge; let x = SG.x, z = SG.z, ry = -0.9, y = 0, p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; let red = 0;
    c.group.visible = t > T.SGT - 0.05;
    if (t < T.YELL) { const A = V3(5.6, 0, 0.9); const u = smooth(seg(t, T.SGT, 5.2)); x = lerp(A.x, SG.x, u); z = lerp(A.z, SG.z, u); const mv = t < 5.15; ry = mv ? angTo(A, SG) : -0.9; if (mv) { p = walkPose(t * 12, 0.6, 0.6); y = Math.abs(Math.sin(t * 12)) * 0.05; } f = { eyes: 'open', mouth: 'o', brow: 'angry' }; red = 0.2; }
    else if (t < T.WAIT) { red = smooth(seg(t, T.YELL, T.YELL + 0.6)); const w = Math.sin(t * 7);
      p = { spine: [0.18, 0, 0.04 * w], head: [-0.15, 0, 0.06 * w], armR: [1.1 + 0.5 * w, 0.35, 0], elbowR: 0.9, armL: [0.9 - 0.5 * w, 0.35, 0], elbowL: 1.1 };
      if (t > T.LAST - 0.2) p = { spine: [0.2, 0, 0], head: [-0.2, 0, 0], armR: [1.55, -0.1, 0], elbowR: 0.1, armL: [0.3, 0.5, 0], elbowL: 1.6 };
      f = { eyes: 'open', mouth: Math.sin(t * 15) > -0.3 ? 'scream' : 'open', brow: 'angry' }; }
    else if (t < T.TELL) { red = 1 - 0.6 * seg(t, T.WAIT, 11.5); p = { armR: [1.25, -0.35, 0], elbowR: 1.95, armL: [1.25, -0.35, 0], elbowL: 1.95, head: [0, 0, 0.1] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
    else if (t < T.KNEW) { ry = -1.05; p = { armR: [1.6, 0.05, 0], elbowR: 0.08, armL: [0.2, 0.2, 0], head: [0, -0.2, 0] }; f = { eyes: 'open', mouth: talk(t, t < 17.4 || (t > 17.48 && t < 20.9)), brow: 'worried' }; if (t > T.PEEK) { p.armR = [0.25, 0.2, 0]; p.elbowR = 0.3; } }
    else if (t < T.SPLASH) { p = { armR: [1.25, -0.35, 0], elbowR: 1.95, armL: [1.25, -0.35, 0], elbowL: 1.95 }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; if (t > T.HOSE) { ry = -0.9; p.head = [0, -0.35, 0]; } }
    else if (t < T.THEN) { const w = Math.exp(-(t - T.SPLASH) * 3); p = { armR: [0.6 + 0.8 * w, 0.6, 0], elbowR: 1.6, armL: [0.6 + 0.8 * w, 0.6, 0], elbowL: 1.6, spine: [-0.15 * w, 0, 0], head: [-0.2 * w, 0, 0] }; f = { eyes: t < 28.2 ? 'squeeze' : 'half', mouth: t < 28.2 ? 'wavy' : 'frown', brow: 'worried' }; }
    else if (t < T.FIN) { ry = -1.2; p = { armR: [1.25, -0.35, 0], elbowR: 1.95, armL: [1.25, -0.35, 0], elbowL: 1.95, head: [0, -0.2, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; if (t > T.KO + 0.15) { p = { armR: [0.4, 0.5, 0], elbowR: 1.0, armL: [0.4, 0.5, 0], elbowL: 1.0, head: [0, -0.3, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
    else { ry = -0.5; x = 2.3; z = -1.0; const s = smooth(seg(t, 40.4, 40.8)); p = { armR: [lerp(0.3, 2.2, s), lerp(0.2, 1.25, s), 0], elbowR: lerp(0.3, 2.35, s), armL: [0.1, 0.1, 0] }; f = { eyes: s > 0.5 ? 'happy' : 'wide', mouth: s > 0.5 ? 'grin' : 'o', brow: s > 0.5 ? null : 'up' }; }
    place(c, x, y, z, ry); c.pose(p); face(c, f, t, 0.6);
    sargeSkin.color.copy(sargeSkin0).lerp(new THREE.Color(0xe84a3a), 0.55 * red);
  }
  // machine-gunner
  const firing = (t) => FIRE.some(([a, b]) => t > a && t < b);
  const MGP = mg.position.clone();
  function gunnerUpdate(t) {
    const c = gunner; const x = GUN.x - 0.12, z = GUN.z; let p = { spine: [0.28, 0, 0], legR: [0.35, 0.1], legL: [-0.1, 0.12], kneeR: 0.55, kneeL: 0.35, hipY: -0.14, head: [-0.12, 0, 0] }; let f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    c.group.rotation.order = 'YXZ'; place(c, x, 0, z, Math.PI / 2); c.group.position.y = MOUND_H; c.group.rotation.x = 0;
    const fire = firing(t); const rec = fire ? Math.abs(Math.sin(t * 74)) * 0.025 : 0; mg.position.copy(MGP).add(V3(-rec, 0, 0)); mg.rotation.set(0, Math.PI / 2, 0);
    if (fire) f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
    let handsOn = true;
    if (t > T.NOTICE - 0.2 && t < T.KO) { // bored: yawns, looks around, never notices the tip
      const yawn = t > 36.4 && t < 37.5; p.head = [-0.05, yawn ? 0 : 0.5 * Math.sin((t - 36) * 2.2), 0]; handsOn = !yawn;
      if (yawn) { p.armL = [2.9, 0.35, 0]; p.elbowL = 0.6; p.armR = [0.5, 0.3, 0]; p.elbowR = 0.8; p.spine = [0.05, 0, 0]; f = { eyes: 'closed', mouth: 'scream' }; } else f = { eyes: 'open', mouth: 'flat' }; }
    if (t > T.KO) { const u = easeIn(seg(t, T.KO, T.KO + 0.45)); c.group.rotation.x = -0.9 * u + bump(t, T.KO + 0.45, 0.04, 20, 8); c.group.position.x = x - 0.05 * u; /* slumps against the back wall, head stays outside the bricks */ handsOn = false;
      p = { spine: [-0.1, 0, 0], head: [-0.3, 0, 0.2], armR: [1.4, 0.9, 0], elbowR: 0.3, armL: [1.4, 0.9, 0], elbowL: 0.3, legR: [1.0 * u, 0.1], legL: [0.6 * u, 0.15], kneeR: 0.3, kneeL: 0.5, hipY: -0.05 }; f = { eyes: t < T.KO + 0.12 ? 'wide' : 'x', mouth: 'wavy' }; }
    c.pose(p); c.group.updateMatrixWorld(true);
    if (handsOn) { mg.updateMatrixWorld(true); let b = reach(c, 0, p, mg.localToWorld(V3(0, -0.06, -0.02)), FIST, 1); reach(c, 1, b, mg.localToWorld(V3(0.0, 0.08, 0.16)), FIST, 1); }
    face(c, f, t, 1.7);
  }
  function updateAll(t) { heroUpdate(t); comAUpdate(t); comBUpdate(t); sargeUpdate(t); gunnerUpdate(t); }
  // capture head transforms at the hit moments (for the knocked-off helmets)
  for (const K of knock) { updateAll(K.tHit - 1e-3); K.ch.group.updateMatrixWorld(true); K.M = K.ch.head.matrixWorld.clone(); }
  const muzzleW = () => { mg.updateMatrixWorld(true); return mg.localToWorld(V3(0, 0.03, 0.92)); };
  updateAll(T.SHOT); hero.group.updateMatrixWorld(true); const TIP0 = rifle.localToWorld(barrelPoint(1, 1)[0]); const TIPD = barrelPoint(1, 1)[1].applyQuaternion(rifle.getWorldQuaternion(new THREE.Quaternion())).normalize();
  updateAll(T.KO - 1e-3); const KO_P = knock[1].ch.head.localToWorld(V3(0, 0.62, 0.0));
  updateAll(T.HIT1 - 1e-3); const HIT1_P = comA.head.localToWorld(V3(0, 0.62, 0));
  const bulletAt = (tt) => { if (tt < T.SHOT || tt > T.KO) return null; const u = seg(tt, T.SHOT, T.KO); const p = V3().lerpVectors(TIP0, KO_P, u); return [p, V3().subVectors(KO_P, TIP0).normalize()]; };
  // tracer target per burst index
  const tracerTarget = (kind, j, mz) => { const h1 = hash(j * 1.7 + 3), h2 = hash(j * 3.1 + 1);
    if (kind === 'miss') return V3(lerp(1.2, 3.5, h1), lerp(1.85, 2.4, h2), lerp(-0.3, 0.6, hash(j * 5.3)));
    if (j % 3 === 0) return V3(WALL.x0 + 0.02, WALL.h - 0.06 - h2 * 0.15, lerp(-2.6, -0.2, h1)); // hits the wall top
    return V3(lerp(1, 5, h1), lerp(2.6, 3.0, h2), lerp(-3.0, -0.6, hash(j * 7.7))); };
  const hoseCurve = (t) => { const L = hoseOn(t) ? hoseLift(t) : 0; comB.group.updateMatrixWorld(true); const hand = comB.hands[0].localToWorld(V3(0, -0.05, 0.02)); const rest = V3(CB.x - 0.2, 0.04, CB.z + 0.35); const end = rest.clone().lerp(hand, L);
    const pts = [TAP.clone().add(V3(0, -0.05, 0.12)), V3(TAP.x, 0.3, TAP.z + 0.38), V3(TAP.x - 0.03, 0.26, TAP.z + 0.58), V3(TAP.x - 0.12, 0.04, TAP.z + 0.9), V3(TAP.x - 0.3, 0.04, -3.6), V3(CB.x + 0.3, 0.04, -2.6), V3(CB.x - 0.1, 0.04, CB.z - 0.2), V3().lerpVectors(V3(CB.x - 0.25, 0.04, CB.z + 0.1), end.clone().add(V3(0, -0.35, -0.05)), L), end];
    return { curve: new THREE.CatmullRomCurve3(pts), end }; };
  const nozzleDir = (t) => { const fw = V3(-0.35, 0.18, -1).normalize(); const bend = smooth(seg(t, T.BENDH, T.BENDH + 0.25)); const { end } = hoseCurve(t); const toS = sargeFace().sub(end).normalize(); return fw.lerp(toS, bend).normalize(); };

  return {
    render(t) {
      updateAll(t); world.update(t); helmetsUpdate(t);
      // ---- hose & water ----
      { const { curve, end } = hoseCurve(t); hose.geometry.dispose(); hose.geometry = new THREE.TubeGeometry(curve, 80, 0.022, 10, false);
        const d = hoseOn(t) ? nozzleDir(t) : V3(-0.3, 0, 1).normalize(); nozzle.position.copy(end); nozzle.quaternion.setFromUnitVectors(V3(0, 1, 0), hoseOn(t) && hoseLift(t) > 0.5 ? d : V3(-0.3, 0, 1).normalize());
        let n = 0; const flow = t > T.HOSE && t < 27.85; if (flow) { const sf = sargeFace(); for (let i = 0; i < 90; i++) { const age = ((t * 2.2 + i / 90) % 1) * 0.55; if (t - age < T.HOSE) continue; const tb = t - age; const db = nozzleDir(tb); const p0 = hoseCurve(tb).end.add(db.clone().multiplyScalar(0.12));
            const v = 4.2; const p = p0.clone().add(db.clone().multiplyScalar(v * age)); p.y -= 4.9 * age * age; if (p.y < 0.02) continue; if (tb > T.SPLASH - 0.1 && p.distanceTo(sf) < 0.22) continue;
            const s = 0.7 + hash(i) * 0.6; m4.compose(p, qq.identity(), V3(s, s, s)); water.setMatrixAt(n++, m4); } }
        water.count = n; water.instanceMatrix.needsUpdate = true; water.visible = n > 0; }
      // ---- tracers ----
      { let n = 0; const mz = muzzleW(); FIRE.forEach(([a, b, kind], bi) => { if (t < a || t > b + TLIFE) return; const j0 = Math.max(0, Math.floor((t - TLIFE - a) / RATE)), j1 = Math.floor((Math.min(t, b) - a) / RATE);
          for (let j = j0; j <= j1; j++) { const t0 = a + j * RATE; const age = t - t0; if (age < 0 || age > TLIFE) continue; const tg = tracerTarget(kind, j + bi * 100, mz); const p = V3().lerpVectors(mz, tg, age / TLIFE); qq.setFromUnitVectors(V3(0, 0, 1), V3().subVectors(tg, mz).normalize()); m4.compose(p, qq, V3(1, 1, 1)); if (n < 40) tracers.setMatrixAt(n++, m4); } });
        tracers.count = n; tracers.instanceMatrix.needsUpdate = true; tracers.visible = n > 0; }
      // ---- muzzle flashes ----
      { const fl = mg.userData.flash; fl.visible = firing(t) && hash(Math.floor(t * 30)) > 0.3; fl.scale.setScalar(0.3 + hash(Math.floor(t * 30) + 7) * 0.25); fl.material.rotation = hash(Math.floor(t * 30)) * 6;
        flashL.intensity = 0; if (fl.visible) { flashL.position.copy(muzzleW()); flashL.intensity = 3; }
        tipFlash.visible = t > T.SHOT && t < T.SHOT + 0.1; if (tipFlash.visible) { tipFlash.position.copy(TIP0).add(TIPD.clone().multiplyScalar(0.12)); tipFlash.scale.setScalar(0.45); flashL.position.copy(TIP0); flashL.intensity = 5; } }
      // ---- bullets ----
      { const b = bulletAt(t); bullet.visible = !!b; if (b) { bullet.position.copy(b[0]); bullet.quaternion.setFromUnitVectors(V3(0, 0, 1), b[1]); bullet.userData.trail.scale.y = Math.min(1.6, (t - T.SHOT) * 10); bullet.scale.setScalar(1.6); }
        // the comrade's helmet hit: a bullet from the gun
        if (t > 15.42 && t < T.HIT1) { const mz = muzzleW(); const u = seg(t, 15.42, T.HIT1); bullet.visible = true; bullet.position.lerpVectors(mz, HIT1_P, u); bullet.quaternion.setFromUnitVectors(V3(0, 0, 1), V3().subVectors(HIT1_P, mz).normalize()); bullet.userData.trail.scale.y = 1.6; bullet.scale.setScalar(1.6); }
        // X-ray: bullet travelling along the bent tube, then out of the tip
        tubeBullet.visible = t > T.BUL && t < 29.35; if (tubeBullet.visible) { const s = easeIn(seg(t, T.BUL, T.BUL1)); if (t < T.BUL1) { const [p, d] = barrelPoint(1, s); tubeBullet.position.copy(p); tubeBullet.quaternion.setFromUnitVectors(V3(0, 0, 1), d); }
          else { const [p, d] = barrelPoint(1, 1); tubeBullet.position.copy(p).add(d.clone().multiplyScalar((t - T.BUL1) * 1.6)); tubeBullet.quaternion.setFromUnitVectors(V3(0, 0, 1), d); } } }
      // ---- mirror ----
      { const on = t > 32.9 && t < T.FIN; mirror.visible = on; mirror.scale.setScalar(on ? easeOutBack(seg(t, 32.9, 33.3), 2) + 1e-4 : 1);
        if (on) { hero.group.updateMatrixWorld(true); const wp = mirror.getWorldPosition(V3()); const n = V3(-1, 0.1, -1).normalize(); const pq = mirror.parent.getWorldQuaternion(new THREE.Quaternion()); const look = new THREE.Object3D(); look.position.copy(wp); look.lookAt(wp.clone().add(n)); mirror.quaternion.copy(pq.invert().multiply(look.quaternion));
          mirrorCam.position.copy(wp); mirrorCam.lookAt(GUN.x + 0.1, MOUND_H + 1.15, GUN.z); mirrorCam.updateMatrixWorld(); if (t > 33.0 && t < 34.7) { mirrorGlass.visible = false; renderer.setRenderTarget(mirrorRT); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null); mirrorGlass.visible = true; } } }
      // ---- danger sector ----
      { const k = Math.min(seg(t, 19.25, 19.6), 1 - seg(t, 20.95, 21.15)); sector.visible = k > 0; sector.material.opacity = 0.42 * k * (0.85 + 0.15 * Math.sin(t * 9)); }
      // ---- particles: wall hits (dust + brick chips), shells, sparks ----
      { let np = 0, nc = 0, ns = 0, nsh = 0; const put = (pos, sc, col, op) => { if (np >= puffs.length) return; const s = puffs[np++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        const mz = muzzleW();
        FIRE.forEach(([a, b, kind], bi) => { for (let j = 0; a + j * RATE < b; j++) { const ti = a + j * RATE + TLIFE; const u = t - ti; if (u < 0 || u > 0.6) continue; const tg = tracerTarget(kind, j + bi * 100, mz); if (kind !== 'over' || j % 3 !== 0) continue;
            put(tg.clone().add(V3(-0.1 - u * 0.3, u * 0.5, 0)), 0.2 + u * 0.7, 0xc8a888, 0.7 * (1 - u / 0.6));
            for (let i = 0; i < 6; i++) { const aa = hash(i + j * 13) * 6.28; const v = V3(-1.2 - hash(i * 3 + j) * 1.5, 1.5 + hash(i * 7 + j) * 2.5, Math.cos(aa) * 1.2); const p = tg.clone().add(v.clone().multiplyScalar(u)); p.y -= 4.9 * u * u; if (p.y < 0.02 || nc >= 160) continue; qq.setFromEuler(eu.set(u * 9 + i, u * 7, 0)); m4.compose(p, qq, V3(1, 1, 1)); chips.setMatrixAt(nc++, m4); } } });
        // ejected shells at the gun
        if (firing(t) || (t > 16.42 && t < 17.9)) for (let i = 0; i < 6; i++) { const u = ((t * 3 + i / 6) % 1) * 0.35; const p = mz.clone().add(V3(-0.7 + u * -0.4, u * 1.6 - 4.9 * u * u, 0.15 + u * 0.8)); if (nsh < 30 && firing(t - u)) { qq.setFromEuler(eu.set(u * 20, u * 13, 0)); m4.compose(p, qq, V3(1, 1, 1)); shells.setMatrixAt(nsh++, m4); } }
        // helmet hit sparks (comrade, gunner)
        for (const [th, P] of [[T.HIT1, HIT1_P], [T.KO, KO_P]]) { const u = t - th; if (u < 0 || u > 0.35) continue; for (let i = 0; i < 26; i++) { const aa = hash(i * 7 + th) * 6.283, el = hash(i * 3 + th) * 1.4 - 0.2; const v = 2 + hash(i + th) * 2.5; const p = P.clone().add(V3(Math.cos(aa) * Math.cos(el) * v * u, Math.sin(el) * v * u - 4.9 * u * u, Math.sin(aa) * Math.cos(el) * v * u)); qq.setFromEuler(eu.set(aa, el, 0)); const s = 1 - u / 0.35; m4.compose(p, qq, V3(s, s, s)); if (ns < 80) sparks.setMatrixAt(ns++, m4); } }
        // tip shot smoke, splash on the sergeant, snap puff
        if (t > T.SHOT && t < T.SHOT + 1.0) { const u = t - T.SHOT; for (let i = 0; i < 5; i++) put(TIP0.clone().add(TIPD.clone().multiplyScalar(0.15 + u * (0.3 + i * 0.15))).add(V3(0, u * 0.3, 0)), 0.15 + u * 0.4, 0xe8e4dc, 0.6 * (1 - u)); }
        if (t > T.SPLASH && t < 28.0) { const sf = sargeFace(); for (let i = 0; i < 5; i++) { const u = ((t * 2.5 + i / 5) % 1); put(sf.clone().add(V3(Math.cos(i * 2) * 0.2 * (1 + u), 0.1 + u * 0.25, Math.sin(i * 2) * 0.15)), 0.12 + u * 0.15, 0x9ad8ff, 0.6 * (1 - u)); } }
        if (t > T.SNAP && t < T.SNAP + 0.6) { const u = (t - T.SNAP) / 0.6; hero.group.updateMatrixWorld(true); const bp = rifle.localToWorld(V3(0, 0.08, RIFLE.BEND_Z)); for (let i = 0; i < 6; i++) put(bp.clone().add(V3(Math.cos(i) * u * 0.25, u * 0.25, Math.sin(i) * u * 0.25)), 0.08 + u * 0.2, 0xffffff, 0.6 * (1 - u)); }
        if (t > T.KO && t < T.KO + 1.0) { const u = t - T.KO; for (let i = 0; i < 6; i++) put(V3(GUN.x - 0.6 + Math.cos(i) * u * 0.6, MOUND_H + 0.3 + u * 0.4, GUN.z + Math.sin(i) * u * 0.6), 0.3 + u * 0.6, 0xc8b8a0, 0.6 * (1 - u)); }
        for (let i = np; i < puffs.length; i++) puffs[i].visible = false;
        chips.count = nc; chips.instanceMatrix.needsUpdate = true; chips.visible = nc > 0; sparks.count = ns; sparks.instanceMatrix.needsUpdate = true; sparks.visible = ns > 0; shells.count = nsh; shells.instanceMatrix.needsUpdate = true; shells.visible = nsh > 0; }
      // ---- lights follow the action ----
      const [cp1, ct1, fov] = camAt(t); { const tg = V3(ct1[0], 0.8, ct1[2]); key.target.position.copy(tg); key.position.copy(tg).add(V3(7, 11, 8)); fill.target.position.copy(tg); }
      // ---- grade: sepia flashback while the sergeant tells, blue X-ray ----
      grade.uniforms.time.value = t;
      const sep = Math.min(seg(t, 12.6, 13.1), 1 - seg(t, 17.3, 17.6)); const wnd = (a, b) => Math.max(0, Math.min(seg(t, a, a + 0.15), 1 - seg(t, b - 0.15, b))); const xk = Math.max(wnd(T.SEE + 0.12, T.HOSE - 0.15), wnd(T.BUL - 0.15, T.SAID - 0.1));
      grade.uniforms.tint.value.set(lerp(1, 1.12, sep) * lerp(1, 0.82, xk), lerp(1, 0.98, sep) * lerp(1, 0.92, xk), lerp(1, 0.78, sep) * lerp(1, 1.12, xk)); grade.uniforms.sat.value = lerp(1.15, 0.45, sep); grade.uniforms.contrast.value = 1.06;
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = flp(T.SNAP, 0.06, 0.3) + flp(T.HIT1, 0.06, 0.3) + flp(T.SHOT, 0.06, 0.35) + flp(T.KO, 0.07, 0.35) + flp(T.CONG, 0.1, 0.25);
      // ---- camera ----
      let cp = cp1, ct = ct1, fv = fov; let [cq0, ctq0, fov0] = camAt(t - 1 / 30);
      const povAt = (tt) => { if (tt < T.POV0 || tt > T.POV1) return null; hero.group.updateMatrixWorld(true); const tg = V3(GUN.x + 0.15, MOUND_H + 1.2, GUN.z); const wp = mirror.getWorldPosition(V3()); wp.add(V3().subVectors(tg, wp).normalize().multiplyScalar(1.0)); const k = 1 - smooth(seg(tt, T.POV0, 35.6)); tg.x += 0; tg.y += Math.sin(tt * 5) * 0.6 * k; tg.z += Math.cos(tt * 3.6) * 1.0 * k; return [wp.toArray(), tg.toArray(), lerp(16, 11, smooth(seg(tt, T.POV0, 35.4)))]; };
      const chaseAt = (tt) => { const b = bulletAt(tt); if (!b || tt < T.SHOT + 0.02) return null; const [p, d] = b; const side = V3(-d.z, 0, d.x).normalize(); const u = seg(tt, T.SHOT, T.KO); return [p.clone().sub(d.clone().multiplyScalar(0.6 + 0.5 * (1 - u))).add(V3(0, 0.12, 0)).add(side.multiplyScalar(0.12)).toArray(), p.clone().add(d.clone().multiplyScalar(2.0)).toArray(), 50]; };
      for (const fn of [povAt, chaseAt]) { const c = fn(t); if (c) { [cp, ct, fv] = c; const c0 = fn(t - 1 / 30); if (c0) [cq0, ctq0, fov0] = c0; } }
      cam.position.set(...cp); cam.lookAt(...ct); cam.fov = fv;
      if (!DBG && !povAt(t)) { const d = Math.min(20, Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2])); const amp = 0.003 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fv * (1 - 0.05 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cq0); camPrev.lookAt(...ctq0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const shake = bump(t, T.SNAP, 0.02, 45, 7) + bump(t, T.HIT1, 0.03, 45, 7) + bump(t, T.SHOT, 0.03, 45, 8) + bump(t, T.KO, 0.04, 40, 6) + (firing(t) && !povAt(t) && Math.hypot(cp[0] - GUN.x, cp[2] - GUN.z) < 6 ? Math.sin(t * 90) * 0.006 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      // motion blur from camera motion (whips only)
      const fp = V3(...ct); const a = fp.clone().project(cam), b = fp.clone().project(camPrev); const velS = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (velS.length() > 0.03) velS.setLength(0.03);
      const jump = Math.hypot(cp[0] - cq0[0], cp[1] - cq0[1], cp[2] - cq0[2]); const isCut = CUTS.some((c) => Math.abs(t - c) < 0.04) || (!!chaseAt(t) !== !!chaseAt(t - 1 / 30)) || (!!povAt(t) !== !!povAt(t - 1 / 30));
      if (jump > 3 || isCut || chaseAt(t) || povAt(t)) velS.set(0, 0);
      const vl = velS.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) velS.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(velS).multiplyScalar(-0.9);
      if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      // ---- HUD ----
      const P = (v) => hud.proj(v, cam);
      hero.group.updateMatrixWorld(true);
      hud.draw(t, cam, { hero, comA, comB, sarge, gunner, pov: !!povAt(t), chase: !!chaseAt(t),
        tip: P(rifle.localToWorld(barrelPoint(1, 1)[0])), bendPt: P(rifle.localToWorld(barrelPoint(1, 0.5)[0])), barrelMid: P(rifle.localToWorld(barrelPoint(1, 0.3)[0])),
        mirrorPt: P(mirror.getWorldPosition(V3())), nestPt: P(V3(GUN.x, MOUND_H + 0.5, GUN.z)), mgPt: P(muzzleW()), sargeFace: P(sargeFace()), nozzle: P(hoseCurve(t).end),
        hitPt: P(HIT1_P), koPt: P(KO_P), shotPt: P(TIP0), helmA: P(comA.helm.position), safePt: P(V3(2.2, 0, -2.6)), wallTop: P(V3(-0.2, WALL.h, -0.8)),
        tubePts: [0, 0.2, 0.4, 0.55, 0.7, 0.85, 1].map((s) => P(rifle.localToWorld(barrelPoint(1, s)[0]))), exitPt: P(rifle.localToWorld(barrelPoint(1, 1)[0].add(barrelPoint(1, 1)[1].multiplyScalar(0.7)))) });
    },
  };
}
