// «Броня Средневековья» — plasticine hero on a medieval battlefield tries armour layer by layer: shirt → 10 sweaters → chainmail
// → plate armour → great helm → heraldry. 9:16, 30 fps. Times = voice-over times (audio/armor_voice.mp3).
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
import { ArmorHUD } from './armor_hud.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, torsoR, TORSO_Z, shirtTex, SW_COLS, makeSweaters, makeChainmail, makePlate, makeGreatHelm, crestTex, makeShield, makeBanner,
  makeSword, makeMace, makeArrow, makeBow, makeHammer, makeAnvil, makeForge, makeField, skyTex, makeKettleHelm, makeHood } from './armor_models.js';

export const DURATION = 37;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- key times (voice) ----------
export const T = {
  ARROW0: 0.12, ARROW0HIT: 0.3, BATTLE: 1.3, SHIRT: 2.24, KNIGHT: 2.4, FIRST: 3.32, WIND: 3.4, SLASH: 3.72, RIP: 4.08, PAPER: 4.74,
  THEN: 5.22, PUT: 6.14, SW0: 6.2, SW1: 7.75, NOW: 8.06, HIT2: 8.52, SKIN: 10.02,
  BUT: 10.36, SHARP: 10.6, SHOT: 11.12, PIERCE: 12.02, LAYERS: 12.3, POOF: 13.25, CHAIN: 13.92, RINGS0: 13.95, RINGS1: 15.8,
  NOW2: 16.12, BOUNCE: 17.0, MACE: 17.6, MACE_HIT: 19.16, RIBS: 19.72, XR0: 19.4, XR1: 21.3,
  FORGE: 21.38, H1: 21.8, H2: 22.08, H3: 22.5, BACK: 23.0, CHEST: 23.78, ARMS: 24.32, LEGS: 24.68, BONK: 25.5,
  HEAD: 26.14, HELM: 27.24, DONG: 28.3, CREST: 29.82, FLAG: 30.24, ALLY: 30.84, ENEMY: 32.16, CONG: 32.72, READY: 33.54, END: 34.52,
};
const F = V3(-7.9, 0, -1.8); // forge spot
const HS = 0.74; // character scale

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
  [0.0, [0.18, 1.5, 1.05], [0.0, 1.45, 0.0], 38],
  [0.32, [0.2, 1.5, 1.1], [0.0, 1.44, 0.0], 38],
  [1.75, [2.4, 2.5, 7.2], [0.2, 1.3, -2.5], 50],
  [3.2, [1.9, 2.0, 6.0], [0.3, 1.2, -1.0], 48],
  [3.45, [0.9, 1.4, 3.3], [0.45, 1.1, 0.1], 44, 'whip'],
  [4.9, [0.7, 1.35, 3.0], [0.35, 1.05, 0.1], 44],
  [5.3, [0.05, 1.25, 2.6], [0.0, 1.05, 0.0], 44, 'whip'],
  [6.05, [0.0, 1.25, 2.45], [0.0, 1.05, 0.0], 44],
  [7.9, [0.1, 1.35, 3.3], [0.0, 1.0, 0.0], 46],
  [8.2, [1.3, 1.45, 3.4], [0.45, 1.05, 0.1], 46, 'whip'],
  [10.3, [1.1, 1.35, 3.1], [0.4, 1.05, 0.1], 46],
  // archer
  [10.45, [1.6, 1.35, 13.4], [3.0, 1.1, 15.8], 44, 'whip'],
  [11.1, [1.7, 1.3, 13.7], [3.0, 1.1, 15.6], 44],
  // (11.1 … 12.0: chase camera, see arrowCam)
  [12.05, [1.25, 1.3, 1.95], [0.05, 1.05, 0.1], 44, 'cut'],
  [13.15, [1.3, 1.32, 2.05], [0.05, 1.05, 0.1], 44],
  [13.4, [0.15, 1.2, 2.5], [0.0, 1.0, 0.0], 44, 'whip'],
  [13.85, [0.15, 1.2, 2.45], [0.0, 1.0, 0.0], 44],
  [14.0, [0.35, 1.08, 0.85], [0.0, 1.0, 0.1], 34, 'whip'],
  [15.9, [0.55, 1.3, 2.5], [0.0, 1.0, 0.0], 44],
  [16.3, [-0.8, 1.3, 2.6], [0.25, 1.05, 0.3], 46, 'whip'],
  [17.5, [-0.7, 1.3, 2.4], [0.2, 1.05, 0.2], 46],
  [17.9, [0.6, 1.45, 3.7], [0.55, 1.05, 0.1], 48, 'whip'],
  [19.3, [0.55, 1.4, 3.4], [0.5, 1.0, 0.1], 48],
  [19.55, [0.05, 1.12, 1.75], [0.0, 0.98, 0.0], 40, 'whip'],
  [21.3, [0.0, 1.12, 1.6], [0.0, 0.98, 0.0], 40],
  // forge
  [21.6, [F.x + 1.2, 1.25, F.z + 2.9], [F.x - 0.2, 0.8, F.z + 0.6], 44, 'whip'],
  [22.95, [F.x + 0.9, 1.15, F.z + 2.5], [F.x - 0.25, 0.75, F.z + 0.65], 44],
  // plates
  [23.3, [0.4, 1.25, 3.5], [0.0, 0.95, 0.0], 46, 'whip'],
  [24.0, [0.55, 1.3, 3.3], [0.0, 1.0, 0.0], 46],
  [24.95, [-0.3, 0.95, 3.4], [0.0, 0.8, 0.0], 46],
  [25.3, [1.0, 1.4, 3.8], [0.6, 1.05, 0.1], 48, 'whip'],
  [26.0, [0.9, 1.4, 3.6], [0.55, 1.05, 0.1], 48],
  [26.35, [0.0, 1.55, 2.0], [0.0, 1.5, 0.0], 42, 'whip'],
  [27.5, [0.05, 1.5, 2.1], [0.0, 1.45, 0.0], 42],
  [28.0, [-0.5, 1.55, 2.2], [0.0, 1.45, 0.0], 42],
  [28.6, [-0.45, 1.5, 2.3], [0.0, 1.45, 0.0], 42],
  [29.0, [0.3, 1.45, 4.3], [0.0, 1.2, 0.0], 48, 'whip'],
  [30.6, [0.4, 1.5, 4.6], [0.0, 1.25, 0.0], 48],
  [31.0, [-0.6, 1.6, 5.2], [-0.7, 1.1, 0.0], 50, 'whip'],
  [32.5, [-0.4, 1.55, 4.9], [-0.6, 1.1, 0.0], 50],
  [33.2, [0.0, 1.8, 5.4], [-0.3, 1.25, -0.5], 50],
  [37.0, [0.4, 4.6, 11.5], [-0.3, 1.5, -5], 52],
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
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
const BEATS = [T.ARROW0HIT, T.SLASH, T.RIP, T.SW1, T.HIT2, T.PIERCE, T.POOF, T.BOUNCE, T.MACE_HIT, T.RIBS, T.H1, T.H2, T.H3, T.CHEST, T.ARMS, T.LEGS, T.BONK, T.HELM, T.DONG, T.CREST, T.FLAG, T.CONG];
const bump = (t, t0, amp, f = 9, dec = 6) => (t < t0 ? 0 : Math.sin((t - t0) * f) * Math.exp(-(t - t0) * dec) * amp);

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.background = skyTex(); scene.fog = new THREE.Fog(0xcfe6f0, 35, 120);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 500); const camPrev = cam.clone(); scene.add(cam);
  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xfff8ec, 0x7a8a5a, 1.1); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45; }
  const key = new THREE.DirectionalLight(0xfff0dc, 2.0); scene.add(key.target); key.castShadow = true; key.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 60 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8d8ff, 0.5); fill.position.set(-6, 4, 14); scene.add(fill); scene.add(fill.target);
  const fireL = new THREE.PointLight(0xff8a30, 0, 6, 1.4); fireL.position.set(F.x - 0.9, 0.6, F.z - 0.5); scene.add(fireL);
  const sparkL = new THREE.PointLight(0xffb040, 0, 4, 1.5); scene.add(sparkL);

  // ---------- world ----------
  const field = makeField(scene);
  const forge = makeForge(); forge.position.copy(F); scene.add(forge);
  const anvil = makeAnvil(); anvil.position.set(F.x - 0.32, 0, F.z + 0.42 + 0.62); scene.add(anvil);
  const ANVIL_TOP = 0.555;
  const hotPlate = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), new THREE.MeshStandardMaterial({ color: 0x6a6a70, emissive: 0xff6a1a, emissiveIntensity: 1.5, metalness: 0.5, roughness: 0.4 }));
  hotPlate.scale.set(1, 0.35, 0.8); hotPlate.position.set(anvil.position.x - 0.06, ANVIL_TOP + 0.003 - Math.cos(Math.PI * 0.32) * 0.16 * 0.35, anvil.position.z); scene.add(hotPlate); hotPlate.castShadow = true;

  // ---------- characters ----------
  const people = [];
  const mkC = (o, sc = HS) => { const c = new Char3D({ smooth: true, ...o }); scene.add(c.group); c.group.scale.setScalar(sc); people.push(c); return c; };
  const hero = mkC({ coat: '#f4efe2', pants: '#6a4a2e', shoes: '#4a2f1f', sole: '#2a1a10', coatLen: 0, hair: '#8a4a22', skin: '#f2c49b' });
  // fix hair coverage: a full back/side hair shell so the skull never shows through between the spikes (no "bald spots")
  for (const [p0, pl, t0, tl] of [[0.9, 1.2, 0, 0.5], [1.12, 0.76, 0.44, 0.26]]) { const hb = new THREE.Mesh(new THREE.SphereGeometry(0.318, 40, 24, Math.PI * p0, Math.PI * pl, Math.PI * t0, Math.PI * tl), hero.M.hair); hb.scale.set(1.04, 1.1, 1.02); hb.castShadow = true; hero.hair.add(hb); }
  const knight = mkC({ coat: '#8a2a24', pants: '#3a3434', shoes: '#2a2420', sole: '#151210', coatLen: 0.28, hair: '#3a2a1a', skin: '#e8b48a', mustache: '#3a2a1a' });
  const brute = mkC({ coat: '#5a3a2a', pants: '#2a2a2c', shoes: '#1a1a1a', sole: '#111111', coatLen: 0.3, hair: '#2a1a10', skin: '#d8a078', beard: '#3a2418' }, 0.86);
  const archer = mkC({ coat: '#3a6a34', pants: '#4a3a2a', shoes: '#3a2a1a', sole: '#1a1410', coatLen: 0.25, hair: '#6a4a2a', skin: '#f0c098' });
  const allies = [mkC({ coat: '#2a5ad8', pants: '#3a3a44', shoes: '#2a2420', sole: '#151210', coatLen: 0.28, hair: '#4a2a1a', skin: '#f2c49b', mustache: '#4a2a1a' }), mkC({ coat: '#2a5ad8', pants: '#3a3a44', shoes: '#2a2420', sole: '#151210', coatLen: 0.28, hair: '#c89a5a', skin: '#e8b48a' })];
  const runners = [0, 1, 2].map((i) => mkC({ coat: '#8a2a24', pants: '#3a3434', shoes: '#2a2420', sole: '#151210', coatLen: 0.28, hair: '#3a2a1a', skin: ['#e8b48a', '#f2c49b', '#d8a078'][i] }));
  const army = [0, 1, 2, 3, 4, 5].map((i) => mkC({ coat: '#2a5ad8', pants: '#3a3a44', shoes: '#2a2420', sole: '#151210', coatLen: 0.28, hair: '#3a2a1a', skin: ['#e8b48a', '#f2c49b', '#d8a078'][i % 3] }));
  // helmets / hoods for the extras (hair hidden underneath — nothing pokes through)
  for (const c of [knight, ...runners, ...allies, ...army]) { const h = makeKettleHelm(c.o.coat === '#2a5ad8' ? 0xb8bec8 : 0x6a6e76); c.head.add(h); c.hair.visible = false; shadowAll(h); }
  { const h = makeHood('#3a6a34'); archer.head.add(h); archer.hair.visible = false; shadowAll(h); }
  { const h = makeKettleHelm(0x4a4e56); h.scale.setScalar(1.02); brute.head.add(h); brute.hair.visible = false; shadowAll(h); }
  // simple breastplates for the soldiers (lathe, same as the hero's but darker) + tabard colours come from the coat
  for (const c of [knight, brute, ...runners, ...allies, ...army]) { const g = new THREE.Group(); g.scale.z = 0.76; const prof = [[0.13, 0.7], [0.262, 0.655], [0.276, 0.42], [0.29, 0.15], [0.305, -0.005]];
    const loop = [...prof, ...prof.map(([r, y], i) => [r - 0.014, i < 2 ? y - 0.014 : y]).reverse(), prof[0]].map(([r, y]) => new THREE.Vector2(r, y)); const m = new THREE.Mesh(new THREE.LatheGeometry(loop, 40), metal(c === brute ? 0x5a5e66 : c.o.coat === '#2a5ad8' ? 0xc0c6d0 : 0x7a7e86, 0.35)); g.add(m); c.spine.add(g); shadowAll(g); }
  // ally shields with the same crest
  const crest = crestTex(); const enemyCrest = crestTex('#d8302a', '#2a2420');
  const allyShields = [...allies, ...army].map((c) => { const s = makeShield(crest); s.scale.setScalar(0.85); c.hands[1].add(s); s.position.set(0, -0.08, 0.17); s.rotation.x = 1.8; shadowAll(s); return s; });
  const knightShield = makeShield(enemyCrest); knightShield.scale.setScalar(0.85);  knightShield.position.set(0, -0.06, 0.17); shadowAll(knightShield);
  const armyBanners = army.filter((_, i) => i % 2 === 0).map((c) => { const b = makeBanner(crest); b.scale.setScalar(0.9); scene.add(shadowAll(b)); return { c, b }; });

  // ---------- plasticine look (people, except face, metal and transparent) ----------
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);

  // ---------- hero outfit layers ----------
  const torsoMesh = hero.spine.children.find((o) => o.isMesh);
  const shirtA = shirtTex(false), shirtB = shirtTex(true); for (const tx of [shirtA, shirtB]) tx.offset.x = 0.5;
  torsoMesh.material = new THREE.MeshStandardMaterial({ map: shirtA, roughness: 0.7 });
  const sweaters = makeSweaters(hero);
  const mail = makeChainmail(hero);
  const plate = makePlate(hero);
  const helm = makeGreatHelm(); hero.head.add(helm); shadowAll(helm); helm.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial) o.castShadow = false; });
  const shield = makeShield(crest); hero.hands[1].add(shield); shield.position.set(0, -0.06, 0.17); shadowAll(shield);
  const banner = makeBanner(crest); scene.add(shadowAll(banner));
  // base positions of plate parts (for the fly-in)
  const plateParts = [...plate.chest, ...plate.arms.flat(), ...plate.legs.flat()]; for (const p of plateParts) p.userData.base = p.position.clone();
  // ribs for the x-ray
  const ribs = new THREE.Group(); hero.spine.add(ribs); ribs.scale.z = TORSO_Z * 0.95;
  const boneM = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, toneMapped: false }); const crackM = new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false });
  { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.6, 10), boneM); col.position.set(0, 0.33, -0.15); ribs.add(col);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.02), boneM); st.position.set(0, 0.47, 0.19); ribs.add(st);
    for (let i = 0; i < 6; i++) { const y = 0.27 + i * 0.06; const r = torsoR(y) - 0.035; for (const s of [-1, 1]) { const pts = []; for (let k = 0; k <= 12; k++) { const a = Math.PI * (0.06 + 0.86 * k / 12); pts.push(V3(s * Math.sin(a) * r, y - 0.05 * Math.pow(k / 12, 1.5), -Math.cos(a) * r)); }
      const tg = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.012, 6), boneM); ribs.add(tg); } }
    const ck = new THREE.Group(); ribs.add(ck); ribs.userData.crack = ck; for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.012), crackM); b.position.set(0.15 + (i % 2 ? 0.012 : -0.012), 0.34 + i * 0.03, 0.07); b.rotation.z = i % 2 ? 0.6 : -0.6; ck.add(b); } }
  ribs.visible = false;
  const xMat = new THREE.MeshBasicMaterial({ color: 0x3aa8ff, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
  // weapons & props
  const sword = makeSword(); knight.hands[0].add(sword); sword.rotation.set(Math.PI, 0, 0); sword.position.set(0, -0.05, 0.0);
  const mace = makeMace(); brute.hands[0].add(mace); mace.rotation.set(Math.PI, 0, 0); mace.position.set(0, -0.02, 0); mace.scale.setScalar(1.15);
  const bow = makeBow(); scene.add(bow);
  const hammer = makeHammer(); hero.hands[0].add(hammer); hammer.rotation.set(Math.PI, 0, 0); hammer.position.set(0, -0.0, 0); hammer.scale.setScalar(1.35);
  const allySwords = allies.map((a) => { const s = makeSword(); a.hands[0].add(s); s.rotation.set(Math.PI, 0, 0); s.position.set(0, -0.05, 0); return s; });
  const runnerSwords = runners.map((a) => { const s = makeSword(); a.hands[0].add(s); s.rotation.set(Math.PI / 2, 0, 0); s.position.set(0, -0.05, 0.02); return s; });
  const arrows = [0, 1, 2, 3].map(() => { const a = makeArrow(); scene.add(a); return a; }); // 0: hook, 1: pierce, 2: bounce, 3: helmet
  const nockArrow = makeArrow(); bow.add(nockArrow);
  const volley = new THREE.InstancedMesh((() => { const g = new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5); g.rotateX(Math.PI / 2); return g; })(), sm(0x3a2a1a), 60); volley.frustumCulled = false; scene.add(volley);
  for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // apply the plasticine material to people (skip faces, metals, transparent, emissive, basic)
  { const done = new Set(); const faces = new Set(people.map((p) => p.faceMesh));
    for (const p of people) p.group.traverse((o) => { if (!o.isMesh || faces.has(o)) return; for (const m of [].concat(o.material)) { if (done.has(m) || !m.isMeshStandardMaterial || m.transparent || m.emissive?.r > 0.1) continue; done.add(m);
      if (m.metalness > 0.4) { m.bumpMap = clayBump; m.bumpScale = 2.0; m.needsUpdate = true; continue; }
      if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = Math.max(m.roughness, 0.5); m.metalness = 0; m.needsUpdate = true; } }); }

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 60; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.01, 0.06, 0.01), new THREE.MeshBasicMaterial({ color: 0xffc860, toneMapped: false }), 200); sparks.frustumCulled = false; scene.add(sparks);
  const shreds = []; { const m = new THREE.MeshStandardMaterial({ color: 0xf4efe2, side: THREE.DoubleSide, roughness: 0.8 }); for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.05 + hash(i) * 0.05, 0.04 + hash(i * 3) * 0.05), m); s.castShadow = true; scene.add(s); shreds.push(s); } }
  const yarn = []; { for (let i = 0; i < 20; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.02 + hash(i) * 0.02, 0.008, 6, 12), sm(new THREE.Color(SW_COLS[i % 10]).getHex())); scene.add(s); yarn.push(s); } }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.25, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.6; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && (m.transparent || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); const bg = scene.background; scene.background = null; aoRender(...args); scene.background = bg; for (const o of hid) o.visible = true; hid.length = 0; }; }
  // (the sky texture is drawn by three as a 2x2 plane; under GTAO's override material it became a dark quad at the origin)
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.25, 0.5, 0.92); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new ArmorHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const face = (ch, f, t, ph = 0) => { if (f.eyes === 'open' && blink(t, ph)) f = { ...f, eyes: 'closed' }; ch.setFace({ brow: null, ...f }); };
  // simple IK: hand tip (local point) reaches a world target
  function reach(ch, side, base, target, tipLocal, k = 1) { const key = side ? 'armL' : 'armR', ek = side ? 'elbowL' : 'elbowR'; let a = [...(base[key] || [1.2, 0.3, 0])], e = base[ek] ?? 0.3; const tip = V3();
    const err = () => { ch.pose({ ...base, [key]: a, [ek]: e }); ch.group.updateMatrixWorld(true); ch.hands[side].localToWorld(tip.copy(tipLocal)); return tip.distanceTo(target); };
    let best = err(); for (let it = 0; it < 50; it++) { const st = 0.2 * Math.pow(0.92, it); for (const [i, d] of [[0, st], [0, -st], [1, st], [1, -st], [2, st], [2, -st]]) { const old = i < 2 ? a[i] : e; if (i < 2) a[i] += d; else e = clamp(e + d, 0, 2.4); const v = err(); if (v < best) best = v; else { if (i < 2) a[i] = old; else e = old; } } }
    const p0 = base[key] || [0.2, 0.1, 0]; const out = { ...base, [key]: [lerp(p0[0], a[0], k), lerp(p0[1], a[1], k), 0], [ek]: lerp(base[ek] ?? 0.3, e, k) }; ch.pose(out); return out; }
  // IK solve only (no posing): arm [fwd, out] + elbow so that tipLocal (hand coords) lands on target
  function solveArm(ch, side, base, target, tipLocal, init = [1.6, 0.0], e0 = 0.2) { const key = side ? 'armL' : 'armR', ek = side ? 'elbowL' : 'elbowR'; let a = [...init, 0], e = e0; const tip = V3();
    const err = () => { ch.pose({ ...base, [key]: a, [ek]: e }); ch.group.updateMatrixWorld(true); ch.hands[side].localToWorld(tip.copy(tipLocal)); return tip.distanceTo(target); };
    let best = err(); for (let it = 0; it < 60; it++) { const st = 0.25 * Math.pow(0.92, it); for (const [i, d] of [[0, st], [0, -st], [1, st], [1, -st], [2, st], [2, -st]]) { const old = i < 2 ? a[i] : e; if (i < 2) a[i] += d; else e = clamp(e + d, 0, 2.2); const v = err(); if (v < best) best = v; else { if (i < 2) a[i] = old; else e = old; } } }
    return { a: [a[0], a[1], 0], e }; }
  // weapon strike: rest → wind-up overhead → contact exactly at t0 (tip on target) → small rebound → back to rest
  function strike(ch, side, base, t, t0, target, tipLocal, rebound = 0.2, wind = 0.35) { const key = side ? 'armL' : 'armR', ek = side ? 'elbowL' : 'elbowR';
    const REST = { a: [0.5, 0.1, 0], e: 0.5 }, UP = { a: [3.0, 0.1, 0], e: 0.35 }; let A = REST;
    const mixA = (P, Q, k) => ({ a: P.a.map((v, i) => lerp(v, Q.a[i], k)), e: lerp(P.e, Q.e, k) });
    if (t > t0 - wind - 0.12 && t < t0 + 0.75) { const S = solveArm(ch, side, base, target, tipLocal);
      if (t < t0 - 0.1) A = mixA(REST, UP, smooth(seg(t, t0 - wind - 0.12, t0 - 0.12)));
      else if (t < t0) A = mixA(UP, S, easeIn(seg(t, t0 - 0.1, t0)));
      else if (t < t0 + 0.3) A = mixA(S, UP, Math.max(0, bump(t, t0, rebound, 14, 7)));
      else A = mixA(S, REST, smooth(seg(t, t0 + 0.3, t0 + 0.75))); }
    ch.pose({ ...base, [key]: A.a, [ek]: A.e }); return A; }
  // count of sweaters on at time t (each pops on in 0.15 s)
  const swT = (k) => T.SW0 + k * (T.SW1 - T.SW0) / 9;
  const nSweat = (t) => (t >= T.POOF ? 0 : Array.from({ length: 10 }, (_, k) => (t >= swT(k) ? 1 : 0)).reduce((a, b) => a + b, 0));
  const armorT = { chest: T.CHEST - 0.25, arms: T.ARMS - 0.22, legs: T.LEGS - 0.2 };
  // arrow flight: from a to b (world), parabola, returns [pos, dir]
  function flight(a, b, u, arc = 0.6) { const p = V3().lerpVectors(a, b, u); p.y += Math.sin(Math.PI * u) * arc; const d = V3().subVectors(b, a); d.y += Math.cos(Math.PI * u) * Math.PI * arc; return [p, d.normalize()]; }
  const aimArrow = (o, p, d) => { o.position.copy(p); o.quaternion.setFromUnitVectors(V3(0, 0, 1), d); };
  const ARCHER = V3(3.0, 0, 15.8);
  const heroChestLocal = (z = 0) => V3(0.015, 0.45, torsoR(0.45) * TORSO_Z + z);

  function heroUpdate(t) {
    const H = hero; let p = {}, f = { eyes: 'open', mouth: 'smile' }; let blinkOK = true; let x = 0, z = 0, ry = 0, y = 0;
    const n = nSweat(t); const puff = n / 10;
    hero.arms.forEach((a, i) => { a.position.x = (i === 0 ? -1 : 1) * (0.25 + 0.022 * n); }); // sweaters push the shoulders out
    const br = Math.sin(t * 2.2) * 0.02;
    if (t < T.FIRST) { // hook: startled by an arrow, looks around, looks down at the shirt
      if (t < T.ARROW0HIT) { p = { armR: [0.1, 0.1, 0], armL: [0.1, 0.1, 0], head: [0.05, 0.1, 0] }; f = { eyes: 'happy', mouth: 'smile' }; }
      else if (t < 1.0) { const j = Math.sin(clamp((t - T.ARROW0HIT) / 0.4) * Math.PI); y = j * 0.12; p = { armR: [2.5, 1.05, 0], elbowR: 0.3, armL: [2.5, 1.05, 0], elbowL: 0.3, legR: [0.3 * j, 0.1], legL: [0.1, 0.1], kneeR: 0.5 * j, kneeL: 0.2 * j, head: [-0.1, -0.25, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
      else if (t < T.SHIRT) { const look = Math.sin((t - 1.0) * 3.2); p = { armR: [0.5, 0.35, 0], elbowR: 1.2, armL: [0.5, 0.35, 0], elbowL: 1.2, head: [0, 0.55 * look, 0], spine: [0.05, 0.1 * look, 0] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; blinkOK = false; }
      else { const k = smooth(seg(t, T.SHIRT, T.SHIRT + 0.35)); p = mixPose({ armR: [0.5, 0.35, 0], elbowR: 1.2, armL: [0.5, 0.35, 0], elbowL: 1.2 }, { armR: [0.75, 0.05, 0], elbowR: 1.5, armL: [0.75, 0.05, 0], elbowL: 1.5, head: [0.45, 0, 0], spine: [0.08, 0, 0] }, k); f = { eyes: 'open', mouth: 'o', brow: 'worried' }; if (t > 2.95) { p.head = [0.1, 0.4, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
    } else if (t < T.THEN) { // the knight's sword rips the shirt
      if (t < T.SLASH) { p = { armR: [0.2, 0.4, 0], elbowR: 0.5, armL: [0.2, 0.4, 0], elbowL: 0.5, head: [0, 0.5, 0], spine: [0, 0.1, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
      else if (t < T.RIP + 0.1) { const k = Math.exp(-(t - T.SLASH) * 6); p = { armR: [-0.45, 0.7, 0], elbowR: 0.4, armL: [-0.45, 0.7, 0], elbowL: 0.4, spine: [-0.1 * k, 0, 0.12 * k], head: [-0.2, 0.2, 0.1] }; f = { eyes: 'squeeze', mouth: 'scream' }; blinkOK = false; x = -0.06 * (1 - k); }
      else { p = { armR: [0.6, 0.6, 0], elbowR: 0.9, armL: [0.6, 0.6, 0], elbowL: 0.9, head: [0.42, 0, 0], spine: [0.08, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; x = -0.06;
        if (t > 4.6) { p.head = [0.1, 0, 0.1]; f = { eyes: 'open', mouth: 'wavy', brow: 'worried' }; blinkOK = true; } }
    } else if (t < T.POOF) { // sweaters
      const out = 0.12 + puff * 0.75; x = t < T.THEN + 0.4 ? lerp(-0.06, 0, smooth(seg(t, T.THEN, T.THEN + 0.4))) : 0;
      p = { armR: [0.12, out, 0], elbowR: 0.25, armL: [0.12, out, 0], elbowL: 0.25, spine: [0, 0, 0], head: [0, 0, 0], legR: [0, 0.03 + puff * 0.08], legL: [0, 0.03 + puff * 0.08] };
      f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (t > T.PUT - 0.3 && t < T.SW1 + 0.25) { const ph = (t - T.SW0) / ((T.SW1 - T.SW0) / 9); y = Math.max(0, Math.sin(clamp(ph) * Math.PI * 9)) * 0.03; f = { eyes: 'happy', mouth: 'grin' }; }
      if (t > T.SW1 + 0.25) { f = { eyes: 'happy', mouth: 'smile' }; p.head = [0, 0, 0.06 * Math.sin(t * 2)]; }
      if (t > T.HIT2 && t < T.HIT2 + 0.8) { const w = Math.exp(-(t - T.HIT2) * 6); p.spine = [0, 0, -0.12 * w * Math.cos((t - T.HIT2) * 18)]; f = { eyes: 'squeeze', mouth: 'grin' }; }
      if (t > T.HIT2 + 0.5 && t < T.BUT) { p.armR = [0.7, out, 0]; p.elbowR = 0.6; f = { eyes: 'happy', mouth: 'grin' }; }
      if (t > T.PIERCE - 0.05) { const w = Math.exp(-(t - T.PIERCE) * 5); p.spine = [-0.15 * w, 0, 0]; p.head = [-0.15, 0, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; z = -0.05 * (1 - w); }
    } else if (t < T.MACE) { // chainmail
      p = { armR: [0.1, 0.25, 0], elbowR: 0.3, armL: [0.1, 0.25, 0], elbowL: 0.3 }; f = { eyes: 'open', mouth: 'smile' };
      if (t < T.CHAIN) { const k = smooth(seg(t, T.POOF, T.POOF + 0.3)); p = { armR: [0.3, 0.5 - 0.25 * k, 0], elbowR: 0.5, armL: [0.3, 0.5 - 0.25 * k, 0], elbowL: 0.5, head: [0.2, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
      else if (t < T.RINGS1) { p = { armR: [0.12, 0.42, 0], elbowR: 0.2, armL: [0.12, 0.42, 0], elbowL: 0.2, head: [0.25, 0.15 * Math.sin(t * 2), 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (t < T.BOUNCE - 0.4) { p = { armR: [0.3, 0.3, 0], elbowR: 1.6, armL: [0.3, 0.3, 0], elbowL: 1.6, head: [0, -0.25, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'angry' }; }
      else { const w = t > T.BOUNCE ? Math.exp(-(t - T.BOUNCE) * 5) : 0; p = { armR: [0.3, 0.3, 0], elbowR: 1.6, armL: [0.3, 0.3, 0], elbowL: 1.6, spine: [-0.06 * w, 0, 0], head: [0, -0.2, 0] }; f = t > T.BOUNCE ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'open', mouth: 'flat', brow: 'angry' };
        if (t > T.BOUNCE + 0.25) { p.armR = [1.35, 0.35, 0]; p.elbowR = 1.45; p.head = [0, 0, 0.12]; } }
    } else if (t < T.FORGE + 0.25) { // mace hit → x-ray
      if (t < T.MACE_HIT - 0.05) { p = { armR: [0.4, 0.3, 0], elbowR: 0.8, armL: [0.4, 0.3, 0], elbowL: 0.8, head: [0, 0.45, 0] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; blinkOK = false; }
      else { const w = Math.exp(-(t - T.MACE_HIT) * 7); const k = smooth(seg(t, T.MACE_HIT, T.MACE_HIT + 0.2)); x = -0.12 * k;
        p = { armR: [0.9, 0.0, 0], elbowR: 1.9, armL: [0.9, 0.0, 0], elbowL: 1.9, spine: [0.35 * k, 0, -0.18 * k + 0.1 * w], head: [-0.15, -0.1, 0.1], kneeR: 0.35 * k, kneeL: 0.35 * k, legR: [0.2 * k, 0.05], legL: [0.2 * k, 0.05], hipY: -0.06 * k };
        f = { eyes: t < T.XR0 ? 'squeeze' : t < T.RIBS ? 'wide' : 'x', mouth: t < T.RIBS ? 'scream' : 'wavy' }; blinkOK = false; }
    }
    if (t >= T.FORGE + 0.25 && t < T.BACK + 0.2) { // forge: hammering a hot breastplate on the anvil
      x = F.x; z = F.z + 0.42; ry = 0; const strikes = [T.H1, T.H2, T.H3]; let raise = 1; for (const s of strikes) { if (t > s - 0.28 && t < s) raise = Math.min(raise, 1 - smooth(seg(t, s - 0.28, s))); if (t >= s && t < s + 0.22) raise = Math.min(raise, smooth(seg(t, s + 0.02, s + 0.22)) * 0.999); }
      if (t < strikes[0] - 0.28) raise = smooth(seg(t, T.FORGE + 0.25, T.H1 - 0.28)); if (t > T.H3 + 0.22) raise = 0.4;
      const base = { armL: [0.25, 0.2, 0], elbowL: 0.6, spine: [0.22, 0, 0], head: [0.25, 0, 0], kneeR: 0.08, kneeL: 0.08, hipY: -0.01 };
      const hit = V3(hotPlate.position.x, ANVIL_TOP + 0.06, hotPlate.position.z); const up = V3(hit.x + 0.05, hit.y + 0.55, hit.z - 0.25);
      H.group.position.set(x, 0, z); H.group.rotation.set(0, ry, 0); H.pose(base);
      reach(H, 0, { ...base, armR: [1.0, 0.1, 0], elbowR: 0.6 }, V3().lerpVectors(hit, up, raise), V3(0, -0.39, 0), 1);
      f = { eyes: raise < 0.1 ? 'squeeze' : 'open', mouth: 'grin', brow: 'angry' }; H.setFace(f); return;
    }
    if (t >= T.BACK + 0.2) { // plate armour, helm, heraldry, finale
      p = { armR: [0.15, 0.32, 0], elbowR: 0.25, armL: [0.15, 0.32, 0], elbowL: 0.25 }; f = { eyes: 'open', mouth: 'smile' };
      if (t < T.BONK - 0.6) { p = { armR: [0.15, 0.4, 0], elbowR: 0.2, armL: [0.15, 0.4, 0], elbowL: 0.2, head: [0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; if (t > T.LEGS + 0.3) { p = { armR: [0.6, 0.6, 0], elbowR: 2.0, armL: [0.6, 0.6, 0], elbowL: 2.0, head: [0, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; } }
      else if (t < T.HEAD) { p = { armR: [0.6, 0.6, 0], elbowR: 2.0, armL: [0.6, 0.6, 0], elbowL: 2.0, head: [0, 0.35, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'angry' }; if (t > T.BONK) { const w = Math.exp(-(t - T.BONK) * 6); p.spine = [0, 0, 0.05 * w]; f = { eyes: 'happy', mouth: 'grin' }; } }
      else if (t < T.CREST - 0.3) { p = { armR: [0.15, 0.3, 0], elbowR: 0.25, armL: [0.15, 0.3, 0], elbowL: 0.25, head: [-0.12 * (1 - smooth(seg(t, T.HELM - 0.3, T.HELM))), 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' };
        if (t > T.HELM) { const w = Math.exp(-(t - T.HELM) * 6); p.kneeR = p.kneeL = 0.15 * w; p.hipY = -0.03 * w; }
        if (t > T.DONG) { const w = Math.exp(-(t - T.DONG) * 5); p.head = [0, 0, 0.08 * w * Math.cos((t - T.DONG) * 20)]; }
        if (t > T.DONG + 0.3) { p.armR = [1.1, 0.7, 0]; p.elbowR = 1.2; } }
      else { // shield in the left hand, banner in the right
        const k = smooth(seg(t, T.CREST - 0.3, T.CREST + 0.1)); p = mixPose({ armR: [0.15, 0.3, 0], elbowR: 0.25, armL: [0.15, 0.3, 0], elbowL: 0.25 }, { armR: [0.55, 0.42, 0], elbowR: 1.15, armL: [0.42, 0.42, 0], elbowL: 1.35 }, k);
        if (t > T.ALLY && t < T.ENEMY) { p.armL = [0.95, 0.15, 0]; p.elbowL = 1.1; } // shows the shield to the allies
        if (t > T.CONG) { const j = Math.abs(Math.sin((t - T.CONG) * 4.4)); const on = t < 35.6; y = on ? j * 0.2 : 0; p = { armR: [lerp(0.55, 1.6, smooth(seg(t, T.CONG, T.CONG + 0.3))), 0.42, 0], elbowR: lerp(1.15, 0.6, smooth(seg(t, T.CONG, T.CONG + 0.3))), armL: [0.42, 0.42, 0], elbowL: 1.35, legR: [0.25 * j, 0.1], legL: [0.25 * j, 0.1], kneeR: 0.4 * j, kneeL: 0.4 * j }; } }
    }
    if (!(t >= T.FORGE + 0.25 && t < T.BACK + 0.2)) { p.spine = p.spine || [0, 0, 0]; p.spine = [p.spine[0] + br * 0.3, p.spine[1], p.spine[2]]; }
    H.group.position.set(x, y, z); H.group.rotation.set(0, ry, 0); H.pose(p); shield.rotation.x = (p.armL?.[0] ?? 0) + (p.elbowL ?? 0.15);
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; H.setFace({ brow: null, ...f });
  }
  // outfit visibility per time
  function outfitUpdate(t) {
    const n = nSweat(t); torsoMesh.material.map = t >= T.RIP ? shirtB : shirtA;
    const cutOn = t > T.LAYERS - 0.1 && t < T.POOF - 0.05;
    sweaters.forEach((L, k) => { const on = k < n; const u = on ? seg(t, swT(k), swT(k) + 0.14) : 0; const s = on ? lerp(1.35, 1, easeOut(u)) : 1; const sq = t > T.HIT2 && t < T.HIT2 + 0.8 ? 1 - 0.04 * Math.exp(-(t - T.HIT2) * 6) * Math.cos((t - T.HIT2) * 20) : 1;
      L.full.visible = on && !cutOn; L.cut.visible = on && cutOn; for (const g of [L.full, L.cut]) g.scale.set(s * sq, (on && u < 1 ? lerp(0.9, 1, u) : 1), 0.74 * s * sq);
      for (const sl of L.sleeves) { sl.visible = on; } });
    const mk = clamp((t - T.RINGS0) / (T.RINGS1 - T.RINGS0)); mail.set(t >= T.RINGS0 && t < 99 ? mk : 0, t);
    // plate parts fly in from the left (forge side)
    const fly = (parts, t0, dir) => parts.forEach((pp, i) => { const u = seg(t, t0 + i * 0.03, t0 + 0.28 + i * 0.03); pp.visible = t >= t0 + i * 0.03 - 0.4 && t > T.BACK; const e = easeOut(u); pp.position.copy(pp.userData.base).add(dir.clone().multiplyScalar(1 - e)); pp.rotation.z = (1 - e) * 1.5; });
    fly(plate.chest, armorT.chest, V3(-1.6, 0.6, 0.8)); plate.arms.forEach((ps, i) => fly(ps, armorT.arms + i * 0.08, V3(0, 1.0, 1.2))); plate.legs.forEach((ps, i) => fly(ps, armorT.legs + i * 0.08, V3(0, 0.9, 1.2)));
    // helmet: drops from above onto the head; hair squashes under it and hides
    { const u = seg(t, T.HELM - 0.65, T.HELM); const on = t > T.HELM - 0.75; helm.visible = on; const dy = on ? (1 - easeIn(u)) * 2.4 + Math.abs(bump(t, T.HELM, 0.04, 30, 9)) : 0; helm.position.set(0, -0.005 + dy, 0); helm.rotation.y = (1 - u) * 1.2;
      const bottom = helm.position.y + 0.3 - 0.3; // helmet bottom in hair-group coords (hair origin at head y 0.3)
      const hairTop = 0.45; const squash = clamp((bottom + 0.3 - 0.0) / hairTop); hero.hair.visible = !on || u < 0.85; hero.hair.scale.set(lerp(0.9, 1, squash), clamp(squash, 0.2, 1), lerp(0.9, 1, squash));
      if (!on) hero.hair.scale.set(1, 1, 1); hero.faceMesh.visible = !(on && u >= 0.85);
      const ey = helm.userData.eyes; const bl = blink(t, 0.7) || (t > T.DONG && t < T.DONG + 0.35); ey.forEach((e) => (e.scale.y = bl ? 0.12 : 0.65)); helm.userData.plume.rotation.x = bump(t, T.HELM, 0.25, 14, 4) + Math.sin(t * 3) * 0.04; }
    shield.visible = t > T.CREST - 0.15; shield.scale.setScalar(shield.visible ? 0.95 * easeOutBack(seg(t, T.CREST - 0.15, T.CREST + 0.15), 2) : 1);
    sword.visible = knight.group.visible; hammer.visible = t > T.FORGE && t < T.BACK + 0.2;
  }
  function extrasUpdate(t) {
    // ---- the knight: runs in (hook) → slash → swings at the sweaters → leaves ----
    knight.group.visible = t > 2.0 && t < 10.36; if (knight.group.visible) { const KX = 1.12, KZ = 0.34; const ry = -Math.PI / 2;
      if (t < 3.3) { const u = smooth(seg(t, 2.0, 3.3)); place(knight, lerp(5.5, KX, u), 0, lerp(-3.5, KZ, u), Math.atan2(KX - 5.5, KZ + 3.5) * (1 - u) + ry * u); knight.pose({ ...walkPose(t * 14, 0.7, 1), armR: [1.0, 0.2, 0], elbowR: 0.6 }); face(knight, { eyes: 'open', mouth: 'grin', brow: 'angry' }, t); }
      else { place(knight, KX, 0, KZ, ry); const base = { armL: [0.5, 0.2, 0], elbowL: 1.2, spine: [0.1, -0.1, 0], legR: [0.3, 0.1], kneeR: 0.3, legL: [-0.2, 0.1], kneeL: 0.1, hipY: -0.03 };
        // slash across the shirt front (tip passes in front of the chest), then a chop into the puffy sweaters that bounces off
        const t0 = t < 6 ? T.SLASH : T.HIT2; const tgt = t < 6 ? V3(-0.16, 1.03, 0.2) : V3(0.02, 1.12, 0.29);
        const arm = strike(knight, 0, base, t, t0, tgt, V3(0, -1.0, 0), t > 6 ? 0.35 : 0.12);
        face(knight, t > T.HIT2 + 0.2 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'open', mouth: 'grin', brow: 'angry' }, t); } }
    // ---- runners in the hook (charging in the background) ----
    runners.forEach((r, i) => { r.group.visible = t < 5.2; if (!r.group.visible) return; const sp = 2.2 + i * 0.3; const x0 = [-3.5, 2.5, 5.5][i], z0 = [-16, -18, -14][i]; place(r, x0 + Math.sin(t + i) * 0.3, 0, z0 + t * sp, 0.15 * (i - 1)); r.pose({ ...walkPose(t * 13 + i, 0.75, 1), armR: [1.6, 0.2, 0], elbowR: 0.4 }); face(r, { eyes: 'open', mouth: 'scream', brow: 'angry' }, t, i); });
    // ---- archer ----
    archer.group.visible = ((t > 10.0 && t < 12.1) || (t > 16.0 && t < 17.1)) && !(t > T.SHOT + 0.01 && t < T.PIERCE); /* hidden while the camera chases the arrow (it starts inside him) */ place(archer, ARCHER.x, 0, ARCHER.z, Math.PI - 0.18);
    { const draw = t < T.SHOT ? smooth(seg(t, 10.45, 10.95)) : 1 - smooth(seg(t, T.SHOT, T.SHOT + 0.08)); archer.pose({ armL: [1.5, 0.05, 0], elbowL: 0.05, armR: [1.45, -0.25, 0], elbowR: lerp(0.6, 2.4, draw), spine: [0, 0.2, 0], head: [0, -0.15, 0] }); face(archer, { eyes: t < T.SHOT ? 'half' : 'open', mouth: t < T.SHOT ? 'flat' : 'smile', brow: 'angry' }, t);
      // bow in the left (front) hand, belly toward the target, string pulled to the right (draw) hand; arrow on the string, tip forward
      bow.visible = archer.group.visible; archer.group.updateMatrixWorld(true); const pb = archer.hands[1].localToWorld(V3(0, -0.04, 0)), pd = archer.hands[0].localToWorld(V3(0, -0.04, 0));
      const fw = V3(0, 0, 1).applyQuaternion(archer.group.quaternion); fw.y = 0; fw.normalize(); bow.position.copy(pb); bow.up.set(0, 1, 0); bow.lookAt(pb.clone().add(fw));
      const pull = Math.max(0, pb.clone().sub(pd).dot(fw) - bow.userData.BRACE); const nk = bow.userData.setDraw(t < T.SHOT ? pull : 0);
      nockArrow.visible = t < T.SHOT && t > 10.4; nockArrow.position.set(0.012, 0.01, nk.z + 0.76); nockArrow.rotation.set(0, 0, 0); }
    // ---- brute with a mace ----
    brute.group.visible = (t > T.MACE - 0.2 && t < T.FORGE + 0.3) || (t > 24.9 && t < 26.4); if (brute.group.visible) { const BX = 1.28, BZ = 0.36; const ry = -Math.PI / 2;
      const maceTip = V3(0, -0.02 - 0.62 * 1.15, 0);
      if (t < T.FORGE + 0.3) { const u = smooth(seg(t, T.MACE - 0.2, T.MACE + 0.6)); place(brute, lerp(4.5, BX, u), 0, BZ, ry); const base = { ...(u < 1 ? walkPose(t * 10, 0.5) : {}), armL: [0.4, 0.3, 0], elbowL: 0.8, legR: [0.25, 0.1], kneeR: 0.25, spine: [0.15, -0.1, 0] };
        strike(brute, 0, base, t, T.MACE_HIT, V3(0.34, 1.0, 0.12), maceTip, 0.1, 0.5); face(brute, { eyes: 'open', mouth: t > T.MACE_HIT ? 'grin' : 'flat', brow: 'angry' }, t, 0.4); }
      else { place(brute, BX + 0.04, 0, BZ, ry); const base = { armL: [0.4, 0.3, 0], elbowL: 0.8, legR: [0.25, 0.1], kneeR: 0.25, spine: [0.15, -0.1, 0], head: t > T.BONK + 0.2 ? [0.1, 0, 0.15 * Math.sin(t * 6)] : [0, 0, 0] };
        strike(brute, 0, base, t, T.BONK, V3(0.38, 1.02, 0.12), maceTip, 0.5, 0.5); face(brute, t > T.BONK + 0.15 ? { eyes: 'dizzy', mouth: 'wavy' } : { eyes: 'open', mouth: 'grin', brow: 'angry' }, t, 0.4); } }
    // ---- allies (enter suspicious with raised swords, see the crest, cheer) ----
    allies.forEach((a, i) => { a.group.visible = t > 30.4; if (!a.group.visible) return; const tx = [-1.25, -1.95][i], tz = [0.55, -0.35][i]; const u = smooth(seg(t, 30.5 + i * 0.15, 31.5 + i * 0.15)); const x = lerp(-4.5 - i, tx, u);
      place(a, x, 0, tz, Math.PI / 2 - 0.35 + (t > T.CONG ? 0.25 : 0)); let p = u < 1 ? walkPose(t * 10 + i, 0.5) : {};
      if (t < T.ENEMY + 0.05) p = { ...p, armR: [2.6, 0.2, 0], elbowR: 0.4, armL: [0.6, 0.3, 0], elbowL: 1.2 }; else if (t < T.CONG) p = { armR: [0.4, 0.2, 0], elbowR: 0.4, armL: [0.6, 0.3, 0], elbowL: 1.2 };
      else { const j = Math.abs(Math.sin((t - T.CONG) * 4.4 + i)); p = { armR: [2.7, 0.4, 0], elbowR: 0.3, armL: [0.6, 0.3, 0], elbowL: 1.2, legR: [0.2 * j, 0.1], legL: [0.2 * j, 0.1], kneeR: 0.3 * j, kneeL: 0.3 * j }; a.group.position.y = j * 0.12; }
      a.pose(p); face(a, t < T.ENEMY ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : { eyes: 'happy', mouth: 'grin' }, t, i); });
    // ---- army (finale) ----
    army.forEach((a, i) => { a.group.visible = t > 32.3; if (!a.group.visible) return; const x = [-2.6, 2.0, -3.4, 2.9, -1.0, 1.0][i], z = [-2.0, -2.2, -3.8, -3.6, -3.2, -3.4][i]; place(a, x, 0, z, -0.1 * Math.sign(x));
      const j = Math.abs(Math.sin((t - 32.3) * 4.2 + i * 1.3)); const holdsB = i % 2 === 0; a.group.position.y = j * 0.1;
      a.pose({ armR: holdsB ? [0.55, 0.42, 0] : [2.7, 0.4, 0], elbowR: holdsB ? 1.15 : 0.3, armL: [0.6, 0.3, 0], elbowL: 1.2, legR: [0.2 * j, 0.1], legL: [0.2 * j, 0.1], kneeR: 0.3 * j, kneeL: 0.3 * j }); face(a, { eyes: 'happy', mouth: 'grin' }, t, i); });
  }
  // banner carried in a hand (pole stays vertical, fist grips it at pole height gripY)
  function holdBanner(b, ch, t, gripY, vis, unf = 1) { b.visible = vis; if (!vis) return; ch.group.updateMatrixWorld(true); const hp = ch.hands[0].localToWorld(V3(0, -0.04, 0.0)); const s = b.scale.x; b.position.set(hp.x, hp.y - gripY * s, hp.z); b.rotation.set(0, ch.group.rotation.y - 0.5, 0); b.userData.wave(t, 1, unf); }

  return {
    render(t) {
      // ---- characters & outfits ----
      heroUpdate(t); outfitUpdate(t); extrasUpdate(t); field.update(t);
      holdBanner(banner, hero, t, 0.85, t > T.FLAG - 0.35, easeOutBack(seg(t, T.FLAG - 0.3, T.FLAG + 0.2), 1.4));
      if (banner.visible && t < T.FLAG + 0.2) banner.scale.setScalar(0.9 * clamp(seg(t, T.FLAG - 0.35, T.FLAG - 0.1) * 1.0 + 0.0001)); else banner.scale.setScalar(0.9);
      for (const { c, b } of armyBanners) holdBanner(b, c, t + hash(b.id), 0.85, c.group.visible);
      // ---- x-ray (mace hit) ----
      const xr = t > T.XR0 && t < T.XR1; ribs.visible = xr; ribs.userData.crack.visible = t > T.RIBS; ribs.userData.crack.scale.setScalar(easeOutBack(seg(t, T.RIBS, T.RIBS + 0.2), 3) + 0.0001);
      hero.group.traverse((o) => { if (!o.isMesh || o.parent === ribs || o.parent === ribs.userData.crack) return; if (xr) { if (!o.userData.mat0) o.userData.mat0 = o.material; o.material = xMat; o.castShadow = false; } else if (o.userData.mat0) { o.material = o.userData.mat0; o.userData.mat0 = null; o.castShadow = true; } });
      // ---- arrows ----
      arrows.forEach((a) => (a.visible = false)); let arrowCam = 0, chase = null;
      { const a = arrows[0]; if (t > T.ARROW0 && t < 5.0) { a.visible = true; const A = V3(-2.5, 3.2, 3.0), B = V3(0.42, 0.18, 0.55); const u = seg(t, T.ARROW0, T.ARROW0HIT); const [p, d] = flight(A, B, u, 0.3); const dd = t >= T.ARROW0HIT ? V3().subVectors(B, A).normalize() : d; aimArrow(a, t >= T.ARROW0HIT ? B : p, dd); if (t >= T.ARROW0HIT) a.rotateX(bump(t, T.ARROW0HIT, 0.25, 40, 6)); } }
      // pierce: archer → hero chest (through the sweaters), sticks with the hero
      { const a = arrows[1]; const tip = hero.spine.localToWorld(heroChestLocal(0.0)); if (t > T.SHOT && t < T.POOF) { a.visible = true; const A = V3(ARCHER.x - 0.35, 1.08, ARCHER.z - 0.35); const u = seg(t, T.SHOT, T.PIERCE);
          if (t < T.PIERCE) { const [p, d] = flight(A, tip, u, 0.35); aimArrow(a, p, d); chase = [p, d]; arrowCam = 1 - seg(t, T.PIERCE - 0.12, T.PIERCE); }
          else { hero.spine.updateMatrixWorld(true); const dl = V3(0.17, 0.0, -1).normalize(); const q = hero.spine.getWorldQuaternion(new THREE.Quaternion()); const d = dl.applyQuaternion(q); aimArrow(a, tip, d); a.rotateZ(bump(t, T.PIERCE, 0.2, 40, 8)); } } }
      // bounce off the chainmail
      { const a = arrows[2]; if (t > 16.2 && t < T.BOUNCE + 1.2) { a.visible = true; const tip = hero.spine.localToWorld(heroChestLocal(0.035)); const A = V3(4.5, 1.3, 6.5); if (t < T.BOUNCE) { const [p, d] = flight(A, tip, seg(t, 16.2, T.BOUNCE), 0.15); aimArrow(a, p, d); }
          else { const u = t - T.BOUNCE; const p = tip.clone().add(V3(0.9 * u, 2.2 * u - 4.9 * u * u, 1.1 * u)); if (p.y < 0.02) p.y = 0.02; a.position.copy(p); a.rotation.set(u * 14, u * 9, 0); } } }
      // ding off the helmet
      { const a = arrows[3]; if (t > T.DONG - 0.45 && t < T.DONG + 1.0) { a.visible = true; const tip = hero.head.localToWorld(V3(0.1, 0.45, 0.36)); const A = V3(-4, 2.4, 5.5); if (t < T.DONG) { const [p, d] = flight(A, tip, seg(t, T.DONG - 0.45, T.DONG), 0.2); aimArrow(a, p, d); } else { const u = t - T.DONG; a.position.copy(tip).add(V3(-1.2 * u, 2.5 * u - 4.9 * u * u, 1.0 * u)); a.rotation.set(u * 12, u * 6, 0); } } }
      // volley in the sky (hook + finale)
      { let n = 0; const vis = t < 3.5 || t > 33.5; if (vis) for (let i = 0; i < 40; i++) { const per = 2.4, ph = ((t + hash(i) * per) % per) / per; const x0 = -20 + hash(i * 3) * 8, z0 = -12 - hash(i * 5) * 10; const p = V3(x0 + ph * 30, 3 + Math.sin(ph * Math.PI) * 9 + hash(i) * 2, z0 + ph * 4); const d = V3(30, Math.cos(ph * Math.PI) * 9 * Math.PI, 4).normalize(); qq.setFromUnitVectors(V3(0, 0, 1), d); m4.compose(p, qq, V3(1, 1, 1)); volley.setMatrixAt(n++, m4); } volley.count = n; volley.instanceMatrix.needsUpdate = true; volley.visible = n > 0; }
      // ---- forge glow, hot plate cooling ----
      { const near = t > T.FORGE - 0.5 && t < T.BACK + 0.5; fireL.intensity = near ? 3 + Math.sin(t * 17) * 0.6 : 0; forge.userData.fireMat.color.setHSL(0.07, 1, 0.55 + Math.sin(t * 13) * 0.05); hotPlate.visible = t < T.BACK + 0.25; hotPlate.material.emissiveIntensity = lerp(2.2, 0.4, seg(t, T.H1, T.BACK)); }
      // ---- particles ----
      { let n = 0; const burst = (t0, pos, cnt, spd, life = 0.5) => { if (t < t0 || t > t0 + life) return; const u = t - t0; for (let i = 0; i < cnt; i++) { const a = hash(i * 7 + t0) * 6.283, el = 0.3 + hash(i * 3 + t0) * 1.0; const v = spd * (0.5 + hash(i + t0)); const p = V3(pos.x + Math.cos(a) * Math.cos(el) * v * u, pos.y + Math.sin(el) * v * u - 4.9 * u * u, pos.z + Math.sin(a) * Math.cos(el) * v * u); const sc = 1 - u / life; qq.setFromEuler(eu.set(a, el, 0)); m4.compose(p, qq, V3(sc, sc * 1.5, sc)); if (n < 200) sparks.setMatrixAt(n++, m4); } };
        const hitP = V3(hotPlate.position.x, ANVIL_TOP + 0.06, hotPlate.position.z); for (const s of [T.H1, T.H2, T.H3]) burst(s, hitP, 40, 3.2, 0.55);
        burst(T.BOUNCE, hero.spine.localToWorld(heroChestLocal(0.04)), 30, 2.5, 0.4); burst(T.BONK, hero.spine.localToWorld(V3(0.25, 0.45, 0.1)), 30, 2.5, 0.4); burst(T.DONG, hero.head.localToWorld(V3(0.1, 0.45, 0.36)), 26, 2.5, 0.4);
        if (t > T.FORGE && t < T.BACK) for (let i = 0; i < 12; i++) { const u = ((t * 0.6 + hash(i)) % 1); m4.compose(V3(F.x - 0.9 + (hash(i * 3) - 0.5) * 0.4 + Math.sin(t * 3 + i) * 0.05, 0.5 + u * 1.5, F.z - 0.5 + (hash(i * 5) - 0.5) * 0.3), qq.identity(), V3(1 - u, 1 - u, 1 - u)); sparks.setMatrixAt(n++, m4); }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; sparkL.intensity = 0; for (const s of [T.H1, T.H2, T.H3]) if (t > s && t < s + 0.3) { sparkL.intensity = 4 * (1 - (t - s) / 0.3); sparkL.position.copy(hitP).add(V3(0, 0.2, 0.2)); } }
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        // sweater pops (small puffs), the big «poof» when the sweaters vanish, dust under the arrow & feet
        for (let k = 0; k < 10; k++) { const t0 = swT(k); if (t > t0 && t < t0 + 0.35) { const u = (t - t0) / 0.35; for (let i = 0; i < 3; i++) { const a = i * 2.1 + k; put(hero.spine.localToWorld(V3(Math.cos(a) * 0.45, 0.4 + Math.sin(a) * 0.3, 0.2)), 0.15 + u * 0.25, new THREE.Color(SW_COLS[k]).getHex(), 0.7 * (1 - u)); } } }
        if (t > T.POOF && t < T.POOF + 0.8) { const u = (t - T.POOF) / 0.8; for (let i = 0; i < 18; i++) { const a = i * 0.35; put(hero.spine.localToWorld(V3(Math.cos(a) * (0.3 + u * 0.6), 0.35 + Math.sin(a) * (0.4 + u * 0.4), 0.1)), 0.35 + u * 0.4, new THREE.Color(SW_COLS[i % 10]).getHex(), 0.8 * (1 - u)); } }
        if (t > T.ARROW0HIT && t < T.ARROW0HIT + 0.8) { const u = (t - T.ARROW0HIT) / 0.8; for (let i = 0; i < 6; i++) put(V3(0.42 + Math.cos(i) * u * 0.3, 0.05 + u * 0.1, 0.55 + Math.sin(i) * u * 0.3), 0.15 + u * 0.3, 0xb8a890, 0.6 * (1 - u)); }
        if (t > T.MACE_HIT && t < T.MACE_HIT + 0.5) { const u = (t - T.MACE_HIT) / 0.5; for (let i = 0; i < 6; i++) put(hero.spine.localToWorld(V3(0.3 + u * 0.3, 0.45 + Math.sin(i * 2) * 0.2, 0.1)), 0.15 + u * 0.2, 0xffffff, 0.5 * (1 - u)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // shirt shreds and yarn bits
      shreds.forEach((s, i) => { const u = t - T.RIP; s.visible = u > 0 && u < 1.6; if (!s.visible) return; const p0 = hero.spine.localToWorld(V3(0.05 - (i % 5) * 0.03, 0.3 + (i % 7) * 0.04, 0.16)); s.position.set(p0.x + (0.4 + hash(i) * 0.8) * u * (i % 2 ? 1 : -0.5), Math.max(0.02, p0.y + (1.2 + hash(i * 3)) * u - 1.8 * u * u), p0.z + (0.3 + hash(i * 5) * 0.6) * u); s.rotation.set(u * (4 + i), u * 3, u * 2); });
      yarn.forEach((s, i) => { const u = t - T.POOF; s.visible = u > 0 && u < 1.0; if (!s.visible) return; const p0 = hero.spine.localToWorld(V3(0, 0.35, 0)); const a = i * 0.9; s.position.set(p0.x + Math.cos(a) * u * 1.4, Math.max(0.02, p0.y + Math.sin(a) * u * 0.8 + 1.0 * u - 2 * u * u), p0.z + 0.3 + hash(i) * u); s.rotation.set(u * 8, u * 5, 0); });
      // ---- lights follow the action ----
      const [cp1, ct1, fov] = camAt(t); { const tg = V3(ct1[0], 0.8, ct1[2]); key.target.position.copy(tg); key.position.copy(tg).add(V3(6, 10, 9)); fill.target.position.copy(tg); }
      // ---- grade ----
      grade.uniforms.time.value = t; const xk = xr ? Math.min(seg(t, T.XR0, T.XR0 + 0.15), 1 - seg(t, T.XR1 - 0.15, T.XR1)) : 0;
      grade.uniforms.tint.value.set(lerp(1, 0.3, xk), lerp(1, 0.42, xk), lerp(1, 0.62, xk)); grade.uniforms.sat.value = lerp(1.12, 0.7, xk); grade.uniforms.contrast.value = 1.06;
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = flp(T.SLASH, 0.06, 0.25) + flp(T.PIERCE, 0.06, 0.25) + flp(T.MACE_HIT, 0.08, 0.4) + flp(T.BONK, 0.07, 0.3) + flp(T.HELM, 0.07, 0.25) + flp(T.CONG, 0.1, 0.3) + flp(T.XR0, 0.06, 0.5) + flp(T.XR1, 0.06, 0.4);
      // ---- camera ----
      let cp = cp1, ct = ct1, fv = fov; let [cq0, ctq0, fov0] = camAt(t - 1 / 30);
      const chaseAt = (tt) => { if (tt <= T.SHOT || tt >= T.PIERCE) return null; const A = V3(ARCHER.x - 0.35, 1.08, ARCHER.z - 0.35); const tip = V3(0.02 * HS, 1.02, 0.12); const u = seg(tt, T.SHOT, T.PIERCE); const [p, d] = flight(A, tip, u, 0.35); const side = V3(-d.z, 0, d.x).normalize(); const back = 0.85 + 0.6 * (1 - u); return [p.clone().sub(d.clone().multiplyScalar(back)).add(V3(0, 0.22, 0)).add(side.multiplyScalar(0.18)), p.clone().add(d.clone().multiplyScalar(2.0)), 52]; };
      { const c = chaseAt(t); if (c) { cp = c[0].toArray(); ct = c[1].toArray(); fv = c[2]; const c0 = chaseAt(t - 1 / 30); if (c0) { cq0 = c0[0].toArray(); ctq0 = c0[1].toArray(); fov0 = c0[2]; } } }
      cam.position.set(...cp); cam.lookAt(...ct); cam.fov = fv;
      if (!DBG) { const d = Math.min(20, Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2])); const amp = 0.003 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fv * (1 - 0.05 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cq0); camPrev.lookAt(...ctq0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const shake = bump(t, T.SLASH, 0.03, 45, 7) + bump(t, T.MACE_HIT, 0.05, 40, 6) + bump(t, T.BONK, 0.04, 40, 7) + bump(t, T.HELM, 0.03, 40, 7) + bump(t, T.H1, 0.012, 50, 9) + bump(t, T.H2, 0.012, 50, 9) + bump(t, T.H3, 0.015, 50, 9) + bump(t, T.PIERCE, 0.02, 45, 8);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      // motion blur from camera motion (whips)
      const fp = V3(...ct); const a = fp.clone().project(cam), b = fp.clone().project(camPrev); const velS = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (velS.length() > 0.03) velS.setLength(0.03);
      const jump = Math.hypot(cp[0] - cq0[0], cp[1] - cq0[1], cp[2] - cq0[2]); const isCut = CUTS.some((c) => Math.abs(t - c) < 0.04) || (chaseAt(t) && !chaseAt(t - 1 / 30)) || (!chaseAt(t) && chaseAt(t - 1 / 30));
      if ((jump > 3) || isCut || chaseAt(t)) velS.set(0, 0);
      const vl = velS.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) velS.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(velS).multiplyScalar(-0.9);
      if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      // ---- HUD ----
      const P = (v) => hud.proj(v, cam);
      const swordTip = (() => { sword.updateMatrixWorld(true); return P(sword.localToWorld(V3(0, 0.8, 0))); })();
      hud.draw(t, cam, { hero, brute, allies, nSweat: nSweat(t), swCols: SW_COLS, arrowCam, swordHit: swordTip,
        bouncePt: P(hero.spine.localToWorld(heroChestLocal(0.04))), ribPt: P(hero.spine.localToWorld(V3(0.15, 0.4, 0.1))), anvilPt: P(V3(hotPlate.position.x, ANVIL_TOP, hotPlate.position.z)),
        helmPt: P(hero.head.localToWorld(V3(0.1, 0.45, 0.36))), shieldPt: P(shield.localToWorld(V3(0, 0, 0.05))), flagPt: P(banner.localToWorld(V3(-0.4, 1.6, 0))) });
    },
  };
}
