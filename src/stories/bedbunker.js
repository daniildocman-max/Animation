// «Бункер в кровати» — plasticine, 9:16, 30 fps. Times = voice-over times (audio/bedbunker_voice.mp3).
// Debug: --extra "cam=x,y,z,tx,ty,tz,fov", "noao=1", "chk=1" (window.CHK: penetrations + coplanar faces).
import { guardArms, armTo } from '../arms.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, hash } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { makeSoftHighlights, STYLE1_BLOOM } from '../style1.js';
import { BedHUD } from './bedbunker_hud.js';
import { R, V3, sm, makeWorld, makeRoom, makeBed, makePillow, makeBlanket, makeBunkerStuff, applyClay, makeBandit, makeCop, makeCrowbar, makeBat, makeTorch, makeWrench, makeFoodCan, makePopcorn, makePolice, makeSkies } from './bedbunker_models.js';

export const DURATION = 38;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const T = { LEAP: 1.86, REW: 2.92, DAY: 3.36, NIGHT: 5.94, DOOR: 6.76, SENS: 8.7, SCAN: 9.2, ARM: 11.32, LEAF: 14.02, DROP: 15.5, LAND: 17.0, SHUTW: 32.1, SHUTD: 32.44, SHUTF: 32.7, POLICE: 34.62, WIDE: 35.75 };
const HITS = [[18.72, -1.35], [19.05, -0.6], [19.42, -1.35], [19.74, -0.6], [20.15, -1.35]];
const bump = (t, t0, amp, f = 40, dec = 6) => (t < t0 ? 0 : Math.sin((t - t0) * f) * Math.exp(-(t - t0) * dec) * amp);
const mode = (t) => (t < T.DAY ? 'tease' : t < T.NIGHT ? 'day' : 'main');
// during the rewind the teaser runs backwards
const stateT = (t) => (t >= T.REW && t < T.DAY ? lerp(2.9, 0.1, (t - T.REW) / (T.DAY - T.REW)) : t);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const CleanShader = { uniforms: { tDiffuse: { value: null } }, vertexShader: BlurShader.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (!(c.r >= 0.0 && c.r < 1e4) || !(c.g >= 0.0 && c.g < 1e4) || !(c.b >= 0.0 && c.b < 1e4)) c = vec4(0.0,0.0,0.0,1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0); }' };
const GradeShader = { uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2() }, sat: { value: 1.16 }, flash: { value: 0 }, vhs: { value: 0 }, cctv: { value: 0 }, red: { value: 0 } }, vertexShader: BlurShader.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, sat, flash, vhs, cctv, red; uniform vec2 res; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + fract(time)*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv; if (vhs > 0.0) { float b = smoothstep(0.06, 0.0, abs(fract(uv.y*0.7 - time*1.3) - 0.5)); uv.x += vhs*(0.004*sin(uv.y*180.0 + time*60.0) + b*0.03*sin(time*90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb; if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006*vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006*vhs, 0.0)).b, 0.9); c *= 1.0 - vhs*0.18*step(0.5, fract(uv.y*240.0)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c - 0.5)*1.05 + 0.5;
      if (cctv > 0.0) { vec3 q = vec3(l*0.72, l*1.12 + 0.02, l*0.9); c = mix(c, mix(q, c, 0.35), cctv); c *= 1.0 - cctv*0.1*(0.5 + 0.5*sin(uv.y*900.0)); }
      c = mix(c, c*vec3(1.3, 0.72, 0.68), red); vec2 d = vUv - 0.5; c *= mix(0.74, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9, 1.0)))); c += (h(vUv*res) - 0.5)*(0.014 + vhs*0.07 + cctv*0.05); c = mix(c, vec3(1.0), flash); gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [-1.12, 1.45, 1.55], [-0.98, 1.27, -1.4], 53],
  [1.3, [-0.85, 1.55, 2.3], [-0.76, 1.1, -1.3], 52],
  [2.0, [-0.75, 1.6, 2.6], [-0.7, 1.0, -1.2], 50],
  [2.42, [-0.75, -3.0, 2.35], [-0.75, -3.85, -0.9], 48, 'whip'], [2.92, [-0.8, -3.1, 1.9], [-0.85, -3.85, -0.9], 48],
  [3.34, [-1.12, 1.45, 1.55], [-0.98, 1.27, -1.4], 53, 'whip'],
  [3.36, [-0.5, 1.65, 2.9], [-0.65, 0.95, -1.9], 46, 'cut'], [4.5, [-0.6, 1.55, 2.4], [-0.7, 0.98, -1.9], 46], [5.4, [-0.4, 0.1, 9.4], [-0.45, -1.2, -1.0], 48], [5.93, [-0.4, 0.0, 9.1], [-0.45, -1.2, -1.0], 48],
  // door
  [5.94, [0.0, 1.3, -1.35], [1.95, 1.08, -2.35], 50, 'cut'], [6.9, [0.15, 1.3, -1.5], [1.95, 1.1, -2.33], 47], [8.2, [0.4, 1.28, -1.65], [2.0, 1.12, -2.33], 46],
  // sensor
  [8.6, [0.95, 1.95, -2.75], [1.32, 2.1, -3.95], 44, 'whip'], [9.05, [0.98, 1.97, -2.95], [1.32, 2.11, -3.95], 42], [9.45, [-2.6, 1.8, -0.5], [1.2, 0.95, -2.2], 46, 'whip'], [10.6, [-2.45, 1.75, -0.55], [1.2, 0.97, -2.2], 44],
  // transformation
  [11.05, [-0.6, 1.7, 2.9], [-0.62, 0.75, -1.2], 49, 'whip'], [12.3, [-0.22, 1.75, 4.3], [-0.2, 0.72, -1.2], 50], [13.35, [-0.24, 1.65, 4.1], [-0.22, 0.7, -1.2], 50],
  // hatch + fall
  [13.85, [-0.5, 0.0, 6.6], [-0.65, -0.95, -0.9], 48, 'whip'], [15.0, [-0.6, 0.15, 5.4], [-0.7, -0.6, -0.9], 48], [15.55, [-0.6, 0.35, 4.6], [-0.7, 0.0, -0.9], 48],
  [16.3, [-0.65, -1.0, 4.2], [-0.72, -1.45, -0.9], 48], [17.0, [-0.75, -3.2, 3.4], [-0.75, -3.75, -0.9], 48], [18.2, [-0.85, -3.25, 2.3], [-0.95, -3.85, -0.9], 48],
  // pounding
  [18.6, [-0.45, 1.75, 2.75], [-0.6, 0.98, -1.6], 49, 'whip'], [20.86, [-0.7, 1.6, 2.4], [-0.6, 1.0, -1.6], 48],
  // vent
  [21.2, [-3.5, 1.5, 2.6], [-3.75, 0.75, -0.3], 48, 'whip'], [21.75, [-3.55, 1.0, 2.7], [-3.75, 0.45, -0.3], 48], [22.6, [-2.75, -2.45, 2.7], [-2.72, -2.9, -0.7], 48], [23.35, [-2.45, -2.85, 2.4], [-2.42, -3.2, -0.9], 48],
  // supplies
  [23.75, [-1.5, -2.95, 1.1], [-1.6, -3.5, -2.8], 50, 'whip'], [25.3, [-1.5, -3.0, 0.75], [-1.6, -3.5, -2.8], 50],
  // monitor
  [25.7, [-0.62, -2.55, 0.1], [1.45, -3.3, -2.15], 50, 'whip'], [27.4, [-0.3, -2.6, -0.3], [1.62, -3.15, -2.33], 47], [27.9, [-0.25, -2.62, -0.36], [1.63, -3.14, -2.34], 46],
  [27.98, [2.3, -2.95, -1.3], [1.14, -3.46, -1.75], 60, 'cut'], [28.95, [2.26, -3.0, -1.35], [1.12, -3.44, -1.75], 57],
  [29.0, [-2.62, 2.32, -0.15], [0.2, 0.75, -2.35], 62, 'cut'], [30.2, [-2.62, 2.32, -0.15], [0.35, 0.8, -2.35], 58],
  // trapped
  [30.24, [-0.55, 1.65, 1.9], [0.75, 1.1, -2.4], 50, 'cut'], [31.9, [-0.35, 1.6, 1.3], [0.7, 1.12, -2.5], 50], [33.0, [-0.5, 1.6, 2.2], [0.62, 1.15, -2.6], 52], [34.6, [-0.35, 1.6, 1.6], [0.72, 1.15, -2.6], 52],
  // police
  [34.62, [4.9, 1.25, 2.3], [8.6, 0.85, -2.2], 50, 'cut'], [35.7, [4.75, 1.45, 2.9], [7.0, 0.85, -2.25], 50],
  // the whole section
  [36.4, [1.4, 0.6, 16.8], [1.3, -0.5, -1.2], 48, 'whip'], [38.0, [1.4, 0.45, 16.1], [1.32, -0.5, -1.2], 48],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camAt(t) { if (t <= 0) return CK[0]; for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1]; if (t < b[0]) { if (b[4] === 'cut') return a; const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u); return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } } return CK[CK.length - 1]; }
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
function pathAt(K, t) { if (t <= K[0][0]) return { x: K[0][1], z: K[0][2], d: 0, mv: 0, a: Math.atan2(K[1][1] - K[0][1], K[1][2] - K[0][2]) }; let d = 0, a = 0; for (let i = 0; i < K.length - 1; i++) { const p = K[i], q = K[i + 1], L = Math.hypot(q[1] - p[1], q[2] - p[2]); if (L > 0.01) a = Math.atan2(q[1] - p[1], q[2] - p[2]); if (t <= q[0]) { const u = (t - p[0]) / (q[0] - p[0]); return { x: lerp(p[1], q[1], u), z: lerp(p[2], q[2], u), d: d + L * u, mv: L > 0.01 ? Math.min(1, 6 * Math.min(u, 1 - u) * (q[0] - p[0])) : 0, a }; } d += L; } const e = K[K.length - 1]; return { x: e[1], z: e[2], d, mv: 0, a }; }
const angLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export async function init(renderer, W, H, Qu) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x4a62b0, 22, 90); const cam = new THREE.PerspectiveCamera(48, W / H, 0.1, 700), camPrev = cam.clone(); scene.add(cam);
  const sky = makeSkies(); scene.add(sky.day, sky.night);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 1); scene.add(hemi); { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; }
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.castShadow = true; const sz = Qu === 'final' ? 4096 : 2048; key.shadow.mapSize.set(sz, sz); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 50 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key, key.target);
  const pl = (c, d) => { const l = new THREE.PointLight(c, 0, d, 1.4); scene.add(l); return l; };
  const lampL = pl(0xffb050, 6), hallL = pl(0xffd8a0, 7), bunkL = pl(0xfff0d0, 8), bunkL2 = pl(0xfff0d0, 8), scrL = pl(0x7ad0ff, 4), alarmL = pl(0xff3020, 7), polR = pl(0xff2a1a, 12), polB = pl(0x2a5aff, 12); hallL.position.set(3.1, 2.1, -2.2); lampL.position.set(-2.5, 0.95, -0.8); bunkL.position.set(-2.1, -2.6, -1.3); bunkL2.position.set(1.2, -2.6, -1.2); scrL.position.set(1.25, -3.2, -1.95); alarmL.position.set(0.9, 2.2, -2.4);
  const torchL = new THREE.SpotLight(0xfff0c0, 0, 9, 0.36, 0.6, 1.2); scene.add(torchL, torchL.target);

  const world = makeWorld(); scene.add(world); const WU = world.userData; const room = makeRoom(); scene.add(room); const RU = room.userData; const bed = makeBed(); scene.add(bed); const BU = bed.userData; const pillow = makePillow(); scene.add(pillow); const quilt = makeBlanket(); scene.add(quilt);
  const pillow2 = makePillow(); pillow2.position.set(-1.42, R.BY0 + R.MAT + 0.07, -0.9); scene.add(pillow2);
  const feedRT = new THREE.WebGLRenderTarget(1064, 648, { type: THREE.HalfFloatType, samples: 4 }); const bunk = makeBunkerStuff(feedRT.texture); scene.add(bunk); const KU = bunk.userData; KU.screen.material.color.setRGB(1.0, 1.25, 1.1);
  const police = makePolice(); scene.add(police);
  // ---------- characters ----------
  const HS = 0.7; const hero = new Char3D({ smooth: true, coat: '#6ab0f0', pants: '#6ab0f0', shoes: '#ffffff', sole: '#e8e8f0', coatLen: 0, hair: '#4a2a18', buttons: '#ffffff' }); scene.add(hero.group); const btns = hero.spine.children.filter((o) => o.geometry?.type === 'IcosahedronGeometry');
  { const c = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 24), sm(0xffffff)); c.rotation.x = Math.PI / 2; c.position.y = 0.66; c.scale.set(1.05, 0.85, 1); hero.spine.add(c); }
  const bandits = [makeBandit({ mask: '#2c2f40', stripes: '#2c2f3c', pants: '#34405c' }), makeBandit({ mask: '#7a2230', coat: '#3f7a4a', pants: '#4a3c34' }), makeBandit({ mask: '#5a3a86', coat: '#e08a2a', pants: '#3a3a48' })]; const BS = [0.76, 0.7, 0.64]; bandits.forEach((b, i) => { b.group.scale.setScalar(BS[i]); scene.add(b.group); }); bandits[2].spine.children[0].scale.set(1.18, 1, 0.92);
  const cops = [makeCop('#3a62c0'), makeCop('#3a62c0')]; cops.forEach((c) => { c.group.scale.setScalar(0.74); scene.add(c.group); });
  applyClay([hero, ...bandits, ...cops]); guardArms(hero, 0.05); bandits.forEach((b) => guardArms(b)); cops.forEach((c) => guardArms(c, 0.06));
  const hold = (ch, i, o, rx = Math.PI / 2, rz = 0) => { ch.hands[i].add(o); o.position.set(0, -0.045, 0.0); o.rotation.set(rx, 0, rz); return o; };
  const crow = hold(bandits[0], 0, makeCrowbar()), bat = hold(bandits[1], 0, makeBat()), torch = hold(bandits[2], 1, makeTorch(), Math.PI - 0.25); const crowL = makeCrowbar(), batL = makeBat(); crowL.scale.setScalar(0.76); batL.scale.setScalar(0.7); scene.add(crowL, batL); crowL.rotation.set(0, 0.5, Math.PI / 2); crowL.position.set(-0.85, R.LID + 0.052, -0.75); batL.rotation.set(0, -0.3, Math.PI / 2 - 0.02); batL.position.set(-0.45, R.LID + 0.074, -1.15); const wrench = hold(hero, 0, makeWrench()), can = hold(hero, 0, makeFoodCan(), 0); can.position.set(0, -0.06, 0.1); const pop = makePopcorn(); hero.spine.add(pop); pop.position.set(0.07, 0.24, 0.37); const kern = new THREE.Mesh(new THREE.IcosahedronGeometry(0.032, 1), new THREE.MeshStandardMaterial({ color: 0xfff0b8, roughness: 0.8 })); kern.castShadow = true; hero.hands[0].add(kern); kern.position.set(0.02, -0.125, 0.03); 
  const coneM = new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); const cone = new THREE.Mesh((() => { const g = new THREE.CylinderGeometry(0.34, 0.05, 1.3, 32, 1, true); g.translate(0, 0.91, 0); return g; })(), coneM); torch.add(cone);
  // laser fan of the sensor
  const lasers = []; for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(m); lasers.push(m); }
  // particles
  const airM = new THREE.MeshBasicMaterial({ color: 0x9ae4ff }); const air = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 8, 6), airM, 60); air.frustumCulled = false; scene.add(air);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.09, 0.014), new THREE.MeshBasicMaterial({ color: 0xffd060 }), 80); sparks.frustumCulled = false; scene.add(sparks);

  // ---------- post ----------
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })); composer.setPixelRatio(1); composer.setSize(W, H); composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(CleanShader));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.2, scale: 1, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.65; composer.addPass(ao); const rr = ao.render.bind(ao); const hid = []; ao.render = (...a) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); rr(...a); for (const o of hid) o.visible = true; hid.length = 0; }; }
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), STYLE1_BLOOM, 0.5, 0.92)); const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass()); const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, H); composer.addPass(grade); composer.addPass(makeSoftHighlights());
  const hud = new BedHUD(renderer, W, H); const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = V3(0, 1, 0);

  // ---------- helpers ----------
  const stand = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const bb = new THREE.Box3(); const ground = (ch, y) => { ch.group.updateMatrixWorld(true); bb.makeEmpty(); for (const f of ch.feet) for (const m of f.children) bb.expandByObject(m, true); for (const k of ch.knees) bb.expandByObject(k.children[0], true); ch.group.position.y += y + 0.003 - bb.min.y; };
  const byHips = (ch, x, y, z, eu) => { ch.group.quaternion.setFromEuler(eu); const v = V3(0, 0.98 * ch.group.scale.y, 0).applyQuaternion(ch.group.quaternion); ch.group.position.set(x - v.x, y - v.y, z - v.z); };
  const LIE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, -1), V3(-1, 0, 0), V3(0, 1, 0)));
  const lie = (ch, x, y, z, roll = 0) => { ch.group.quaternion.copy(LIE); if (roll) ch.group.quaternion.premultiply(q4.setFromAxisAngle(V3(0, 0, 1), roll)); const v = V3(0, 0.98 * HS, 0).applyQuaternion(ch.group.quaternion); ch.group.position.set(x - v.x, y - v.y, z - v.z); };
  // IK: fist of arm `side` to a world point (arm angles + elbow)
  function reach(ch, side, base, target, k = 1) { const A = side ? 'armL' : 'armR', E = side ? 'elbowL' : 'elbowR'; const a = [...(base[A] || [1, 0.2, 0])], tip = V3(); let e = base[E] ?? 0.4; const err = () => { ch.pose({ ...base, [A]: a, [E]: e }); ch.group.updateMatrixWorld(true); return ch.hands[side].localToWorld(tip.set(0, -0.05, 0)).distanceTo(target); }; let best = err();
    for (let it = 0; it < 36; it++) { const st = 0.3 * Math.pow(0.9, it); for (const [i, d] of [[0, st], [0, -st], [1, st], [1, -st], [2, st], [2, -st], [3, st], [3, -st]]) { const o = i < 3 ? a[i] : e; if (i < 3) { a[i] += d; if (i === 1) a[1] = clamp(a[1], -0.35, 1.6); if (i === 2) a[2] = clamp(a[2], -1.2, 1.2); } else e = clamp(e + d, 0, 2.3); const v = err(); if (v < best) best = v; else if (i < 3) a[i] = o; else e = o; } }
    const p0 = base[A] || [0.2, 0.1, 0]; return { ...base, [A]: a.map((v, i) => lerp(p0[i] ?? 0, v, k)), [E]: lerp(base[E] ?? 0.3, e, k) }; }
  const blink = (t, o = 0) => (t + o) % 3.1 < 0.12;

  // ---------- bed / doors state ----------
  function bedState(m, t) { if (m === 'day') return { arm: 0, leaf: 0, mat: 0, lid: 0 };
    if (m === 'tease') return { arm: 1, leaf: smooth(seg(t, 0.95, 1.2)), mat: easeIn(seg(t, 1.34, 1.52)), lid: smooth(seg(t, 1.56, 1.76)) };
    return { arm: easeOutBack(seg(t, T.ARM, T.ARM + 0.6), 1.1), leaf: smooth(seg(t, T.LEAF, T.LEAF + 0.4)) * (1 - smooth(seg(t, 17.5, 17.9))), mat: easeIn(seg(t, T.DROP - 0.06, T.DROP + 0.16)) * (1 - smooth(seg(t, 17.0, 17.4))), lid: smooth(seg(t, 16.1, 16.6)) }; }
  const LY = R.MT + 0.14, BYL = R.BY0 + R.MAT + 0.14; // hips height: on the mattress / on the landing mat
  const heroY = (m, t) => { const [a, b] = m === 'tease' ? [1.38, 2.26] : [T.DROP, T.LAND]; const u = clamp((t - a) / (b - a)); return lerp(LY, BYL, u * u * (m === 'tease' ? 1 : lerp(1, 1, u))) + (t > b ? 0.16 * Math.abs(Math.sin((t - b) * 8)) * Math.exp(-(t - b) * 5) : 0); };

  function heroUpdate(m, t) {
    const h = hero; h.group.scale.setScalar(HS); wrench.visible = can.visible = pop.visible = kern.visible = false; quilt.visible = true; const pj = m !== 'day'; h.M.coat.color.set(pj ? '#6ab0f0' : '#f2962e'); h.M.pants.color.set(pj ? '#6ab0f0' : '#2c4a78');
    pillow.position.set(-1.45, R.MT + 0.07, -0.9); pillow.visible = bedS.mat < 0.05 && bedS.lid < 0.02; quilt.rotation.set(0, 0, 0); let lying = m === 'tease' || (m === 'main' && t < 18.4); pillow2.visible = true; btns.forEach((o, i) => { o.visible = !lying || i === 0; }); // lower buttons would poke through the quilt
    if (lying) {
      const y = heroY(m, t), b = m === 'tease' ? 2.26 : T.LAND, a = m === 'tease' ? 1.38 : T.DROP; const f = seg(t, a, a + 0.12) * (1 - seg(t, b, b + 0.12)); const br = Math.sin(t * 2.2);
      const awake = m === 'tease' ? t > 2.2 : t > a + 0.22; const sit = m === 'tease' ? smooth(seg(t, b - 0.32, b - 0.1)) : smooth(seg(t, b - 0.2, b)) /* arms go up while the quilt is still in the air, not through it */; lie(h, -0.68, y, -0.9, 0.05 * f * Math.sin(t * 9));
      const fl = f * Math.sin(t * 22) * 0.25; let p = { spine: [0.24 + sit * 0.16 + 0.012 * br, 0, 0], head: [-0.05 + sit * 0.05, -0.55, awake ? 0 : -0.12], armR: [0.1, 0.1, 0], armL: [0.1, 0.1, 0], elbowR: 0.15, elbowL: 0.15, footR: -0.75, footL: -0.75, legR: [0.0, 0.03], legL: [0.0, 0.03] };
      if (f > 0) p = mixPose(p, { armR: [1.5 + fl, 0.7, 0], armL: [1.5 - fl, 0.7, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.35 + fl, 0.1], legL: [0.35 - fl, 0.1], kneeR: 0.4, kneeL: 0.4 }, m === 'tease' ? 0 : f);
      if (sit > 0) p = mixPose(p, m === 'tease' ? { armR: [1.5, 0.75, 0], elbowR: 1.0, armL: [1.5, 0.75, 0], elbowL: 1.0 } : { armR: [1.25, 0.85, 0], elbowR: 0.9, armL: [0.1, 0.1, 0], elbowL: 0.15 }, sit);
      h.pose(p); h.setFace(!awake ? { eyes: 'closed', mouth: br > 0.2 ? 'o' : 'smile', brow: null } : t < b + 0.15 && m === 'main' ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : m === 'tease' ? { eyes: 'happy', mouth: 'grin', brow: null } : t < b + 0.55 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: blink(t) ? 'closed' : 'open', mouth: 'grin', brow: 'up' });
      const lag = f * 0.34 * smooth(seg(t, a, a + 0.4)); quilt.position.set(-0.68, y - 0.14 + lag, -0.9); quilt.userData.set(awake ? 0.03 : 0.02 * br, f * 0.8, t);
      return;
    }
    // folded quilt: on the bed in the day scene, on the mat later
    quilt.position.set(-0.68, m === 'day' ? R.MT : R.BY0 + R.MAT, -0.9); quilt.userData.set(0, 0, 0, 1); quilt.visible = m === 'day'; pillow2.visible = false;
    let p, f = { eyes: blink(t) ? 'closed' : 'open', mouth: 'smile', brow: null };
    if (m === 'day') { wrench.visible = true; const k = smooth(seg(t, 4.1, 4.45)); stand(h, -0.7, 0.012, -2.05, 0); const tw = Math.sin(t * 13) * (1 - k); p = mixPose({ spine: [0.35, 0.1, 0], head: [0.15, 0, 0], armR: [1.05 + tw * 0.12, 0.05, 0.2], elbowR: 0.7 + tw * 0.2, armL: [1.0, 0.1, 0], elbowL: 0.5 }, { spine: [-0.04, 0, 0], head: [-0.05, 0, 0.06], armR: [2.75, -0.55, 0], elbowR: 0.2, armL: [0.3, 0.75, 0], elbowL: 1.5 }, k); f = t < 4.1 ? { eyes: 'open', mouth: 'flat', brow: 'angry' } : { eyes: 'happy', mouth: 'grin', brow: null }; h.pose(p); ground(h, 0.012); }
    else if (t < 23.5) { const x = -2.42; stand(h, x, R.BY0, -1.0, -0.45); const k = 0.5 + 0.5 * Math.sin((t - 22.2) * 4); p = { spine: [-0.1 - 0.05 * k, 0, 0], head: [-0.22 - 0.05 * k, 0, 0], armR: [0.25, 0.5 + 0.12 * k, 0], armL: [0.25, 0.5 + 0.12 * k, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'closed', mouth: k > 0.5 ? 'o' : 'smile', brow: 'up' }; h.pose(p); ground(h, R.BY0); }
    else if (t < 25.5) { can.visible = true; stand(h, -1.12, R.BY0, -2.0, -0.2); const k = smooth(seg(t, 23.7, 24.05)); p = mixPose({ armR: [0.4, 0.15, 0], elbowR: 0.9, armL: [0.2, 0.15, 0] }, { armR: [1.2, 0.12, 0], elbowR: 1.3, armL: [0.35, 0.65, 0], elbowL: 1.6, head: [0, 0.12, 0.06] }, k); f = { eyes: t > 24.2 ? 'happy' : 'open', mouth: 'grin', brow: null }; h.pose(p); ground(h, R.BY0); }
    else { // in the chair, watching
      pop.visible = true; const wide = t > T.POLICE; const ry = wide ? 0.45 : 3 * Math.PI / 4; KU.chair.rotation.y = ry; stand(h, 0.98, 0, -1.72, ry); const e = 0.5 + 0.5 * Math.sin(t * 3.4);
      p = { legR: [1.45, 0.12], legL: [1.45, 0.12], kneeR: 1.35, kneeL: 1.35, spine: [-0.06, 0, 0], head: [0.02, 0, 0], };
      // bucket stands upright in front of the chest: left hand holds its side, right hand carries popcorn to the mouth
      h.pose(p); byHips(h, 0.98 + Math.sin(ry) * -0.02, R.BY0 + 0.45 + 0.105, -1.72, new THREE.Euler(0, ry, 0)); pop.rotation.set(0.06, 0, 0); armTo(h, 1, V3(0.17, 0.2, 0.51), V3(1, -0.7, -0.3));
      { const up = smooth(e), ch = smooth(seg(t, 36.8, 37.1)); const H = V3(lerp(0.03, -0.02, up), lerp(0.55, 0.8, up), lerp(0.37, 0.42, up)).lerp(V3(-0.5, 1.08 + 0.05 * Math.sin(t * 9), 0.12), ch); armTo(h, 0, H, V3(-1, -0.5, -0.2)); kern.visible = Math.cos(t * 3.4) > 0 && ch === 0; }
      f = { eyes: t > 28.4 && t < 29 ? 'happy' : wide ? 'happy' : blink(t) ? 'closed' : 'open', mouth: wide || t > 28.4 ? 'grin' : 'smile', brow: null }; }
    h.setFace(f);
  }

  // ---------- bandits ----------
  const PATH = [
    [[7.0, 3.95, -2.32], [7.6, 3.4, -2.33], [8.3, 3.38, -2.33], [8.8, 2.3, -2.32], [9.25, 1.36, -2.24], [17.4, 1.36, -2.24], [17.8, -1.35, -2.02], [25.2, -1.35, -2.02], [26.0, -0.2, -2.32], [31.0, -0.2, -2.32]],
    [[7.0, 3.2, -2.55], [7.6, 2.72, -2.58], [8.2, 2.7, -2.56], [8.6, 2.0, -2.34], [9.0, 1.05, -2.42], [9.25, 0.69, -2.88], [17.4, 0.69, -2.88], [17.8, -0.6, -2.02], [24.6, -0.6, -2.02], [25.4, 0.6, -2.72], [31.0, 0.6, -2.72]],
    [[7.0, 2.8, -2.12], [7.6, 2.32, -2.09], [8.2, 2.3, -2.12], [8.55, 1.75, -2.2], [8.9, 1.56, -1.66], [17.4, 1.56, -1.66], [17.8, 0.14, -2.02], [24.4, 0.14, -2.02], [25.2, 1.12, -1.8], [31.0, 1.12, -1.8]]];
  function banditUpdate(m, t) {
    const tools = []; torchL.intensity = 0; crow.rotation.set(Math.PI / 2, 0, 0); bat.rotation.set(Math.PI / 2, 0, 0);
    bandits.forEach((b, i) => { b.group.visible = m !== 'day'; if (m === 'day') return; let p, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; const w = t * 9 + i * 2;
      if (m === 'tease') { // slow-motion leap onto the bed, then flat on the lid
        const u = t < 1.3 ? t / 1.3 * 0.42 : 0.42 + (t - 1.3) / (T.LEAP - 1.3) * 0.58; const k = clamp(u); const X = [-1.4, -0.69, 0.02][i]; const y1 = R.LID + 0.1 + 0.17 * BS[i] / 0.7; const lnd = t > T.LEAP; const bn = lnd ? 0.1 * Math.abs(Math.sin((t - T.LEAP) * 11)) * Math.exp(-(t - T.LEAP) * 6) : 0;
        const pitch = lerp(0.5, 1.5, smooth(k * 1.1)); const y = lerp(1.18, y1, k) + Math.sin(k * Math.PI) * (0.5 - i * 0.05) + bn; byHips(b, X + (1 - k) * 0.12 * (i - 1), y, lerp(-2.75, -1.42, k), new THREE.Euler(pitch, 0, 0));
        p = lnd ? { armR: [2.65, -0.04, 0], armL: [2.65, -0.04, 0], elbowR: 0.1, elbowL: 0.1, head: [-0.75, 0, 0], legR: [-0.02, 0.05], legL: [-0.02, 0.05], footR: -1.2, footL: -1.2 } : { armR: [2.7 + 0.12 * Math.sin(w * 0.4), -0.12, 0], armL: [2.5, -0.12, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.75, 0, 0], legR: [0.45, 0.12], legL: [-0.2, 0.12], kneeR: 1.0, kneeL: 0.7 };
        f = lnd ? { eyes: t < T.LEAP + 0.2 ? 'squeeze' : 'dizzy', mouth: 'wavy', brow: null } : { eyes: i === 1 ? 'open' : 'wide', mouth: 'scream', brow: 'angry' }; b.pose(p); b.setFace(f); return; }
      const P = pathAt(PATH[i], t); let ry = P.a; const wk = P.mv; const sneak = t < 10; const gait = walkPose(P.d * (sneak ? 6.5 : 5) + i, sneak ? 0.4 : 0.55, sneak ? 0 : 0.6);
      b.group.visible = t > 6.7; const face = (a, k = 1) => { ry = angLerp(ry, a, k * (1 - wk)); };
      const idle = { armR: [0.25, 0.15, 0], elbowR: 0.5, armL: [0.2, 0.15, 0], elbowL: 0.4, legR: [0.03, 0.08], legL: [-0.03, 0.08] };
      if (t < 8.36) { p = { ...idle, spine: [0.22, 0, 0], head: [-0.2, Math.sin(t * 2.5 + i) * 0.22, 0] }; face(-Math.PI / 2); f = { eyes: 'open', mouth: i === 1 ? 'grin' : 'flat', brow: 'angry' }; p = i === 2 ? { ...p, armL: [1.0, -0.05, 0.1], elbowL: 0.75 } : { ...p, armR: [0.3, 0.1, 0], elbowR: 1.5 }; }
      else if (t < 10.7) { const k = smooth(seg(t, T.SCAN + 0.15, T.SCAN + 0.4)); p = mixPose({ ...idle, spine: [0.15, 0, 0] }, { armR: [1.6, 0.75, 0], elbowR: 1.5, armL: [1.6, 0.75, 0], elbowL: 1.5, spine: [-0.12, 0, 0], head: [-0.1, 0, 0] }, k); face(-Math.PI / 2 - 0.35 + 0.2 * i); if (k > 0.3) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (t < 18.0) { p = { ...idle, armR: [1.3, 0.6, 0], elbowR: 1.6, armL: [1.3, 0.6, 0], elbowL: 1.6, spine: [-0.08, Math.sin(t * 24 + i) * 0.03, 0], head: [0.05, 0, 0.05 * Math.sin(t * 20 + i)] }; face(-Math.PI / 2 + 0.55); f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else if (t < [25.2, 24.6, 24.4][i]) { face(0); const loop = t > 20.9; const cyc = [0, 0.33, 0][i]; const tt = loop ? 18.72 + ((t - 18.72) % 0.72) : t; const my = loop ? [18.72 + cyc, 19.44 + cyc] : HITS.filter((h) => (h[1] < -1) === (i === 0)).map((h) => h[0]); let up = 1; if (i < 2) { up = 0; for (const h of my) { const d = tt - h; if (d <= 0 && d > -0.32) up = Math.max(up, Math.sin((d + 0.32) / 0.32 * Math.PI * 0.9)); } }
        stand(b, P.x, 0.012, P.z, ry); // IK works in world space, so the body is placed first
        if (i < 2) { p = { ...idle, spine: [lerp(0.16, -0.08, up), 0, 0], head: [0.12, 0, 0], armR: [lerp(1.2, 2.4, up), 0, 0.2], elbowR: 0.5, armL: [0.3, 0.6, 0], elbowL: 1.3 }; b.pose(p); ground(b, 0.012); p = reach(b, 0, p, V3(P.x + lerp(-0.02, -0.2, up), lerp(1.03, 1.55, up), lerp(-1.6, -1.8, up))); f = { eyes: up > 0.4 ? 'open' : 'squeeze', mouth: 'frown', brow: 'angry' }; if (t > 19.95 && t < 20.9) f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; tools.push([i, lerp(i ? -0.27 : -0.1, 1.45, up)]); }
        else { const j = Math.sin(t * 17); p = { ...idle, spine: [0.3 + 0.03 * j, 0, 0], head: [-0.1, 0.1 * j, 0], armR: [1.0, 0.1, 0], elbowR: 0.4, armL: [1.0, 0.1, 0], elbowL: 0.4 }; b.pose(p); ground(b, 0.012); p = reach(b, 0, p, V3(P.x - 0.17, 0.885, -1.6 + 0.01 * j)); p = reach(b, 1, p, V3(P.x + 0.17, 0.885, -1.6 + 0.01 * j)); f = { eyes: 'squeeze', mouth: 'wavy', brow: 'angry' }; } }
      else if (t < T.POLICE) { const trap = t > T.SHUTW; if (!trap) { face([-0.5, 0.2, -1.15][i]); p = i === 0 ? { ...idle, armL: [2.2, 0.5, 0.5], elbowL: 2.0, head: [0.05, 0.3 * Math.sin(t * 2), 0.08] } : i === 1 ? { ...idle, armL: [0.9, 0.9, 0], elbowL: 0.7 + 0.2 * Math.sin(t * 7), armR: [0.4, 0.5, 0], elbowR: 0.6, head: [0, 0.35 * Math.sin(t * 2.4), 0] } : { ...idle, armL: [1.0 + 0.2 * Math.sin(t * 9), 0.6, 0], elbowL: 1.4, armR: [1.0 - 0.2 * Math.sin(t * 9), 0.6, 0], elbowR: 1.4, head: [-0.15, 0, 0] }; f = { eyes: blink(t, i) ? 'closed' : 'open', mouth: ['frown', 'flat', 'wavy'][i], brow: 'worried' }; }
        else { const k = smooth(seg(t, T.SHUTW, T.SHUTW + 0.25)); const j = Math.sin(t * 20 + i * 2); face([0.05, -0.1, -0.35][i]); p = mixPose(idle, { armR: [2.5 + 0.12 * j, 0.55, 0], elbowR: 1.3, armL: [2.5 - 0.12 * j, 0.55, 0], elbowL: 1.3, spine: [-0.05, 0.05 * j, 0], head: [-0.05, 0.25 * Math.sin(t * 7 + i), 0], legR: [0.03, 0.1], legL: [-0.03, 0.1] }, k); f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; } }
      else { face(0.15); const j = Math.sin(t * 16 + i); p = { ...idle, armR: [2.75, -0.45, 0], elbowR: 0.25 + 0.05 * j, armL: [2.75, -0.45, 0], elbowL: 0.25 - 0.05 * j }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; }
      if (wk > 0) p = mixPose(p, sneak ? { legR: gait.legR, legL: gait.legL, kneeR: gait.kneeR, kneeL: gait.kneeL } : gait, wk);
      stand(b, P.x, 0.012, P.z, ry); b.pose(p); ground(b, 0.012); b.setFace(f); });
    for (const [i, th] of tools) { const o = i ? bat : crow; bandits[i].group.updateMatrixWorld(true); const y = V3(0, Math.sin(th), Math.cos(th)), x = V3(1, 0, 0), z = V3().crossVectors(x, y); o.quaternion.copy(bandits[i].hands[0].getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, y, z))); }
    // hands at the face: the tool points outwards and up, never through the head
    if (m === 'main' && t > 8.95 && t < 18.0) for (const i of [0, 1]) { const o = i ? bat : crow, b = bandits[i]; b.group.updateMatrixWorld(true); const y = (i ? V3(-0.62, 0.7, 0.36) : V3(lerp(0.35, -0.4, smooth(seg(t, 9.5, 9.75))), 0.86, 0.36)).normalize(), z = V3(0, 0, 1).addScaledVector(y, -y.z).normalize(), x = V3().crossVectors(y, z); const wq = b.group.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, y, z))); o.quaternion.slerp(b.hands[0].getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq), smooth(seg(t, 8.95, 9.1))); }
    crow.visible = bat.visible = m === 'tease' ? t < T.LEAP - 0.12 : t < 30.24; crowL.visible = batL.visible = m === 'main' && t >= 30.24; torch.visible = m === 'main' && t > 7.3 && t < 9.2;
    if (torch.visible) { torch.updateWorldMatrix(true, false); const a = torch.localToWorld(V3(0, 0.26, 0)), b = torch.localToWorld(V3(0, 1.2, 0)); torchL.position.copy(a); torchL.target.position.copy(b); torchL.intensity = 14; }
  }

  // ---------- police ----------
  const SLAMS = [[T.SHUTW + 0.18, -0.75, 1.5, R.ZB + 0.2], [T.SHUTD + 0.18, R.X1 - 0.2, 1.0, -2.3]];
  function policeUpdate(t) { const on = t > 34; police.visible = on; cops.forEach((c) => (c.group.visible = t > 35.7)); const k = easeOut(seg(t, 34.4, 35.55)); police.position.set(lerp(17, 7.7, k), 0.001, -2.35); police.rotation.set(0, Math.PI, 0.035 * bump(t, 35.35, 1, 14, 5)); const a = Math.sin(t * 20) > 0; police.userData.r.emissiveIntensity = a ? 3 : 0.2; police.userData.b.emissiveIntensity = a ? 0.2 : 3; polR.position.set(police.position.x, 2.2, -1.6); polB.position.set(police.position.x + 0.4, 2.2, -2.8); polR.intensity = on && a ? 9 : 0; polB.intensity = on && !a ? 11 : 0;
    if (t > 35.7) cops.forEach((c, i) => { const w = seg(t, 35.8 + i * 0.1, 36.9 + i * 0.1); const x = lerp(5.5 + i * 0.5, 4.75 + i * 0.5, w); stand(c, x, 0, [-1.95, -2.6][i], -Math.PI / 2 + 0.25); const g = walkPose(x * 6 + i, 0.4); let p = mixPose({ armR: [1.5, 0.1, 0], elbowR: 0.1, armL: [0.2, 0.2, 0] }, { legR: g.legR, legL: g.legL, kneeR: g.kneeR, kneeL: g.kneeL }, w > 0 && w < 1 ? 1 : 0); if (i === 1) p = { ...p, armR: [0.3, 0.35, 0], elbowR: 1.4 }; c.pose(p); ground(c, x < 5.45 && x > 4.4 ? 0.063 : 0.0); c.setFace({ eyes: blink(t, i) ? 'closed' : 'open', mouth: 'flat', brow: 'angry' }); }); }

  // ---------- CCTV feeds ----------
  const feeds = [[[-2.62, 2.32, -0.15], [0.2, 0.75, -2.35], 62], [[4.0, 2.4, -0.3], [3.0, 0.3, -2.6], 62], [[9.0, 3.4, 2.5], [5.4, 0.8, -2.2], 44], [[-7.5, 2.6, 3.5], [-3.6, 0.9, -2], 44]].map(([p, q, f]) => { const c = new THREE.PerspectiveCamera(f, 532 / 324, 0.1, 400); c.position.set(...p); c.lookAt(...q); return c; });
  function renderFeeds() { const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(feedRT); KU.screen.visible = false; feedRT.scissorTest = true; feeds.forEach((c, i) => { const x = (i % 2) * 532, y = i < 2 ? 324 : 0; feedRT.viewport.set(x + 3, y + 3, 526, 318); feedRT.scissor.set(x + 3, y + 3, 526, 318); renderer.setRenderTarget(feedRT); renderer.shadowMap.autoUpdate = i === 0; renderer.render(scene, c); }); renderer.shadowMap.autoUpdate = true; KU.screen.visible = true; renderer.setRenderTarget(null); renderer.toneMapping = tm; }

  let bedS = { arm: 0, leaf: 0, mat: 0, lid: 0 };
  return { render(tv) {
    const t = stateT(tv), m = mode(tv); const under = camAt(tv)[1][1] < -1; const day = m === 'day';
    bedS = bedState(m, t); BU.setArm(bedS.arm); BU.setLeaf(bedS.leaf); BU.setMat(bedS.mat); BU.setLid(bedS.lid);
    BU.led.emissive.setHex(m === 'main' && t < 13.4 && Math.sin(t * 26) > 0 && t < 12.2 ? 0xff4030 : 0x30c0ff);
    // doors + shutters
    const od = m === 'day' ? 0 : m === 'tease' ? 1.5 : 1.5 * smooth(seg(t, T.DOOR, 7.5)) * (1 - easeIn(seg(t, 32.12, 32.4))); WU.door.rotation.y = -od; for (const h of WU.door.userData.handles) h.rotation.x = m === 'main' ? 0.6 * Math.sin(clamp(seg(t, 6.3, 6.85)) * Math.PI) : 0; WU.front.rotation.y = m === 'day' ? 0 : m === 'main' ? -1.45 * (1 - easeIn(seg(t, 32.3, 32.62))) : -1.45;
    const sl = (t0) => easeIn(seg(t, t0, t0 + 0.18)) + (t > t0 + 0.18 ? -0.02 * Math.abs(Math.sin((t - t0 - 0.18) * 20)) * Math.exp(-(t - t0 - 0.18) * 8) : 0); const M = m === 'main'; WU.shW.userData.setK(M ? sl(T.SHUTW) : 0); WU.shD.userData.setK(M ? sl(T.SHUTD) : 0); WU.shF.userData.setK(M ? sl(T.SHUTF) : 0); WU.fan.rotation.x = tv * 11;
    heroUpdate(m, t); banditUpdate(m, t); policeUpdate(tv);
    if (m === 'main' && t > 17.0 && t < 18.3) { const s = Math.exp(-(t - 17) * 7) * Math.cos((t - 17) * 22) * 0.18; KU.mat.scale.set(1 + s * 0.2, 1 - s, 1); KU.mat.position.y = R.BY0 + 0.002 + R.MAT / 2 * (1 - s); } else { KU.mat.scale.set(1, 1, 1); KU.mat.position.y = R.BY0 + 0.002 + R.MAT / 2; }
    // sensor lens and lasers
    const det = M && t > T.SENS && t < 13.4; const red = det || m === 'tease' || (M && t > T.SHUTW); RU.lens.color.setHex(red ? 0xff4030 : 0x40ff70); RU.lens.emissive.setHex(red ? 0xff2010 : 0x20ff50); RU.lens.emissiveIntensity = red ? 0.75 + 0.35 * Math.sin(t * 26) : 0.7;
    { const on = M && t > 9.15 && t < 10.62; const o = V3(1.32, 2.12, R.ZB + 0.12); const sw = Math.sin((t - 9.15) * 5); lasers.forEach((l, i) => { l.visible = on; if (!on) return; const e = V3(0.75 + i * 0.2 + sw * 0.14, 0.03, -1.55 - 0.25 * Math.abs(i - 3) + sw * 0.1); const d = e.clone().sub(o); l.scale.set(1, d.length(), 1); l.position.copy(o).addScaledVector(d, 0.5); l.quaternion.setFromUnitVectors(up, d.normalize()); }); }
    // air stream
    { let n = 0; if (M && t > 20.7 && t < 25.8) { const top = 0.55, bot = R.PIPEY + 0.3, L1 = top - bot, L2 = 0.471, L3 = R.BX0 - (R.PIPEX + 0.3), L4 = 1.1, LT = L1 + L2 + L3 + L4; for (let i = 0; i < 48; i++) { let u = ((t * 1.5 + i / 48 * LT * 1.0) % LT); const a = i * 2.4, r = 0.075 * Math.sqrt(hash(i)); let x, y, s = 1; const ox = Math.cos(a) * r, oz = Math.sin(a) * r * 0.6; if (u < L1) { x = R.PIPEX + ox; y = top - u; } else if (u < L1 + L2) { const q = (u - L1) / L2 * Math.PI / 2; x = R.PIPEX + 0.3 - Math.cos(q) * (0.3 + ox); y = bot - Math.sin(q) * (0.3 + ox); } else { const d = u - L1 - L2; x = R.PIPEX + 0.3 + d; const out = Math.max(0, d - L3); y = R.PIPEY - ox - out * out * 0.25 + ox * out * 2; s = 1 - out / L4; } if (Math.abs(x - (R.BX0 + 0.045)) < 0.07) s = 0.0001; m4.compose(V3(x, y, R.PIPEZ - 0.02 + oz), q4.identity(), V3(s, s, s)); air.setMatrixAt(n++, m4); } } air.count = n; air.visible = n > 0; air.instanceMatrix.needsUpdate = true; }
    // sparks
    { let n = 0; const ev = M ? HITS.map(([h, x]) => [h, x, -1.12, R.LID + 0.05]) : [[T.LEAP, -0.7, -0.5, R.LID + 0.05]]; for (const [h, x, z, y] of ev) { const u = t - h; if (u < 0 || u > 0.4) continue; for (let i = 0; i < 16; i++) { const a = hash(i + h * 7) * 6.28, v = 1 + hash(i * 3 + h) * 1.8; const vx = Math.cos(a) * v, vz = Math.sin(a) * v * 0.6 + 0.4, vy = 1.4 + hash(i * 5) * 2; const p = V3(x + vx * u, y + vy * u - 5 * u * u, z + vz * u); const s = 1 - u / 0.4; m4.compose(p, q4.setFromUnitVectors(up, V3(vx, vy - 10 * u, vz).normalize()), V3(s, s, s)); if (n < 80) sparks.setMatrixAt(n++, m4); } } sparks.count = n; sparks.visible = n > 0; sparks.instanceMatrix.needsUpdate = true; }
    // ---- light ----
    sky.day.visible = day; sky.night.visible = !day; scene.fog.color.setHex(day ? 0xcfe6f6 : 0x3a5098); const alarm = M && t > T.SENS && t < 13.4 ? 0.5 + 0.5 * Math.sin(t * 13) : m === 'tease' ? 0.35 + 0.35 * Math.sin(t * 13) : M && t > T.SHUTW && t < 34.62 ? 0.5 + 0.5 * Math.sin(t * 13) : 0;
    const wide = tv > 5.0 && day ? 1 : 0; hemi.color.setHex(day ? 0xfff6ea : under ? 0xe8f0ff : 0xa8bcff); hemi.groundColor.setHex(day ? 0x8a7a6a : 0x4a4a70); hemi.intensity = day ? 1.1 : under ? 0.75 : 0.95; key.color.setHex(day ? 0xfff0d8 : under ? 0xfff2e0 : 0xb4c8ff); key.intensity = day ? 1.7 : under ? 1.0 : 1.15; scene.environmentIntensity = day ? 0.36 : 0.26;
    lampL.intensity = day ? 0.4 : 3.2; RU.lampM.emissiveIntensity = day ? 0.15 : 0.95; hallL.intensity = day ? 1.4 : 3.6; bunkL.intensity = bunkL2.intensity = 2.6; const feedOn = M && t > 25.2 && (t < 29 || t > 35.6); scrL.intensity = M && t > 27.98 ? 1.6 : 0; /* from behind it only sparkles on the hair rim */ alarmL.intensity = alarm * 2.6;
    // ---- camera ----
    const [, cp, ct, fv] = camAt(tv), [, c0, q0, f0] = camAt(tv - 1 / 30); cam.position.set(...cp); let fov = fv; const tg = V3(ct[0], ct[1], -1.6); key.target.position.copy(tg); key.position.copy(tg).add(V3(3.5, 9, 13)); cam.lookAt(...ct); const cc = tv >= 29 && tv < 30.24 ? 1 : 0;
    if (!DBG && !cc) { const d = Math.min(12, cam.position.distanceTo(V3(...ct))); const a = 0.0028 * d; cam.position.x += (Math.sin(tv * 1.3) * 0.6 + Math.sin(tv * 2.9 + 1) * 0.4) * a; cam.position.y += (Math.sin(tv * 1.7 + 2) * 0.6 + Math.sin(tv * 3.3) * 0.4) * a; let sh = bump(tv, T.LEAP, 0.07) + bump(tv, 2.28, 0.03) + bump(tv, T.LAND, 0.06) + bump(tv, T.LEAF, 0.02) + bump(tv, T.ARM, 0.02) + bump(tv, T.SHUTW + 0.18, 0.05) + bump(tv, T.SHUTD + 0.18, 0.06) + bump(tv, T.SHUTF + 0.18, 0.03); for (const [h] of HITS) sh += bump(tv, h, 0.022, 50, 10); cam.position.y += sh; cam.position.x += sh * 0.5; cam.rotateZ(Math.sin(tv * 0.9) * 0.008); }
    if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); fov = DBG[6] || 40; } cam.fov = fov; if (window.JIT) { cam.position.x += window.JIT; cam.position.y += window.JIT; cam.near = 0.1 + Math.abs(window.JIT) * 3; } else cam.near = 0.1; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    camPrev.position.set(...c0); camPrev.lookAt(...q0); camPrev.fov = f0; camPrev.updateProjectionMatrix(); camPrev.updateMatrixWorld(); const pc = cam.clone(); pc.position.set(...cp); pc.lookAt(...ct); pc.updateMatrixWorld(); const fp = V3(...ct), a = fp.clone().project(pc), b = fp.clone().project(camPrev); const v = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (v.length() > 0.035) v.setLength(0.035); if (CUTS.some((c) => tv >= c - 0.001 && tv < c + 0.04)) v.set(0, 0); const vl = v.length(), ve = Math.max(0, vl - 0.012); blur.enabled = !DBG && ve > 0.0015; if (vl > 0) blur.uniforms.vel.value.copy(v).multiplyScalar(-0.9 * ve / vl);
    // ---- grade ----
    const fl = (x, w, k) => Math.max(0, 1 - Math.abs(tv - x) / w) * k; const g = grade.uniforms; g.time.value = tv; g.vhs.value = tv >= T.REW && tv < T.DAY + 0.08 ? 1 : 0; g.cctv.value = cc; g.red.value = under ? 0 : alarm * 0.16; g.flash.value = fl(T.LEAP, 0.06, 0.18) + fl(T.SENS, 0.06, 0.1) + fl(T.SHUTD + 0.18, 0.06, 0.14); g.sat.value = day ? 1.12 : 1.2;
    if (feedOn) renderFeeds(); composer.render(); hud.draw(tv, cam, { hero, bandits, hits: HITS, slams: SLAMS, cc });
    if (QS.get('chk')) window.CHK = check(m, t);
  } };

  // ---------- debug: penetrations of characters with the set + coplanar overlapping faces ----------
  function check(m, t) { const out = []; scene.updateMatrixWorld(true); const vis = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
    const ob = [['wallL', -3.2, -3, 0, 2.6, -4.2, 0], ['wallB', -3, 4.4, 0, 0.9, -4.2, -4], ['partF', 2, 2.15, 0, 2.6, -1.85, 0], ['partB', 2, 2.15, 0, 2.6, -4, -2.8], ['lintel', 2, 2.15, 2, 2.6, -2.8, -1.85], ['outF', 4.2, 4.4, 0, 2.6, -1.85, 0], ['outB', 4.2, 4.4, 0, 2.6, -4, -2.8], ['wardrobe', -2.8, -1.56, 0, 2.1, -4, -3.3], ['nstand', -2.7, -2.2, 0, 0.5, -1.18, -0.72], ['headbd', -1.98, -1.84, 0, 1.1, -1.55, -0.25], ['footbd', 0.44, 0.58, 0, 0.9, -1.55, -0.25], ['rails', -1.8, 0.4, 0.2, 0.45, -1.53, -1.49], ['floorB', -3, 2.4, -4.75, -4.6, -3.3, 0], ['bwall', -3, 2.4, -4.6, -2.1, -3.35, -3.2], ['bleft', -3.15, -3, -4.6, -2.8, -3.2, 0], ['bright', 2.4, 2.55, -4.6, -2.1, -3.2, 0], ['mat', -1.7, 0.3, -4.6, -4.26, -1.5, -0.3], ['shelf', -2.8, -1.25, -4.6, -2.7, -3.2, -2.76]]; if (bedS.lid > 0.9) ob.push(['lid', -1.8, 0.4, 0.4, 0.795, -1.5, -0.3]); if (M(t, m) > 0.9) ob.push(['shutD', 1.85, 1.9, 0, 2, -2.9, -1.75]);
    const boxes = ob.map(([n, a, b, c, d, e, f]) => [n, new THREE.Box3(V3(a, c, e), V3(b, d, f))]); const chars = [['hero', hero], ...bandits.map((b, i) => ['b' + (i + 1), b]), ...cops.map((c, i) => ['cop' + i, c])].filter(([, c]) => vis(c.group)); const pv = V3(); const parts = {};
    for (const [n, c] of chars) { parts[n] = []; c.group.traverse((o) => { if (!o.isMesh || !vis(o) || o === c.faceMesh || o === cone) return; const p = o.geometry.attributes.position; const bx = new THREE.Box3(); const hit = {}; const st = Math.max(1, Math.floor(p.count / 160)); for (let i = 0; i < p.count; i += st) { pv.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); bx.expandByPoint(pv); for (const [bn, B] of boxes) if (B.containsPoint(pv)) { const d = Math.min(pv.x - B.min.x, B.max.x - pv.x, pv.y - B.min.y, B.max.y - pv.y, pv.z - B.min.z, B.max.z - pv.z); hit[bn] = Math.max(hit[bn] || 0, d); } } for (const bn in hit) if (hit[bn] > 0.012) out.push(`${t.toFixed(2)} ${n} × ${bn} ${hit[bn].toFixed(3)} (${o.geometry.type})`); const cc = bx.getCenter(V3()), s = bx.getSize(V3()).multiplyScalar(0.36); parts[n].push(new THREE.Box3(cc.clone().sub(s), cc.clone().add(s))); }); }
    for (let i = 0; i < chars.length; i++) for (let j = i + 1; j < chars.length; j++) { let w = 0; for (const a of parts[chars[i][0]]) for (const b of parts[chars[j][0]]) if (a.intersectsBox(b)) { const q = a.clone().intersect(b).getSize(V3()); w = Math.max(w, Math.min(q.x, q.y, q.z)); } if (w > 0.015) out.push(`${t.toFixed(2)} ${chars[i][0]} × ${chars[j][0]} ${w.toFixed(3)}`); }
    // hands, forearms and anything held against every head
    for (const [n, c] of chars) { const inv = c.head.matrixWorld.clone().invert(); for (const [n2, c2] of chars) for (const sd of [0, 1]) c2.elbows[sd].traverse((o) => { if (!o.isMesh || !vis(o) || o === cone) return; const p = o.geometry.attributes.position; let d = 0; for (let i = 0; i < p.count; i += Math.max(1, Math.floor(p.count / 200))) { pv.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); pv.y -= 0.3; const q = Math.hypot(pv.x / 0.305, pv.y / 0.326, pv.z / 0.293); if (q < 1) d = Math.max(d, (1 - q) * 0.3); } if (d > 0.004) out.push(`${t.toFixed(2)} HEAD ${n} × ${n2} ${sd ? 'L' : 'R'} ${d.toFixed(3)} (${o.geometry.type})`); }); }
    // coplanar, same-facing, overlapping axis-aligned triangles of different meshes
    const G = new Map(); const A = V3(), B = V3(), C = V3(), N = V3(), E = V3(); scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !vis(o) || o.material.depthWrite === false) return; const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; if (n > 60000) return; for (let i = 0; i < n; i += 3) { const id = (k) => (ix ? ix.getX(i + k) : i + k); A.fromBufferAttribute(p, id(0)).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(p, id(1)).applyMatrix4(o.matrixWorld); C.fromBufferAttribute(p, id(2)).applyMatrix4(o.matrixWorld); N.crossVectors(B.clone().sub(A), E.copy(C).sub(A)); const ar = N.length() / 2; if (ar < 0.002) continue; N.normalize(); for (let ax = 0; ax < 3; ax++) if (Math.abs(N.getComponent(ax)) > 0.9999) { const d = A.getComponent(ax), k = `${ax}${N.getComponent(ax) > 0 ? '+' : '-'}${Math.round(d / 0.0015)}`; if (!G.has(k)) G.set(k, []); const u = (ax + 1) % 3, w = (ax + 2) % 3; const mm = (c) => [Math.min(A.getComponent(c), B.getComponent(c), C.getComponent(c)), Math.max(A.getComponent(c), B.getComponent(c), C.getComponent(c))]; G.get(k).push([o, mm(u), mm(w), d]); } } });
    const seen = new Set(); for (const [k, L] of G) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a[0] === b[0] || (a[0].material === b[0].material)) continue; const du = Math.min(a[1][1], b[1][1]) - Math.max(a[1][0], b[1][0]), dw = Math.min(a[2][1], b[2][1]) - Math.max(a[2][0], b[2][0]); if (du > 0.012 && dw > 0.012) { const nm = (o) => (o.name || o.geometry.type) + '#' + (o.material.color?.getHexString() || ''); const s = `COPLANAR ${'xyz'[+k[0]]}${k[1]}=${a[3].toFixed(3)} ${nm(a[0])} | ${nm(b[0])} [${Math.max(a[1][0], b[1][0]).toFixed(2)},${Math.max(a[2][0], b[2][0]).toFixed(2)} ${du.toFixed(2)}×${dw.toFixed(2)}]`; if (!seen.has(s) && seen.size < 60) { seen.add(s); out.push(s); } } }
    return out; }
  function M(t, m) { return m === 'main' ? seg(t, T.SHUTD, T.SHUTD + 0.18) : 0; }
}
