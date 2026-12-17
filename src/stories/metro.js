// «Как выжить в метро» — станция метро в разрезе, пластилиновый герой, 9:16, 30 fps. Времена = время озвучки (audio/metro_voice.mp3).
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
import { MetroHUD } from './metro_hud.js';
import { M, V3, sm, metal, box, cyl, shadowAll, makeStation, makeSectionCaps, makeTrain, glowSprite, makeDispatcher, DISP, makeScarf, makePonytail, makeHeadset, makeSkeleton, makePhone } from './metro_models.js';

export const DURATION = 51.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = QS.get('st') != null ? +QS.get('st') : null;

// ---------- key times (voice) ----------
export const T = {
  FALL: 0.75, LAND: 1.6, GETUP: 2.2, PANIC: 2.6, FREEZE: 3.5, UNFREEZE: 4.25,
  NO: 4.42, HANDS: 5.1, LEG: 6.0, UNDER: 7.06, CR: 8.16, VOLT: 9.22, STEPON: 10.72, ZAP: 10.76, DEAD: 12.22, FALLZ: 12.95, TOK: 13.2,
  RW0: 13.58, RW1: 14.3,
  S1: 14.9, HELP: 15.38, ATT: 16.22,
  S2: 17.44, LOOK: 17.74, WALK0: 18.96, WALK1: 21.2, END: 21.58, STOPS: 22.92, STRIPE: 24.42, MARK: 24.98, REACH: 26.36,
  S3: 26.88, SEC: 27.84, TRAY: 30.0, RAILS: 30.34, DANGER: 31.4, HOP: 31.75, LIE0: 32.3, LIE: 32.86,
  IMP: 33.24, FACE: 34.04, GRAB: 34.86, CLOTH: 36.1, HAIR: 36.58, CROSS: 37.22, STOP: 38.9,
  WIT: 39.48, DRIVER: 40.9, RADIO: 41.6, DISP: 42.8, OFF: 43.64, ELEC: 44.08, CRAIL: 44.76, STAFF: 45.82, OUT: 46.2, UPR: 47.0, PULL: 47.56, ONPL: 48.2, SAVED: 48.38,
};
// state time: freeze-frame on «не паникуйте», VHS rewind on «поэтому лучше сделайте так»
function stateT(t) {
  if (DBT != null) return DBT;
  if (t >= T.FREEZE && t < T.UNFREEZE) return T.FREEZE;
  if (t >= T.RW0 && t < T.RW1) return lerp(13.5, T.NO, smooth(seg(t, T.RW0, T.RW1)));
  return t;
}
// train head position (stops at XEND)
const TR0 = 31.4, TRD = 52; const trainX = (t) => (t < TR0 ? -300 : t < T.STOP ? M.XEND - TRD * Math.pow(1 - seg(t, TR0, T.STOP), 2) : M.XEND);
const trainV = (t) => (t < TR0 || t >= T.STOP ? 0 : 2 * TRD * (1 - seg(t, TR0, T.STOP)) / (T.STOP - TR0));
const sectionOn = (t) => t >= 28.0 && t < 39.6;
const bump = (t, t0, amp, f = 9, dec = 6) => (t < t0 ? 0 : Math.sin((t - t0) * f) * Math.exp(-(t - t0) * dec) * amp);

// ---------- shaders ----------
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs*0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera keys: [t, pos, target, fov, ease] ----------
const HX = -10; // hook spot
const D = [DISP.x, DISP.y, DISP.z]; const dp = (p) => [p[0] + D[0], p[1] + D[1], p[2] + D[2]];
const CK = [
  [0.0, [-8.75, 1.85, 1.15], [-10.05, 1.95, -1.8], 42],
  [0.7, [-8.6, 1.85, 1.6], [-10.05, 1.8, -1.6], 44],
  [1.2, [-8.3, 2.3, 3.0], [-10.0, 1.1, -0.9], 46],
  [1.65, [-8.7, 1.9, 2.5], [-10.0, 0.3, -0.45], 46],
  [2.5, [-8.8, 1.6, 3.3], [-10.0, 0.55, 0.3], 46],
  [2.95, [-9.9, 1.6, 5.8], [-10.1, 0.8, 0.6], 52],
  [3.5, [-9.75, 1.35, 4.5], [-10.0, 0.9, 0.7], 42],
  [4.42, [-9.7, 1.35, 4.3], [-10.0, 0.9, 0.7], 42],
  [5.3, [-7.3, 1.7, 2.7], [-10.0, 0.9, -1.2], 44],
  [7.0, [-7.6, 1.6, 2.3], [-10.0, 0.7, -1.4], 42],
  [7.6, [-8.3, 0.62, 0.6], [-10.3, 0.3, -1.9], 50, 'whip'],
  [10.5, [-8.5, 0.6, 0.4], [-10.25, 0.3, -1.9], 48],
  [11.1, [-7.2, 1.5, 2.4], [-10.0, 0.75, -1.3], 44, 'whip'],
  [12.95, [-7.2, 1.55, 2.6], [-10.0, 0.7, -1.2], 44],
  [13.55, [-6.9, 1.8, 3.4], [-10.2, 0.3, -0.1], 46],
  [13.58, [-8.4, 1.45, 4.4], [-10.0, 0.8, 0.0], 46, 'cut'],
  [14.85, [-8.5, 1.35, 4.3], [-10.0, 0.9, 0.3], 44],
  [15.4, [-8.8, 0.75, 4.7], [-10.25, 1.75, -2.0], 44, 'whip'],
  [17.3, [-9.0, 0.7, 5.0], [-10.25, 1.85, -2.4], 46],
  [17.95, [-6.6, 1.95, 2.0], [-30, 0.1, -2.6], 40, 'whip'],
  [18.9, [-6.8, 1.9, 1.95], [-30, 0.1, -2.6], 38],
  [19.4, [-8.18, 1.25, 5.3], [-8.78, 0.95, 0.3], 46, 'whip'],
  [21.2, [-3.2, 1.25, 5.3], [-3.8, 0.95, 0.3], 46, 'lin'],
  [21.85, [-7.8, 1.7, 1.6], [4.0, 0.5, 0.0], 46, 'whip'],
  [23.4, [-7.4, 1.75, 1.55], [4.0, 0.55, 0.0], 44],
  [24.0, [-2.9, 2.05, 0.95], [0.0, 2.95, -1.95], 42, 'whip'],
  [25.5, [-2.7, 2.15, 0.85], [0.0, 3.05, -2.0], 40],
  [26.2, [-2.7, 1.9, 2.7], [0.0, 0.0, 1.0], 44],
  [26.86, [-2.6, 1.95, 2.75], [0.0, 0.05, 1.0], 44],
  [27.35, [-2.3, 2.7, 2.9], [-4.3, -0.3, 0.0], 46, 'whip'],
  [27.84, [-2.3, 2.65, 2.85], [-4.3, -0.3, 0.0], 46],
  [28.35, [2.3, 0.75, 0.35], [-6.0, 0.15, 0.4], 46, 'whip'],
  [31.2, [2.0, 0.7, 0.3], [-6.0, 0.1, 0.3], 46],
  [33.0, [1.4, 0.55, 0.2], [-6.0, -0.05, -0.05], 46],
  [37.0, [1.0, 0.45, 0.15], [-6.0, -0.1, 0.0], 44],
  [38.9, [1.3, 0.6, 0.2], [-6.0, 0.0, -0.05], 46],
  [39.5, [1.3, 0.62, 0.2], [-6.0, 0.0, -0.05], 46],
  [39.95, [6.9, 2.5, 2.6], [0.4, 1.7, -1.5], 54, 'whip'],
  [41.4, [6.5, 2.4, 2.35], [0.3, 1.75, -1.35], 52],
  [42.1, [3.4, 2.5, 1.2], [-1.0, 2.25, 0.4], 40],
  [42.78, [3.2, 2.5, 1.1], [-1.0, 2.25, 0.4], 40],
  [42.8, dp([3.7, 1.95, 2.1]), dp([0.85, 1.1, -1.3]), 48, 'cut'],
  [44.74, dp([3.5, 1.9, 1.85]), dp([0.9, 1.15, -1.35]), 46],
  [44.76, [4.4, 0.6, 0.45], [2.0, 0.25, -1.95], 44, 'cut'],
  [45.8, [4.2, 0.55, 0.25], [2.0, 0.25, -1.95], 42],
  [46.3, [6.6, 2.0, 3.4], [1.0, 0.25, -0.5], 50, 'whip'],
  [47.3, [7.0, 2.3, 3.0], [1.8, 0.9, -1.4], 48],
  [48.2, [6.7, 2.35, 2.7], [1.8, 1.25, -1.7], 44],
  [51.5, [7.0, 2.6, 3.1], [1.8, 1.75, -2.1], 46],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camAt(t) {
  if (t <= CK[0][0]) return CK[0];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { if (b[4] === 'cut') return a;
      const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : b[4] === 'lin' ? u : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]).concat([T.FREEZE, T.UNFREEZE, T.RW0, T.RW1]);
const BEATS = [T.LAND, T.FREEZE, T.STEPON, T.DEAD, T.S1, T.HELP, T.S2, T.STOPS, T.MARK, T.S3, T.TRAY, T.DANGER, T.LIE, T.FACE, T.CROSS, T.STOP, T.WIT, T.OFF, T.PULL, T.SAVED];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  renderer.localClippingEnabled = true;
  const CLIPP = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6); const CLIP = [CLIPP];
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1c1814); scene.fog = new THREE.Fog(0x1c1814, 26, 70);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 400); const camPrev = cam.clone(); scene.add(cam);
  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xfff2dc, 0x6a5a4a, 1.2); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const key = new THREE.DirectionalLight(0xfff0dc, 1.7); scene.add(key.target); key.castShadow = true; key.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8d8ff, 0.45); scene.add(fill); scene.add(fill.target);
  const platL = []; for (const x of [-12, -4, 2]) { const l = new THREE.PointLight(0xffe8c0, 6, 14, 1.3); l.position.set(x, 4.2, -3.5); scene.add(l); platL.push(l); }
  const trayL = new THREE.PointLight(0xfff0d8, 0, 4, 1.5); scene.add(trayL);
  const trainL = new THREE.PointLight(0xfff2d0, 0, 22, 1.2); scene.add(trainL);
  const sparkL = new THREE.PointLight(0x8ab8ff, 0, 5, 1.5); scene.add(sparkL);

  // ---------- world ----------
  const st = makeStation(); scene.add(st); const SU = st.userData;
  const caps = makeSectionCaps(SU.cutM, SU.soilM); scene.add(caps);
  const train = makeTrain(3); scene.add(train); const TU = train.userData;
  const glows = [glowSprite(0xfff0c8, 1.6), glowSprite(0xfff0c8, 1.6)]; glows.forEach((g) => scene.add(g));
  const room = makeDispatcher(); scene.add(room); const RU = room.userData;
  // train section cap: car body ring (shown when car 1 crosses XS)
  const trainCap = (() => { const { W: w } = { W: 1.35 }; const s = new THREE.Shape(); const sh = (pts) => pts; const o = [[w, 0.92], [w, 3.45], [0.9, 3.72], [-0.9, 3.72], [-w, 3.45], [-w, 0.92]];
    s.moveTo(-o[0][0], o[0][1]); for (const p of o.slice(1)) s.lineTo(-p[0], p[1]); s.closePath();
    const hl = new THREE.Path(); const ii = [[w - 0.07, 1.12], [w - 0.07, 3.4], [0.85, 3.62], [-0.85, 3.62], [-(w - 0.07), 3.4], [-(w - 0.07), 1.12]]; hl.moveTo(-ii[0][0], ii[0][1]); for (const p of ii.slice(1)) hl.lineTo(-p[0], p[1]); hl.closePath(); s.holes.push(hl);
    const g = new THREE.ShapeGeometry(s); g.rotateY(Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a96a6, roughness: 0.6 })); m.position.x = M.XS - 0.003; m.visible = false; scene.add(m); return m; })();

  // ---------- characters ----------
  const people = [];
  const mk = (o, sc = 0.74) => { const c = new Char3D({ smooth: true, ...o }); scene.add(c.group); c.group.scale.setScalar(sc); people.push(c); return c; };
  const hero = mk({ coat: '#f2a23a', pants: '#2c3858', shoes: '#e8e8e8', sole: '#c8302a', coatLen: 0, hair: '#4a2a18', skin: '#f2c49b', cuff: '#f2a23a', shoeStripe: '#c8302a' });
  const P1 = mk({ coat: '#c8405a', pants: '#2a2a3a', skirt: '#3a3a5a', hair: '#8a4a22', skin: '#f2c49b', shoes: '#3a1a1a', coatLen: 0.2, hat: 'bonnet', hatColor: '#e8d0a0' }, 0.7);
  const P2 = mk({ coat: '#7a6a52', pants: '#4a4238', hat: 'flatcap', hatColor: '#5a5040', hair: '#d8d8d8', mustache: '#e8e8e8', skin: '#eab896', coatLen: 0.32, buttons: '#2a2a2a' }, 0.72);
  const P3 = mk({ coat: '#3aa86a', pants: '#3a4a6a', hair: '#1a1a1a', skin: '#c88a5a', shoes: '#f2f2f2', coatLen: 0 }, 0.73);
  const drv = mk({ coat: '#2a3a5a', pants: '#2a3a5a', hat: 'peaked', hatColor: '#2a3a5a', hair: '#3a2a1a', skin: '#f2c49b', coatLen: 0.1, mustache: '#3a2a1a', buttons: '#d8b040' }, 0.72);
  const dsp = mk({ coat: '#e8eef2', pants: '#3a3a4a', hair: '#6a3a1a', skin: '#eab896', coatLen: 0, cuff: '#e8eef2' }, 0.74);
  const S1 = mk({ coat: '#2f5fae', pants: '#24345a', hat: 'helmet', hatColor: '#f2f2f2', hair: '#3a2a1a', skin: '#e8b48a', shoes: '#1a1a1a', sole: '#111111', coatLen: 0.1 }, 0.76);
  const S2 = mk({ coat: '#2f5fae', pants: '#24345a', hat: 'helmet', hatColor: '#f2f2f2', hair: '#6a3a1a', skin: '#f2c49b', shoes: '#1a1a1a', sole: '#111111', coatLen: 0.1, mustache: '#5a3a1a' }, 0.76);
  for (const r of [S1, S2]) { const stM = sm(0xd8f040, { roughness: 0.3, metalness: 0.2, emissive: 0x405010 }); for (const y of [0.2, 0.44]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.222, 0.05, 28), stM); b.scale.z = 0.75; b.position.y = y; r.spine.add(b); } }
  const headset = makeHeadset(); dsp.head.add(headset);
  const handset = new THREE.Group(); { const hm = sm(0x1a1a1a, { roughness: 0.5 }); box(handset, 0.07, 0.13, 0.05, hm, 0, 0, 0, 0.02); const gr = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 12), sm(0x555555)); gr.rotation.x = Math.PI / 2; gr.position.set(0, -0.035, 0.028); handset.add(gr); } handset.position.set(0, -0.17, 0.02); handset.visible = false; drv.hands[0].add(handset);
  const scarf = makeScarf(); scarf.position.set(0, 0.62, 0); hero.spine.add(scarf); const SC = scarf.userData.segs;
  const pony = makePonytail('#4a2a18'); pony.position.set(0, 0.52, -0.27); hero.head.add(pony); const PT = pony.userData.segs;
  const phone = makePhone(canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3aa8ff'); gr.addColorStop(1, '#8a5ad8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); })); phone.scale.setScalar(1.4); scene.add(phone);
  const p3phone = makePhone(canvasTex(32, 64, (g, w, h) => { g.fillStyle = '#2a9a3a'; g.fillRect(0, 0, w, h); })); p3phone.scale.setScalar(1.3); P3.hands[0].add(p3phone); p3phone.position.set(0, -0.08, 0.03); p3phone.rotation.x = -0.3;
  // clay look (bump + tone) on everyone
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshBasicMaterial || o.material.emissive?.r > 0.1 || o.material.map) return; const m = o.material; done.add(m); m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; }); }
  for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // x-ray (electric shock): skeleton + translucent body
  const skel = makeSkeleton(hero); const xrayM = new THREE.MeshBasicMaterial({ color: 0x3a7aff, transparent: true, opacity: 0.38, depthWrite: false, toneMapped: false });
  const heroMeshes = []; hero.group.traverse((o) => { if (o.isMesh && !skel.includes(o)) heroMeshes.push([o, o.material]); });
  const heroBody = heroMeshes.map(([o]) => o).filter((o) => o !== hero.faceMesh);
  const sootCols = []; { const seen = new Set(); for (const [o, m] of heroMeshes) if (!seen.has(m) && m.color) { seen.add(m); sootCols.push([m, m.color.clone()]); } }

  // ---------- particles ----------
  const sparkG = new THREE.BoxGeometry(0.012, 0.08, 0.012); const sparks = new THREE.InstancedMesh(sparkG, new THREE.MeshBasicMaterial({ color: 0xc8e0ff, toneMapped: false }), 200); sparks.frustumCulled = false; scene.add(sparks);
  const fireSp = new THREE.InstancedMesh(sparkG, new THREE.MeshBasicMaterial({ color: 0xffc860, toneMapped: false }), 160); fireSp.frustumCulled = false; scene.add(fireSp);
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 40; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xb8ac98, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const bolts = new THREE.Group(); scene.add(bolts); // 3D lightning along the contact rail (thin emissive zigzags)
  const boltM = new THREE.MeshBasicMaterial({ color: 0xbfe0ff, toneMapped: false }); const boltSegs = []; for (let i = 0; i < 60; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.012), boltM); s.visible = false; bolts.add(s); boltSegs.push(s); }

  // clipping planes for the tray section shot (all world materials; caps are exempt)
  { const seen = new Set(); scene.traverse((o) => { if (!(o.isMesh || o.isSprite || o.isInstancedMesh)) return; let p = o; while (p) { if (p === caps || p === trainCap) return; p = p.parent; } const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (!seen.has(m)) { seen.add(m); m.clippingPlanes = CLIP; m.clipShadows = true; } }); xrayM.clippingPlanes = CLIP; }
  { const an = Math.min(16, renderer.capabilities.getMaxAnisotropy()); scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) if (m[k] && m[k].anisotropy !== an) { m[k].anisotropy = an; m[k].needsUpdate = true; } }); }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.7; ao.normalMaterial.clippingPlanes = CLIP; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.35, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new MetroHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler(), bb = new THREE.Box3();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const visBody = (ch, list) => list.filter((o) => { let p = o; while (p) { if (!p.visible) return false; if (p === ch.group) return true; p = p.parent; } return true; });
  const boxOf = (ch, list) => { ch.group.updateMatrixWorld(true); bb.makeEmpty(); for (const o of visBody(ch, list)) bb.expandByObject(o, true); return bb; };
  const allMeshes = (ch) => { const a = []; ch.group.traverse((o) => { if (o.isMesh && o !== ch.faceMesh && !skel.includes(o)) a.push(o); }); return a; };
  const bodies = new Map(people.map((p) => [p, allMeshes(p)]));
  const fitFloor = (ch, y) => { const b = boxOf(ch, bodies.get(ch)); ch.group.position.y += y + 0.002 - b.min.y; return b; };
  const qY = (ry) => new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ry);
  const qAx = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a);
  const Q_LIE = qAx(V3(0, 0, 1), -Math.PI / 2).multiply(qY(Math.PI / 2)); // face down, head to +x
  // numeric IK: tune limb (arm: [fwd, out] + elbow; leg: [fwd, out] + knee) so that the hand/foot reaches a world target
  function reach(ch, limb, base, target, k = 1) {
    const arm = limb.startsWith('arm'); const side = limb.endsWith('L') ? 1 : 0; const jk = arm ? (side ? 'elbowL' : 'elbowR') : (side ? 'kneeL' : 'kneeR');
    const tipObj = arm ? ch.hands[side] : ch.feet[side]; const tipL = arm ? V3(0, -0.1, 0) : V3(0, -0.06, 0.05);
    let a = [...(base[limb] || (arm ? [0.3, 0.2, 0] : [0, 0.02]))]; let e = base[jk] ?? (arm ? 0.3 : 0.1); const tip = V3();
    const err = () => { ch.pose({ ...base, [limb]: a, [jk]: e }); ch.group.updateMatrixWorld(true); tipObj.localToWorld(tip.copy(tipL)); return tip.distanceTo(target); };
    let best = err(); for (let it = 0; it < 50; it++) { const s = 0.25 * Math.pow(0.92, it); for (const [i, d] of [[0, s], [0, -s], [1, s], [1, -s], [2, s], [2, -s]]) { const old = i < 2 ? a[i] : e; if (i < 2) a[i] += d; else e = clamp(e + (arm ? d : -d * 0) + (arm ? 0 : d), 0, arm ? 2.5 : 2.4); const v = err(); if (v < best) best = v; else { if (i < 2) a[i] = old; else e = old; } } }
    const p0 = base[limb] || (arm ? [0.1, 0.1, 0] : [0, 0.02]); const out = { ...base, [limb]: arm ? [lerp(p0[0], a[0], k), lerp(p0[1], a[1], k), p0[2] || 0] : [lerp(p0[0], a[0], k), lerp(p0[1], a[1], k)], [jk]: lerp(base[jk] ?? (arm ? 0.15 : 0), e, k) }; ch.pose(out); return out;
  }
  const worldOf = (obj, v = V3()) => { obj.updateMatrixWorld(true); return obj.getWorldPosition(v); };
  const setXray = (on) => { for (const [o, m] of heroMeshes) o.material = on && o !== hero.faceMesh ? xrayM : m; hero.faceMesh.visible = !on; skel.forEach((p) => (p.visible = on)); };
  const setSoot = (k) => { for (const [m, c] of sootCols) m.color.copy(c).lerp(new THREE.Color(0x2a2622), k * 0.8); };
  // scarf tail + ponytail shapes
  const scarfPose = (a0, a1, a2, side = 0) => { SC[0].rotation.set(a0, 0, side); SC[1].rotation.set(a1, 0, side * 0.4); SC[2].rotation.set(a2, 0, side * 0.2); };
  const ponyPose = (a0, a1, sway = 0) => { pony.rotation.set(0.35 + a0, 0, sway); PT[1].rotation.set(a1, 0, sway * 0.5); PT[2].rotation.set(a1 * 0.8, 0, sway * 0.5); PT[3].rotation.set(a1 * 0.6, 0, 0); };

  // ---------- hero ----------
  const STAND = { x: HX, z: 1.15 };
  function heroUpdate(ts, t) {
    const H = hero; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let blinkOK = true; H.group.visible = true; setXray(false); setSoot(0); H.hair.scale.set(1, 1, 1);
    phone.visible = false; scarfPose(0.05, 0.05, 0.05); ponyPose(0, 0.15, Math.sin(t * 2) * 0.1); let lieQ = null, lieFloor = 0, lieMaxX = null;
    if (ts < T.FALL) { // teetering on the platform edge, phone flies
      place(H, HX - 0.05, M.PY, -1.72, 0.18); const w = Math.sin(t * 15);
      p = { armR: [2.2 + w * 0.8, 0.7, 0], elbowR: 0.4 + w * 0.3, armL: [2.2 - w * 0.8, 0.7, 0], elbowL: 0.4 - w * 0.3, spine: [0.18 + 0.12 * Math.sin(t * 9), 0, 0.08 * w], legR: [0.55, 0.1], kneeR: 0.3, legL: [-0.1, 0.05], head: [-0.15, 0, 0.1 * w] };
      f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; scarfPose(-0.3 + w * 0.2, 0.2, 0.2, w * 0.3);
    } else if (ts < T.GETUP) { // falls forward onto the track, face-plant across the rails
      const u = seg(ts, T.FALL, T.LAND); const r = Math.PI / 2 * easeIn(u); place(H, HX - 0.05, 0, -1.72 + 0.55 * u, 0); H.group.quaternion.copy(qAx(V3(1, 0, 0), r)).multiply(qY(0.18));
      p = { armR: [2.7, 0.4, 0], elbowR: 0.2, armL: [2.7, 0.4, 0], elbowL: 0.2, legR: [0.2, 0.1], legL: [-0.2, 0.1], kneeR: 0.4, kneeL: 0.2, head: [-0.3, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false;
      if (ts >= T.LAND) { p = { armR: [2.9, 0.7, 0], elbowR: 0.1, armL: [2.9, 0.7, 0], elbowL: 0.1, legR: [0, 0.15], legL: [0, 0.15], head: [-0.35, 0.3, 0] }; f = { eyes: 'dizzy', mouth: 'wavy' }; }
      H.pose(p); const yA = lerp(M.PY, 0.0, easeIn(u)); const b = boxOf(H, bodies.get(H)); H.group.position.y += (ts >= T.LAND ? 0.0 : yA) - b.min.y + (ts >= T.LAND ? Math.abs(bump(ts, T.LAND, 0.08, 18, 7)) : 0); H.setFace(f); return;
    } else if (ts < T.PANIC) { // gets up
      const u = smooth(seg(ts, T.GETUP, T.PANIC)); H.group.position.set(HX - 0.05, 0, lerp(-1.17, STAND.z, u)); H.group.quaternion.copy(qAx(V3(1, 0, 0), Math.PI / 2 * (1 - u))).multiply(qY(lerp(0.18, 0.3, u)));
      p = mixPose({ armR: [2.9, 0.7, 0], armL: [2.9, 0.7, 0], head: [-0.35, 0.3, 0] }, { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], kneeR: 0.3, kneeL: 0.3, hipY: -0.05 }, u); f = { eyes: 'dizzy', mouth: 'wavy' };
      H.pose(p); const b = boxOf(H, bodies.get(H)); H.group.position.y += lerp(0.0, M.BED, u) - b.min.y; H.setFace(f); return;
    } else if (ts < T.NO) { // panic: runs back and forth screaming (frozen at T.FREEZE), then calms down
      if (ts < T.UNFREEZE) { const ph = (ts - T.PANIC) * 7; const x = HX + 0.4 * Math.sin(ph); const dir = Math.cos(ph) > 0 ? 1 : -1; place(H, x, M.BED, STAND.z, dir * 1.0);
        const r = walkPose(ts * 16, 0.7, 1); p = { ...r, armR: [2.6 + Math.sin(ts * 20) * 0.3, 0.6, 0], elbowR: 0.4, armL: [2.6 - Math.sin(ts * 20) * 0.3, 0.6, 0], elbowL: 0.4, head: [-0.2, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false;
        H.group.position.y += Math.abs(Math.sin(ts * 16)) * 0.06; scarfPose(-0.9, 0.3, 0.3, dir * 0.3); }
      else { place(H, HX, M.BED, STAND.z, 0.25); const k = smooth(seg(ts, T.UNFREEZE, T.NO)); p = { armR: [0.2, 0.3, 0], armL: [0.2, 0.3, 0], spine: [-0.05 * k, 0, 0], head: [-0.1, 0, 0] }; f = { eyes: 'closed', mouth: 'o', brow: 'flat' }; blinkOK = false; }
    } else if (ts < T.RW1 && ts < 13.6) { return heroClimb(ts, t); }
    else if (ts < T.S1) { // after rewind: calm, thinking
      place(H, HX, M.BED, STAND.z, 0.2); p = { armR: [0.9, 0.25, 0.3], elbowR: 2.2, armL: [0.6, 0.1, -0.3], elbowL: 1.6, head: [0.05, 0, 0.12] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' };
    } else if (ts < T.S2) { // shouts for help, then waves
      place(H, HX, M.BED, STAND.z, 0.1); const sh = Math.sin(t * 9);
      if (ts < T.ATT) { p = { armR: [1.45, 0.05, 0.2], elbowR: 2.35, armL: [1.45, 0.05, -0.2], elbowL: 2.35, spine: [-0.15, 0, 0], head: [-0.25, 0, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' }; blinkOK = false; H.group.position.y += Math.max(0, Math.sin(t * 6)) * 0.02; }
      else { p = { armR: [0.35, 2.45 + sh * 0.3, 0], elbowR: 0.3, armL: [0.35, 2.45 - sh * 0.3, 0], elbowL: 0.3, head: [-0.2, 0, 0.1 * sh] }; f = { eyes: 'open', mouth: 'scream', brow: 'up' }; blinkOK = false; H.group.position.y += Math.abs(sh) * 0.04; }
      scarfPose(0.1, 0.1, 0.1, sh * 0.15);
    } else if (ts < T.WALK0) { // looks down the tunnel (-x), hand over eyes
      const k = smooth(seg(ts, T.S2, T.S2 + 0.4)); place(H, HX, M.BED, STAND.z, lerp(0.1, -1.35, k)); p = { armR: [2.5, 0.1, 0.4], elbowR: 2.0, head: [0.05, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
      if (ts > 18.4) { p = { armR: [1.35, 0.35, 0], elbowR: 1.45, head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'smile' }; }
    } else if (ts < T.WALK1) { // walks along the track in the direction of travel (+x)
      const u = seg(ts, T.WALK0, T.WALK1); const x = lerp(HX, -3.8, u); const k = smooth(seg(ts, T.WALK0, T.WALK0 + 0.3)); place(H, x, M.BED, STAND.z, lerp(-1.35, Math.PI / 2 - 0.45, k));
      p = walkPose(ts * 10, 0.5); f = { eyes: 'open', mouth: 'smile', brow: 'angry' }; scarfPose(-0.25, 0.2, 0.2, Math.sin(ts * 10) * 0.1);
    } else if (ts < T.S3) { // at the end of the station: looks at the striped board
      place(H, -3.8, M.BED, STAND.z, Math.PI / 2 - 0.55); p = { head: [-0.3, 0, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' };
      if (ts > T.STRIPE - 0.2 && ts < T.REACH) p = { armR: [2.3, 0.2, 0], elbowR: 0.15, head: [-0.35, 0, 0] };
      if (ts > T.REACH) p = { armR: [1.2, 0.15, 0], elbowR: 0.2, spine: [0.15, 0, 0], head: [0.25, 0, 0] };
    } else if (ts < T.HOP) { // inspects the track: looks down into the tray
      place(H, -3.8, M.BED, STAND.z, lerp(lerp(Math.PI / 2 - 0.55, 2.6, smooth(seg(ts, T.S3, T.S3 + 0.5))), 3.67, smooth(seg(ts, T.DANGER, T.DANGER + 0.3)))); const k = smooth(seg(ts, T.S3, T.S3 + 0.5)); p = { spine: [0.35 * k, 0, 0], head: [0.45 * k, 0, 0], armR: [0.4, 0.2, 0], armL: [0.4, 0.2, 0], elbowR: 1.5, elbowL: 1.5 }; f = { eyes: 'open', mouth: 'o', brow: 'up' };
      if (ts > T.TRAY) f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T.DANGER) { p = { spine: [0.05, 0, 0], head: [-0.05, 0.25, 0], armR: [0.5, 0.5, 0], armL: [0.5, 0.5, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
    } else if (ts < T.LIE0) { // hop into the tray
      const u = seg(ts, T.HOP, T.LIE0); place(H, lerp(-3.8, -3.75, u), lerp(M.BED, M.TRY, easeIn(u)) + Math.sin(Math.PI * u) * 0.28, lerp(STAND.z, 0.0, smooth(u)), lerp(3.67, Math.PI / 2, u));
      p = { armR: [1.0, 0.6, 0], armL: [1.0, 0.6, 0], legR: [0.5, 0.1], legL: [0.3, 0.1], kneeR: 0.8, kneeL: 0.6 }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false;
    } else if (ts < T.OUT) { // lying face down in the tray
      const k = smooth(seg(ts, T.LIE0, T.LIE)); lieQ = qY(Math.PI / 2).slerp(Q_LIE, k); lieFloor = M.TRY; lieMaxX = -2.95;
      const tuck = smooth(seg(ts, T.GRAB, T.GRAB + 0.6)); const hairT = smooth(seg(ts, T.HAIR - 0.1, T.HAIR + 0.4)); const wind = ts > 36.4 && ts < T.STOP ? clamp((ts - 36.4) * 2) : 0;
      p = mixPose({ kneeR: 0.6 * (1 - k), kneeL: 0.6 * (1 - k), legR: [0.6 * (1 - k), 0.06], legL: [0.6 * (1 - k), 0.06], armR: [0.3 + 2.3 * k, 0.5, 0], armL: [0.3 + 2.3 * k, 0.5, 0], elbowR: 1.8 * k, elbowL: 1.8 * k, head: [-0.3 * k, 0, 0] },
        { armR: [0.5, 0.25, 0], armL: [0.5, 0.25, 0], elbowR: 2.2, elbowL: 2.2, head: [-0.3, 0.0, 0] }, tuck * 0);
      if (ts > T.LIE) { p = { legR: [0, 0.06], legL: [0, 0.06], armR: [lerp(2.6, 0.55, tuck), lerp(0.5, 0.18, tuck), 0], elbowR: lerp(1.8, 2.4, tuck), armL: [lerp(2.6, 0.55, tuck), lerp(0.5, 0.18, tuck), 0], elbowL: lerp(1.8, 2.4, tuck), head: [-0.35, 0, 0], footR: 0.6, footL: 0.6 };
        if (hairT > 0 && hairT < 1) { p.armL = [lerp(0.55, 2.9, Math.sin(Math.PI * hairT)), 0.3, 0]; p.elbowL = lerp(2.4, 1.6, Math.sin(Math.PI * hairT)); } }
      // scarf: sticks out sideways (across the rail) until tucked under the chest; ponytail up until flattened
      const flap = Math.sin(t * 23) * 0.15 * wind; scarfPose(lerp(-1.4, 0.1, tuck) + flap, lerp(0.3, 0.05, tuck) + flap, 0.2 * (1 - tuck) + flap, lerp(1.35, 0, tuck));
      ponyPose(-0.1, lerp(0.2, 0.05, hairT), (1.15 + Math.sin(t * 25) * 0.25 * wind) * (1 - hairT));
      f = { eyes: ts > 36.3 && ts < 39.2 ? 'squeeze' : 'open', mouth: ts > 36.3 && ts < 39.2 ? 'wavy' : 'flat', brow: 'angry' }; blinkOK = false;
    } else if (ts < T.UPR) { // crawls out along the tray in front of the train
      const u = seg(ts, T.OUT, T.UPR); lieQ = Q_LIE.clone(); lieFloor = M.TRY; lieMaxX = lerp(-2.95, 2.6, smooth(u)); const c = Math.sin(ts * 14);
      p = { armR: [2.7 + c * 0.35, 0.3, 0], elbowR: 0.6 + c * 0.3, armL: [2.7 - c * 0.35, 0.3, 0], elbowL: 0.6 - c * 0.3, legR: [0.3 + c * 0.3, 0.1], legL: [0.3 - c * 0.3, 0.1], kneeR: 0.9 + c * 0.4, kneeL: 0.9 - c * 0.4, head: [-0.5, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      scarfPose(0.1, 0.05, 0.05); ponyPose(-0.1, 0.05);
    } else if (ts < T.PULL) { // stands up and steps out of the tray to the platform side
      const u = seg(ts, T.UPR, T.PULL); const k = smooth(seg(u, 0, 0.6)); const z = lerp(0.0, -1.0, smooth(seg(u, 0.5, 1))); const yF = lerp(M.TRY, M.BED, smooth(seg(u, 0.5, 0.9)));
      H.group.quaternion.copy(Q_LIE.clone().slerp(qY(Math.PI - 0.75), k)); H.group.position.set(1.9, 0, z); p = mixPose({ armR: [2.7, 0.3, 0], armL: [2.7, 0.3, 0], head: [-0.5, 0, 0] }, { armR: [2.4, 0.3, 0], armL: [2.4, 0.3, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.3, 0, 0] }, k);
      f = { eyes: 'open', mouth: 'grin', brow: 'up' }; H.pose(p); const b = boxOf(H, bodies.get(H)); H.group.position.y += yF + 0.002 - b.min.y; if (blink(t)) f.eyes = 'closed'; H.setFace(f); return;
    } else if (ts < T.ONPL) { // pulled up onto the platform by the staff
      const u = seg(ts, T.PULL, T.ONPL); place(H, 1.95, lerp(M.BED, M.PY, smooth(seg(u, 0, 0.6))) + Math.sin(Math.PI * u) * 0.1, lerp(-1.0, -2.5, smooth(seg(u, 0.45, 1))), Math.PI - 0.75 * (1 - u) - 0.0);
      p = { armR: [2.5 - u * 1.2, 0.25, 0], elbowR: 0.3, armL: [2.5 - u * 1.2, 0.25, 0], elbowL: 0.3, legR: [0.9 * Math.sin(Math.PI * u), 0.1], legL: [0.2, 0.1], kneeR: 1.4 * Math.sin(Math.PI * u), kneeL: 0.5 * Math.sin(Math.PI * u), spine: [0.3 * (1 - u), 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' };
    } else { // saved! celebrates on the platform
      const k = smooth(seg(ts, T.ONPL + 0.1, T.ONPL + 0.6)); place(H, lerp(1.95, 2.0, k), M.PY, lerp(-2.5, -2.15, k), lerp(Math.PI, 0.75, k)); f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T.SAVED) { const j = Math.abs(Math.sin((ts - T.SAVED) * 4.6)); const on = ts < 50.3; H.group.position.y += on ? j * 0.42 : 0;
        p = on ? { armR: [2.8, 0.55, 0], elbowR: 0.2 + j * 0.3, armL: [2.8, 0.55, 0], elbowL: 0.2 + j * 0.3, legR: [0.3 * j, 0.15], legL: [0.3 * j, 0.15], kneeR: 0.5 * j, kneeL: 0.5 * j, head: [-0.15, 0, 0] } : { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [2.7, 0.5, 0], elbowL: 0.25, head: [0, 0, 0.12], spine: [0, 0, 0.05] };
        if (!on) f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; scarfPose(-0.3 * j, 0.2, 0.2); }
    }
    if (lieQ) { H.pose(p); H.group.position.set(-3.8, 0, 0); H.group.quaternion.copy(lieQ); const b = boxOf(H, bodies.get(H)); H.group.position.y += lieFloor + 0.003 - b.min.y; if (lieMaxX != null) H.group.position.x += lieMaxX - b.max.x;
      // keep inside the tray (z)
      const b2 = boxOf(H, bodies.get(H)); const cz = (b2.min.z + b2.max.z) / 2; if (ts > T.LIE0 + 0.3) H.group.position.z -= cz;
      if (blinkOK && f.eyes === 'open' && blink(t)) f = { ...f, eyes: 'closed' }; H.setFace(f); return; }
    H.pose(p); if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; H.setFace(f);
  }
  // climbing attempt → foot on the contact rail → electric shock → falls (replayed backwards by the VHS rewind)
  function heroClimb(ts, t) {
    const H = hero; let f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; const ry = Math.PI - 0.6; const zC = -1.25;
    if (ts < T.HANDS) { const u = seg(ts, T.NO, T.HANDS); place(H, HX, M.BED + Math.sin(Math.PI * smooth(u)) * 0.32, lerp(STAND.z, zC, smooth(u)), lerp(0.25, ry, smooth(seg(u, 0, 0.4))));
      H.pose({ armR: [1.6, 0.4, 0], armL: [1.6, 0.4, 0], elbowR: 0.6, elbowL: 0.6, legR: [0.6 * Math.sin(Math.PI * u), 0.1], legL: [0.2, 0.1], kneeR: 1.0 * Math.sin(Math.PI * u), kneeL: 0.4 * Math.sin(Math.PI * u) }); H.setFace(f); return; }
    place(H, HX, M.BED, zC, ry); const zap = ts >= T.ZAP && ts < T.FALLZ; const k = smooth(seg(ts, T.HANDS, T.HANDS + 0.6));
    let base = { spine: [0.18 * k, 0, 0], head: [-0.25, 0, 0], legL: [0, 0.04] };
    // foot: lifts at T.LEG toward the niche, hovers, then steps on the rail at T.STEPON
    const lk = smooth(seg(ts, T.LEG, T.LEG + 0.8)); const down = smooth(seg(ts, 9.9, T.STEPON)); const fy = lerp(M.CRY + 0.26, M.CRY + 0.08, down);
    if (lk > 0) base = reach(H, 'legR', { ...base, legR: [0.4, 0.05], kneeR: 1.2 }, V3(HX + 0.12, fy, M.CRZ + 0.1), lk);
    if (!zap) { for (const [lm, dx] of [['armR', -0.27], ['armL', 0.27]]) { const tg = V3(HX + dx * Math.cos(0.6) - 0.05, M.PY + 0.05, M.PE - 0.12); base = reach(H, lm, { ...base, [lm]: [1.9, 0.2, 0], [lm === 'armR' ? 'elbowR' : 'elbowL']: 0.4 }, tg, k); }
      f = ts > T.UNDER ? { eyes: 'open', mouth: 'flat', brow: 'angry' } : f; if (ts > 9.9) f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; H.setFace(f); return; }
    // ZAP: rigid, shaking, x-ray flicker, hair up
    const sh = (a) => (hash(Math.floor(t * 40) + a) - 0.5); H.group.position.x += sh(1) * 0.05; H.group.position.y += Math.abs(sh(2)) * 0.06; H.group.rotation.z = sh(3) * 0.08;
    H.pose({ ...base, armR: [1.7 + sh(4) * 0.4, 1.25, 0], elbowR: 0.1, armL: [1.7 + sh(5) * 0.4, 1.25, 0], elbowL: 0.1, legL: [0.15, 0.25], kneeL: 0.1, spine: [-0.1, 0, sh(6) * 0.2], head: [-0.2 + sh(7) * 0.3, 0, sh(8) * 0.3] });
    const fl = Math.floor(t * 14) % 2 === 0; setXray(fl); H.hair.scale.set(1, 1.6, 1); f = { eyes: ts > T.DEAD ? 'x' : 'wide', mouth: 'scream', brow: 'up' }; H.setFace(f);
    if (ts > T.DEAD - 0.4) setSoot(seg(ts, T.DEAD - 0.4, T.DEAD + 0.4));
    if (ts >= T.FALLZ) return;
  }
  function heroFallZ(ts, t) { // sooty, falls backwards stiff like a plank
    const H = hero; const u = easeIn(seg(ts, T.FALLZ, T.FALLZ + 0.45)); setSoot(1); H.hair.scale.set(1, 1.6, 1);
    H.group.position.set(HX, 0, -1.25);
    H.group.quaternion.copy(qAx(V3(1, 0, 0), Math.PI / 2 * u * 0.92)).multiply(qY(Math.PI - 0.6));
    H.pose({ armR: [0.1, 0.9, 0], armL: [0.1, 0.9, 0], legR: [0, 0.1], legL: [0, 0.1], head: [0.1, 0, 0] }); const b = boxOf(H, bodies.get(H)); H.group.position.y += lerp(M.BED, 0.0, u) - b.min.y + (ts > T.FALLZ + 0.45 ? Math.abs(bump(ts, T.FALLZ + 0.45, 0.06, 18, 8)) : 0);
    H.setFace({ eyes: 'x', mouth: 'wavy', brow: null });
  }

  // ---------- other characters ----------
  const sitPose = { legR: [1.55, 0.1], legL: [1.55, 0.1], kneeR: 1.55, kneeL: 1.55, hipY: 0.0 };
  function othersUpdate(ts, t) {
    const pas = [P1, P2, P3]; const xh = trainX(ts);
    // passengers
    if (ts < T.WIT - 0.6) { const spots = [[-11.7, -3.3, 0.5], [-8.7, -3.0, -0.5], [-10.6, -4.8, 0.1]];
      pas.forEach((c, i) => { const [x, z, ry] = spots[i]; place(c, x, M.PY, z, ry); let p = {}, f = { eyes: 'open', mouth: 'smile' }; const notice = ts > 1.0 && ts < 4.5 || ts > 15.6;
        if (i === 0) p = { armR: [1.0, 0.1, 0.3], elbowR: 1.4, head: [0.35, 0, 0] }; if (i === 1) p = { armR: [0.2, 0.15, 0], armL: [0.3, 0.15, 0], spine: [0.08, 0, 0] }; if (i === 2) p = { armR: [0.15, 0.1, 0] };
        if (notice) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; p = { head: [0.25, 0, 0], spine: [0.1, 0, 0] };
          if (i === 0) p = { ...p, armR: [1.3, 0.1, 0.2], elbowR: 2.2, armL: [1.3, 0.1, -0.2], elbowL: 2.2 };
          if (i === 1 && ts > 15.9) { p = { ...p, armR: [1.3, 0.1, 0], elbowR: 0.1, head: [0.3, 0, 0] }; f = { eyes: 'open', mouth: 'open', brow: 'angry' }; }
          if (i === 2 && ts > 16.6) { p = { ...p, armR: [0.6, 0.4, 0.5], elbowR: 2.4, head: [0.1, 0.3, 0] }; f = { eyes: 'open', mouth: 'open', brow: 'up' }; } }
        if (ts > 17.6 && ts < T.WIT - 0.6) { p = { head: [0.1, 0, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; c.group.rotation.y = ry + 1.1; }
        c.pose(p); c.setFace(blink(t, i) && f.eyes === 'open' ? { ...f, eyes: 'closed' } : f); });
      p3phone.visible = ts > 16.6 && ts < 17.6;
    } else { const spots = ts > T.CRAIL ? [[0.1, -3.4, 1.75], [-0.8, -3.7, 1.35], [4.1, -3.5, 1.2]] : [[1.5, -2.3, 1.75], [0.55, -2.75, 1.35], [2.75, -3.1, 1.2]]; p3phone.visible = false;
      pas.forEach((c, i) => { const [x, z, ry] = spots[i]; place(c, x, M.PY, z, ry); let p = {}, f = { eyes: 'open', mouth: 'open', brow: 'up' }; const w = Math.sin(t * 9 + i);
        if (ts < T.STAFF) { if (i === 0) p = { armR: [1.2, 0.2, 0], elbowR: 0.1, spine: [0.25, 0, 0], head: [0.3, -0.3, 0] }; if (i === 1) p = { armL: [2.7, 0.5 + w * 0.3, 0], elbowL: 0.4, head: [0.1, -0.5, 0] }; if (i === 2) p = { armR: [1.3, 0.1, 0.2], elbowR: 2.2, armL: [1.3, 0.1, -0.2], elbowL: 2.2, head: [0.2, 0, 0] }; }
        else if (ts < T.SAVED) { p = { head: [0.3, 0, 0], armR: [1.3, 0.1, 0.2], elbowR: 2.2, armL: [1.3, 0.1, -0.2], elbowL: 2.2 }; f = { eyes: 'open', mouth: 'o', brow: 'worried' }; }
        else { const c2 = Math.sin(t * 14 + i); p = { armR: [1.2, 0.25, 0.6 + c2 * 0.25], elbowR: 1.6, armL: [1.2, 0.25, -0.6 - c2 * 0.25], elbowL: 1.6 }; f = { eyes: 'happy', mouth: 'grin' }; c.group.position.y += Math.abs(Math.sin(t * 7 + i)) * 0.05; }
        c.pose(p); c.setFace(f); }); }
    // driver (in the cab, moves with the train)
    drv.group.visible = ts > TR0 - 0.1 && !(ts > T.DISP - 0.01 && ts < T.CRAIL) && !(sectionOn(t) && xh > -4.6); if (drv.group.visible) { place(drv, xh - 1.22, 0, 0.5, Math.PI / 2); let p = { ...sitPose, armR: [1.25, 0.15, 0], elbowR: 0.7, armL: [1.25, 0.15, 0], elbowL: 0.7, head: [0, 0, 0] }; let f = { eyes: 'open', mouth: 'flat', brow: 'flat' };
      if (ts > 36.5 && ts < T.STOP) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (ts > T.WIT) { p.head = [0.05, -0.6, 0]; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      if (ts > T.RADIO) { p = { ...p, armR: [1.05, 0.25, 0.3], elbowR: 1.35, head: [0, -0.25, 0] }; f = { eyes: 'open', mouth: Math.sin(t * 18) > 0 ? 'open' : 'flat', brow: 'angry' }; }
      drv.pose(p); drv.group.position.y = 1.68 - 0.98 * 0.72; drv.setFace(blink(t, 2) && f.eyes === 'open' ? { ...f, eyes: 'closed' } : f);
      if (ts > T.RADIO) { TU.mic.visible = false; handset.visible = true; }
      else if (TU.mic.parent !== TU.cars[0]) { TU.cars[0].add(TU.mic); TU.mic.position.set(-0.25, 1.9, -0.2); TU.mic.rotation.set(0, 0, 0); TU.mic.scale.setScalar(1); TU.mic.visible = true; handset.visible = false; } }
    // dispatcher (separate room)
    const inRoom = ts > T.DISP - 0.05 && ts < T.CRAIL; room.visible = inRoom; dsp.group.visible = inRoom;
    if (inRoom) { place(dsp, DISP.x + 0.6, DISP.y, DISP.z - 0.55, Math.PI - 1.0); let base = { ...sitPose, armL: [1.0, 0.2, 0], elbowL: 1.2, head: [0, 0.2, 0] }; let f = { eyes: 'open', mouth: Math.sin(t * 16) > 0 && ts < T.OFF ? 'open' : 'smile', brow: 'up' };
      const lv = smooth(seg(ts, T.OFF, T.OFF + 0.3)); RU.lever.rotation.x = lerp(-0.7, 0.7, lv); RU.lamp.material.color.setHex(lv > 0.5 ? 0x3ad85a : 0xff3a2a); RU.lamp.material.emissive.setHex(lv > 0.5 ? 0x2ac84a : 0xff2a1a);
      const rk = smooth(seg(ts, T.OFF - 0.6, T.OFF - 0.1)); RU.lever.updateMatrixWorld(true); const knob = RU.lever.localToWorld(V3(0, 0.46, 0)); dsp.group.position.y = DISP.y + 0.62 - 0.98 * 0.74; dsp.pose(base);
      if (rk > 0) base = reach(dsp, 'armR', { ...base, armR: [1.0, 0.1, 0], elbowR: 1.0 }, knob, rk); else dsp.pose(base); if (ts > T.OFF + 0.2) f = { eyes: 'happy', mouth: 'grin' }; dsp.setFace(f); }
    // staff: come from the service door, kneel at the edge, pull the hero up, then clap
    const sv = ts > T.STAFF - 0.1; S1.group.visible = S2.group.visible = sv;
    if (sv) { [[S1, 1.35, -1.95, 0], [S2, 2.6, -2.05, 1]].forEach(([c, xs, zs, i]) => { const u = seg(ts, T.STAFF, T.STAFF + 0.9 + i * 0.15); let p = {}, f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
        if (u < 1) { const x = lerp(3.0 + i * 0.4, xs, smooth(u)), z = lerp(-7.2, zs, smooth(u)); place(c, x, M.PY, z, Math.atan2(xs - 3.0, zs + 7.2)); p = walkPose(t * 11 + i, 0.6, 0.6); }
        else if (ts < T.ONPL + 0.1) { place(c, xs, M.PY, zs, i ? -0.45 : 0.35); const kn = smooth(seg(ts, T.STAFF + 1.0, T.STAFF + 1.4)) * (1 - smooth(seg(ts, T.PULL + 0.25, T.ONPL))); p = mixPose({}, { legR: [1.45, 0.15], kneeR: 2.3, legL: [-0.1, 0.2], kneeL: 1.65, footL: -0.5, hipY: -0.56, spine: [0.45, 0, 0], head: [0.2, 0, 0] }, kn);
          if (ts > T.UPR - 0.2) { const hh = worldOf(hero.hands[i === 0 ? 1 : 0]); p = reach(c, i ? 'armL' : 'armR', { ...p, [i ? 'armR' : 'armL']: [0.6, 0.3, 0] }, hh, smooth(seg(ts, T.UPR - 0.2, T.PULL))); }
          else c.pose(p); f = { eyes: 'open', mouth: 'grin', brow: 'up' }; c.setFace(f); if (ts > T.UPR - 0.2) { c.pose(p); const b = boxOf(c, bodies.get(c)); c.group.position.y += M.PY + 0.002 - b.min.y; } else { c.pose(p); const b = boxOf(c, bodies.get(c)); c.group.position.y += M.PY + 0.002 - b.min.y; } return; }
        else { const k2 = smooth(seg(ts, T.ONPL + 0.1, T.ONPL + 0.6)); place(c, lerp(xs, i ? 3.3 : 0.7, k2), M.PY, lerp(zs, -2.95, k2), i ? -0.5 : 0.5); const c2 = Math.sin(t * 14 + i); p = { armR: [1.2, 0.25, 0.6 + c2 * 0.25], elbowR: 1.6, armL: [1.2, 0.25, -0.6 - c2 * 0.25], elbowL: 1.6 }; f = { eyes: 'happy', mouth: 'grin' }; }
        c.pose(p); c.setFace(f); }); }
  }

  return {
    render(t) {
      const ts = stateT(t); const sec = sectionOn(t);
      // ---- section plane ----
      CLIPP.constant = sec ? M.XS : 1e6; caps.visible = sec;
      { const [, cpw] = camAt(t); SU.farWall.visible = cpw[2] < M.FZ + 0.2 && !(t > T.DISP - 0.01 && t < T.CRAIL); }
      // ---- train ----
      const xh = trainX(ts); train.visible = ts > TR0 - 0.05; train.position.x = xh; const dist = xh + 300; TU.wheels.forEach((w) => (w.rotation.z = -dist / 0.39));
      trainCap.visible = sec && train.visible && xh > M.XS + 0.25;
      const hl = TU.glows; glows.forEach((g, i) => { g.visible = train.visible && !(sec && xh > M.XS - 0.2); if (g.visible) { hl[i].updateMatrixWorld(true); g.position.copy(hl[i].getWorldPosition(V3())).add(V3(0.2, 0, 0)); g.scale.setScalar(xh < M.X0 ? 1.9 : lerp(1.3, 0.45, smooth(seg(ts, T.STOP, T.STOP + 0.8)))); } });
      trainL.intensity = train.visible ? lerp(18, 3, smooth(seg(ts, T.STOP, T.STOP + 0.8))) : 0; trainL.position.set(xh + 2.5, 1.4, 0);
      // ---- contact rail voltage glow ----
      let volt = 0; if (ts > 7.7 && ts < 13.5) volt = 0.55 + 0.35 * Math.sin(t * 13) * Math.sin(t * 7.1); if (t > T.CRAIL && t < 46) volt = (0.6 + 0.3 * Math.sin(t * 13)) * (1 - smooth(seg(t, 45.05, 45.45)));
      SU.crM.emissiveIntensity = volt * 1.4; caps.userData.crCap.material.emissiveIntensity = 0;
      // lightning zigzags along the contact rail
      { let n = 0; const on = volt > 0.05; if (on) { const cx = t > T.CRAIL ? 2.0 : HX; for (let b = 0; b < 5; b++) { const seed = Math.floor(t * 18) * 7 + b; let x = cx - 1.4 + hash(seed) * 2.8, y = M.CRY + 0.02, z = M.CRZ; for (let s = 0; s < 6; s++) { const nx = x + (hash(seed * 3 + s) - 0.5) * 0.18, ny = y + 0.035 + hash(seed * 5 + s) * 0.04, nz = z + (hash(seed * 7 + s) - 0.5) * 0.12; const sgm = boltSegs[n++]; if (!sgm) break; const a = V3(x, y, z), c = V3(nx, ny, nz); sgm.position.copy(a).add(c).multiplyScalar(0.5); sgm.scale.set(a.distanceTo(c), 1, 1); sgm.lookAt(c); sgm.rotateY(Math.PI / 2); sgm.visible = hash(seed + s * 11) < volt + 0.2; x = nx; y = ny; z = nz; } } }
        for (let i = n; i < boltSegs.length; i++) boltSegs[i].visible = false; if (!on) boltSegs.forEach((s) => (s.visible = false)); }
      // ---- station props ----
      SU.stopLine.visible = ts > T.MARK - 0.3;
      // ---- characters ----
      if (ts >= T.FALLZ && ts < 13.6) heroFallZ(ts, t); else heroUpdate(ts, t);
      othersUpdate(ts, t);
      // phone flies out of the hand in the hook
      phone.visible = ts < 2.6; if (phone.visible) { const u = clamp((ts - 0.1) / 1.6); const y = u <= 0 ? 0 : 0; phone.position.set(HX + 0.4 + u * 0.6, lerp(M.PY + 1.25, 0.02, u) + Math.sin(Math.PI * u) * 1.2 * (u > 0 ? 1 : 0), lerp(-1.55, 0.9, u)); phone.rotation.set(u * 9, u * 4, 0); if (ts < 0.1) { hero.hands[0].updateMatrixWorld(true); phone.position.copy(worldOf(hero.hands[0])); } if (ts > 1.75) { phone.position.set(HX + 1.0, M.BED + 0.02, 0.9); phone.rotation.set(-Math.PI / 2, 0, 0.4); } }
      // ---- particles: sparks (zap + train shoes), dust ----
      { let n = 0; if (ts >= T.ZAP && ts < T.FALLZ + 0.3) { const fw = worldOf(hero.feet[0]); for (let i = 0; i < 60; i++) { const life = 0.3; const age = ((t * 2.1 + hash(i * 3)) % 1) * life; const vx = (hash(i * 7) - 0.5) * 2.4, vy = 0.6 + hash(i * 5) * 2.2, vz = (hash(i * 11) - 0.2) * 1.6; m4.compose(V3(fw.x + vx * age, M.CRY + vy * age - 4 * age * age, M.CRZ + 0.05 + vz * age), qq.setFromEuler(eu.set(0, 0, Math.atan2(vx, vy))), V3(1, 1, 1).multiplyScalar(1 - age / life)); sparks.setMatrixAt(n++, m4); } sparkL.intensity = 6 + 4 * Math.sin(t * 60); sparkL.position.set(fw.x, 0.5, -1.6); } else sparkL.intensity = 0;
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      { let n = 0; const v = trainV(ts); if (train.visible && v > 0.3) for (const sh of TU.shoes) { sh.updateMatrixWorld(true); const sp = sh.localToWorld(V3(0, M.CRY + 0.03, M.CRZ)); if (Math.abs(sp.x - cam.position.x) > 40) continue; for (let i = 0; i < 8 && n < 160; i++) { const life = 0.25; const age = ((t * 3.1 + hash(i * 3 + sp.x)) % 1) * life; const vx = -1.5 - hash(i * 7) * 3, vy = 0.5 + hash(i * 5) * 1.5; m4.compose(V3(sp.x + vx * age, sp.y + vy * age - 4 * age * age, sp.z + (hash(i) - 0.5) * 0.2), qq.setFromEuler(eu.set(0, 0, 1.2)), V3(1, 1, 1).multiplyScalar((1 - age / life) * clamp(v / 4))); fireSp.setMatrixAt(n++, m4); } }
        fireSp.count = n; fireSp.instanceMatrix.needsUpdate = true; fireSp.visible = n > 0; }
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > T.LAND && ts < T.LAND + 1.4) { const u = ts - T.LAND; for (let i = 0; i < 12; i++) { const a = i * 2.39; put(V3(HX + Math.cos(a) * (0.3 + u * 0.9), 0.05 + u * 0.3 * hash(i), -0.4 + Math.sin(a) * (0.3 + u * 0.6)), 0.5 + u, 0xb8ac98, 0.4 * Math.pow(1 - u / 1.4, 2)); } }
        if (ts > T.DEAD && ts < 13.6) { const u = ts - T.DEAD; const hw = worldOf(hero.head); for (let i = 0; i < 10; i++) { const v = ((u * 0.9 + i / 10) % 1); put(V3(hw.x + Math.sin(i * 2 + t) * 0.15, hw.y + 0.3 + v * 1.0, hw.z + Math.cos(i * 3) * 0.12), 0.25 + v * 0.5, 0x6a6662, 0.5 * (1 - v)); } }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- lights ----
      { const [, cp, ct] = camAt(t); const inRoom = t > T.DISP - 0.01 && t < T.CRAIL; const tg = inRoom ? V3(...dp([0.6, 0.8, -1.2])) : V3(ct[0], Math.max(ct[1], -0.5), clamp(ct[2], -3, 1)); key.target.position.copy(tg); key.position.copy(tg).add(V3(5, 11, 9)); fill.target.position.copy(tg); fill.position.copy(tg).add(V3(-6, 4, 12)); }
      trayL.intensity = sec ? 3.5 : 0; trayL.position.set(-2.8, 0.25, 0.6);
      // ---- grade ----
      grade.uniforms.time.value = t;
      const frz = t >= T.FREEZE && t < T.UNFREEZE ? 1 : 0;
      grade.uniforms.vhs.value = (t > T.RW0 - 0.02 && t < T.RW1) ? 1 : (t > T.UNFREEZE - 0.02 && t < T.UNFREEZE + 0.12) ? 0.6 : 0;
      grade.uniforms.sat.value = frz ? 0.18 : 1.12; grade.uniforms.contrast.value = frz ? 1.12 : 1.06; grade.uniforms.tint.value.set(frz ? 0.95 : 1, frz ? 0.98 : 1, frz ? 1.06 : 1);
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      const zapF = ts >= T.ZAP && ts < T.FALLZ && Math.floor(t * 14) % 2 === 0 ? 0.12 : 0;
      grade.uniforms.flashCol.value.set(zapF > 0 ? 0.75 : 1, zapF > 0 ? 0.88 : 1, 1);
      grade.uniforms.flash.value = zapF + flp(T.LAND, 0.08, 0.3) + flp(T.FREEZE, 0.08, 0.5) + flp(T.STEPON, 0.1, 0.6) + flp(T.S1, 0.08, 0.2) + flp(T.S2, 0.08, 0.2) + flp(T.S3, 0.08, 0.2) + flp(T.OFF, 0.08, 0.25) + flp(T.SAVED, 0.1, 0.3);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.min(20, Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2])); const amp = 0.003 * Math.min(d, 6);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.05 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const trv = trainV(ts); const shake = bump(ts, T.LAND, 0.05, 45, 7) + (ts >= T.ZAP && ts < T.FALLZ ? (hash(Math.floor(t * 30)) - 0.5) * 0.02 : 0) + (sec && trv > 0 && xh > -14 ? Math.sin(t * 43) * 0.008 * clamp(trv / 5) : 0) + bump(ts, T.STOP, 0.02, 30, 5) + bump(ts, T.OFF, 0.015, 40, 8);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      const fp = V3(...ct1); const a = fp.clone().project(cam), b = fp.clone().project(camPrev); const velS = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (velS.length() > 0.03) velS.setLength(0.03);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); const isCut = CUTS.some((c) => Math.abs(t - c) < 0.04) || (t > T.FREEZE && t < T.UNFREEZE);
      if (jump > 3 || isCut) velS.set(0, 0);
      const vl = velS.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) velS.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(velS).multiplyScalar(-0.9);
      if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, P1, P2, P3, drv, dsp, S1, S2, xh, sec, volt, trv });
    },
  };
}
