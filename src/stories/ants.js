// «Два муравейника» — plasticine people the size of ants (beanies with antennae, hoodies, colony headbands: blue = meadow,
// yellow = hill) in a macro world. Colony 1 digs a big store under a clean meadow next to food and water; colony 2 builds on a
// hill top and carries every crumb uphill. Colony 1 laughs and rests — then a downpour floods the meadow nest (cutaway: water
// fills the tunnels, the store floats away, tunnels collapse) while the hill nest stays dry. 9:16, 30 fps, times = voice-over.
// Hook 0–2.95 s: teaser of the flood (slow motion), then VHS rewind to the sunny start (stateT).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeDissolve } from '../real.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { AntsHUD } from './ants_hud.js';
import { V3, sm, shadowAll, HX, HH, A1, DOME, groundY, hillH, domeY, TUN, NT, stadFloor, stadSD, tunnelUniforms, makeTerrain, makeCut, makeWaterFront, makeFlood, makeSky,
  makeCrumbMat, makeCrumb, crumbGeo, makePebble, makeSugar, makeCap, makeApple, makeLeaf, makeMatchbox, makeFlower, makeClover, makeBlades, makeTufts, makeDome, makeDrink, makeShades,
  antOutfit, wiggleAntennae } from './ants_models.js';

export const DURATION = 43.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = QS.get('st') ? +QS.get('st') : null;
const HS = 0.6;          // character scale (≈1.15 m)
const ZT = -0.55;        // walking depth inside the tunnels (between the cut at z = 0 and the back wall at z = -1.05)
const ZS = -0.65;        // walking depth of the uphill path
const REW0 = 2.95, REW1 = 3.55;
// hook: the flood in slow motion (state time 27.9 → 29.8), rewind back to the sunny start, then state = real time
const stateT = (t) => (DBT != null ? DBT : t < REW0 ? 27.9 + t * 0.645 : t < REW1 ? lerp(29.8, 3.56, smooth(seg(t, REW0, REW1))) : t);

// ---------- shaders ----------
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- world timeline (state time) ----------
const DIG = [[7.0, 7.5], [7.4, 8.2], [8.15, 8.75], [8.7, 9.6], [9.4, 9.95], [9.9, 10.4], [12.95, 13.9], [13.85, 15.2], [20.0, 21.0], [20.9, 21.8], [15.2, 15.8], [15.7, 16.8], [21.7, 22.2], [22.1, 23.0]];
const wlAt = (st) => (st < 27.5 ? -1 : lerp(-0.05, 0.85, smooth(seg(st, 27.55, 29.6))) - 0.08 * seg(st, 38.5, 43.5));
const twlAt = (st) => (st < 27.95 ? -99 : lerp(-5.3, -0.45, smooth(seg(st, 27.95, 31.4))));
const rainAt = (st) => smooth(seg(st, 26.2, 27.0)) * (1 - smooth(seg(st, 37.9, 38.7)));
const stormAt = (st) => smooth(seg(st, 25.85, 26.8)) * (1 - smooth(seg(st, 38.0, 39.2)));
const n1At = (st) => Math.round(30 * seg(st, 10.3, 12.0) + 44 * seg(st, 20.8, 22.5));
const n2At = (st) => Math.round(36 * seg(st, 14.8, 37.5));

// storage chambers (stadiums with flat floors)
const S1 = TUN[3], S2 = TUN[7];
const fl1 = (x) => stadFloor(S1, x), fl2 = (x) => stadFloor(S2, x);
// walking routes (x, y, z); y = null → ground
const R1 = [[-1.0, 0.0, ZT], [-1.7, -0.45, ZT], [-3.1, -1.55, ZT], [0.2, -2.92, ZT], [-1.5, -3.8, ZT], [-2.6, -3.76, ZT]];
const R1T = [7.1, 7.15, 7.6, 8.35, 8.9, 9.6];
const R2 = [[11.6, null, ZT], [12.1, 2.6, ZT], [14.9, 2.08, ZT], [15.95, 2.12, ZT]];

const C_HAM = [4.4, 0.78, -1.9];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const bump = (t, t0, amp, f = 9, dec = 6) => (t < t0 ? 0 : Math.sin((t - t0) * f) * Math.exp(-(t - t0) * dec) * amp);

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe6f0, 30, 140);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 600); const camPrev = cam.clone(); scene.add(cam);
  const sky = makeSky(); scene.add(sky);
  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xfff8ec, 0x7a8a5a, 1.1); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45; }
  const key = new THREE.DirectionalLight(0xfff0dc, 2.1); scene.add(key.target); key.castShadow = true; key.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8d8ff, 0.55); fill.position.set(-6, 4, 14); scene.add(fill); scene.add(fill.target);
  const under = new THREE.PointLight(0xffc890, 0, 9, 1.2); scene.add(under); // warm light inside the nests (cut views)
  const flashL = new THREE.DirectionalLight(0xdfe8ff, 0); flashL.position.set(5, 20, 10); scene.add(flashL);

  // ---------- world ----------
  const U = tunnelUniforms(); U.time = { value: 0 }; U.wind = { value: 1 };
  const terrain = makeTerrain(); scene.add(terrain);
  const cut = makeCut(U); scene.add(cut.front, cut.back, cut.walls);
  const wf = makeWaterFront(U); scene.add(wf.mesh);
  const flood = makeFlood(); scene.add(flood);
  const dome = makeDome(); scene.add(dome);
  const crumbMat = makeCrumbMat();
  // props
  const sugar = makeSugar(2.0); sugar.position.set(-9.6, 1.0, -3.7); sugar.rotation.y = 0.4; scene.add(sugar);
  const foodCr = [[-7.8, -2.6, 0.55, 3], [-6.6, -2.95, 0.45, 5], [-5.75, -2.3, 0.34, 7], [-8.8, -2.75, 0.3, 9], [-11.4, -2.6, 0.42, 13]].map(([x, z, s, sd]) => { const c = makeCrumb(sd, s, crumbMat); c.position.set(x, s * 0.6, z); c.rotation.set(0.2, sd, 0.1); scene.add(c); return c; });
  const bcap = makeCap(1.7, 0.85); bcap.position.set(-2.4, 0, -3.5); scene.add(bcap);
  const apple = makeApple(4); apple.position.set(-13.5, 0, -10); apple.rotation.y = 0.6; scene.add(apple);
  const matchbox = makeMatchbox(); matchbox.position.set(24.5, 0, -7.6); matchbox.rotation.y = -0.28; scene.add(matchbox);
  for (const [x, z, s, sd] of [[1.6, -2.9, 0.85, 1], [-12.2, -3.4, 0.55, 2], [4.6, -7.5, 1.2, 3], [24.0, -2.3, 1.0, 4], [-3.6, -6.5, 1.6, 5], [11.5, -5.8, 0.9, 6], [21.0, -1.6, 0.6, 7], [-15.5, -3.5, 1.3, 8]]) { const p = makePebble(sd, s); p.position.set(x, groundY(x, z) + s * 0.25, z); p.rotation.y = sd; scene.add(p); }
  for (const [x, z, s] of [[-5.2, -7.5, 1.2], [9.6, -9.5, 1.5], [-17, -6, 1.3], [27, -4, 1.1]]) { const c = makeClover(s); c.position.set(x, groundY(x, z), z); c.rotation.y = x; scene.add(shadowAll(c)); }
  for (const [x, z, h, pc, cc] of [[-4.5, -12, 13, 0xffffff, 0xf2c21f], [6.5, -13, 17, 0xffd21f, 0xe8902a], [21, -15, 15, 0xffffff, 0xf2c21f], [-20, -14, 16, 0xffd21f, 0xe8902a]]) { const f = makeFlower(h, pc, cc); f.position.set(x, groundY(x, z), z); f.rotation.y = x * 0.3; scene.add(shadowAll(f)); }
  // giant grass blades (keep the clearing, the path, the hill top and the cut-side free)
  const spots = []; { const r = rng(31); let tries = 0; while (spots.length < 300 && tries++ < 20000) { const x = -42 + r() * 92, z = -4.2 - Math.pow(r(), 1.4) * 34; const h = 4 + r() * 12;
      if (z > -7 && x > -10.5 && x < 8) continue; if (Math.hypot(x - HX, z) < 7.5 && z > -9) continue; if (x > 18 && x < 31 && z > -12 && z < -4) continue; if (Math.hypot(x + 13.5, z + 10) < 5) continue;
      spots.push([x, z, h, 0.5 + r() * 0.8, r() * 6.28, (r() - 0.5) * 0.25]); }
    for (let i = 0; i < 26; i++) { const x = -40 + r() * 10 + (i % 2) * 60 + (i > 13 ? 0 : 0), z = -1.5 - r() * 3; if (x > -12 && x < 26) continue; spots.push([x, z, 4 + r() * 8, 0.6 + r() * 0.6, r() * 6.28, (r() - 0.5) * 0.2]); }
    spots.push([3.25, -1.95, 3.2, 0.55, 0.2, 0.02], [5.75, -1.95, 3.4, 0.55, -0.3, -0.02]); } // hammock posts
  scene.add(makeBlades(spots, U));
  const tufts = []; { const r = rng(44); let tries = 0; while (tufts.length < 6500 && tries++ < 40000) { const x = -30 + r() * 64, z = -0.12 - Math.pow(r(), 1.6) * 26; const g = groundY(x, z);
      if (Math.hypot(x - A1.x, z - A1.z) < 1.3) continue; if (x > 8 && x < 14.5 && Math.abs(z - ZS) < 0.4) continue; if (Math.hypot(x - DOME.x, z) < DOME.r + 0.3) continue; if (x > 12.6 && x < 14.6 && z > -1.4) continue;
      const clear = x > -9 && x < 3 && z > -4.5; if (clear && r() > 0.25) continue; if (g > 3.6 && r() > 0.3) continue; if (Math.hypot(x + 2.4, z + 3.5) < 1.9) continue;
      tufts.push([x, z, (clear ? 0.12 : 0.18) + r() * (clear ? 0.15 : 0.4)]); } }
  scene.add(makeTufts(tufts));
  // hammock leaf (becomes a raft in the flood) + two more rafts
  const hamLeaf = makeLeaf(2.6, 0x6ab04a, 0.1); { const p = hamLeaf.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 1.3; p.setY(i, p.getY(i) + 0.32 * x * x); } hamLeaf.geometry.computeVertexNormals(); }
  scene.add(hamLeaf); const HAM = V3(4.5, 0.62, -1.95);
  const ropes = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), sm(0xd8c08a)); scene.add(m); return m; });
  const matLeaf = makeLeaf(1.7, 0x7aba4a, 0.05); scene.add(matLeaf);           // w1b sunbathing mat → raft
  const seatCrumb = makeCrumb(17, 0.47, crumbMat); scene.add(seatCrumb);       // w1a sits on it → floats
  const drinks = [makeDrink(), makeDrink()]; drinks.forEach((d) => scene.add(d));
  const umbrellas = [0, 1].map(() => { const g = new THREE.Group(); const lf = makeLeaf(1.5, 0x5aa83a, 0.32); lf.rotation.x = Math.PI; lf.position.y = 0.05; g.add(lf); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), sm(0x4a8a30)); g.add(st); g.userData.stem = st; scene.add(g); return g; });
  // rainbow (finale)
  const rainbow = new THREE.Mesh(new THREE.TorusGeometry(26, 1.6, 8, 64, Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float k; varying vec2 vUv; vec3 hsv(float h){ return clamp(abs(mod(h*6.0+vec3(0,4,2),6.0)-3.0)-1.0, 0.0, 1.0); } void main(){ float v = fract(vUv.y + 0.25); float b = smoothstep(0.0, 0.15, v) * smoothstep(0.55, 0.4, v); gl_FragColor = vec4(hsv(v * 1.4), b * 0.42 * k); }' }));
  rainbow.position.set(20, -6, -48); rainbow.rotation.y = -0.2; scene.add(rainbow);

  // ---------- storage piles ----------
  const pileMats = crumbMat;
  const mkPile = (S, N, seed, xr, zr = [-0.95, -0.5]) => { const r = rng(seed); const items = [];
    for (let L = 0; L < 9 && items.length < N; L++) for (let i = 0; i < 16 && items.length < N; i++) { const x = lerp(xr[0], xr[1], (i + 0.5 + (L % 2) * 0.5) / 16) + (r() - 0.5) * 0.08; const s = 0.15 + r() * 0.09; const y = stadFloor(S, x) + s * 0.55 + L * 0.24;
      const peak = stadFloor(S, x) + 0.25 + 1.25 * Math.sin(Math.PI * clamp((x - xr[0]) / (xr[1] - xr[0]))); if (y > peak || stadSD(S, x, y + s * 0.8) > -0.12) continue;
      const m = makeCrumb(100 + seed + items.length, s, pileMats); m.userData.base = V3(x, y, zr[0] + r() * (zr[1] - zr[0])); m.userData.rot = V3(r() * 3, r() * 6, r() * 3); m.position.copy(m.userData.base); scene.add(m); items.push(m); }
    items.sort((a, b) => a.userData.base.y - b.userData.base.y + (a.userData.base.x - b.userData.base.x) * 0.01); return items; };
  const pile1 = mkPile(S1, 74, 1, [-4.95, -3.3]), pile2 = mkPile(S2, 36, 2, [16.6, 18.15]);
  const pile3 = mkPile(TUN[13], 16, 3, [17.15, 18.4], [-0.9, -0.45]);
  // rubble chunks (tunnel collapse) and mud
  const rubble = []; { const soilM = new THREE.MeshStandardMaterial({ color: 0x7a5034, roughness: 1 }); const r = rng(8); for (let i = 0; i < 26; i++) { const m = makePebble(60 + i, 0.18 + r() * 0.22); m.material = soilM; const k = i % 3; const e = TUN[[1, 2, 3][k]]; let x, y;
      if (e.t === 0) { const u = r(); x = lerp(e.a[0], e.a[2], u); y = lerp(e.a[1], e.a[3], u); } else { x = e.a[0] + (r() - 0.5) * e.a[2] * 1.4; y = e.a[1]; }
      m.userData.p = V3(x, y, -0.3 - r() * 0.6); m.userData.t0 = 30.8 + r() * 0.8; scene.add(m); rubble.push(m); } }
  // water stream pouring into the entrance and down the tunnels
  const streamPts = [V3(-1.35, 0.05, -0.35), V3(-1.8, -0.15, -0.35), ...R1.slice(2).map(([x, y]) => V3(x, y + 0.08, -0.35))];
  const streamGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(streamPts), 120, 0.11, 8); const stream = new THREE.Mesh(streamGeo, new THREE.MeshStandardMaterial({ color: 0x6ab0e0, roughness: 0.1, transparent: true, opacity: 0.8 })); scene.add(stream);

  // ---------- characters ----------
  const people = []; const C = {};
  const mkC = (name, o, colony) => { const c = new Char3D({ smooth: true, coatLen: 0, ...o }); c.userData = {}; scene.add(c.group); c.group.scale.setScalar(HS); people.push(c); C[name] = c;
    const col = colony === 1 ? { hoodie: o.coat, band: '#2a7ae8', cap: '#3a1c14' } : { hoodie: o.coat, band: '#ffc21a', cap: '#1d1818' }; antOutfit(c, col); c.userData.colony = colony;
    const cr = makeCrumb(40 + people.length * 3, 0.55, crumbMat); cr.position.set(0, 2.42, 0.06); c.group.add(cr); cr.visible = false; c.userData.crumb = cr;
    const nd = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), sm(0xa86a30, { roughness: 0.8 })); nd.rotation.z = Math.PI / 2 - 0.12; nd.position.set(0, 2.2, 0.05); nd.castShadow = true; c.group.add(nd); nd.visible = false; c.userData.needle = nd;
    return c; };
  mkC('h1', { coat: '#c04a2a', pants: '#2f3a52', shoes: '#3a2a20', sole: '#1a1410', skin: '#f2c49b', cuff: null }, 1);
  mkC('w1a', { coat: '#b8452a', pants: '#3a4660', shoes: '#2a2420', sole: '#151210', skin: '#e8b48a' }, 1);
  mkC('w1b', { coat: '#c8562e', pants: '#2a3448', shoes: '#4a3020', sole: '#1a1410', skin: '#d8a078' }, 1);
  mkC('h2', { coat: '#3a3234', pants: '#6a5a44', shoes: '#2a2420', sole: '#151210', skin: '#f0c098' }, 2);
  mkC('w2a', { coat: '#352d2f', pants: '#5e5040', shoes: '#3a2a1a', sole: '#1a1410', skin: '#e8b48a' }, 2);
  mkC('w2b', { coat: '#40373a', pants: '#6e604a', shoes: '#2a2420', sole: '#151210', skin: '#d8a078' }, 2);
  mkC('w2c', { coat: '#3a3234', pants: '#645640', shoes: '#2a2420', sole: '#151210', skin: '#f2c49b' }, 2);
  const shades = makeShades(); C.h1.head.add(shades); shades.position.set(0, 0.33, 0.3); shades.rotation.x = -0.05;
  for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // ---------- plasticine look (people, except face) ----------
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
  { const done = new Set([crumbMat]); const faces = new Set(people.map((p) => p.faceMesh));
    for (const p of people) p.group.traverse((o) => { if (!o.isMesh || faces.has(o)) return; for (const m of [].concat(o.material)) { if (done.has(m) || !m.isMeshStandardMaterial || m.transparent || m.metalness > 0.4) continue; done.add(m);
      if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = Math.max(m.roughness, 0.5); m.metalness = 0; m.needsUpdate = true; } }); }

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 70; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 260); bits.frustumCulled = false; scene.add(bits);
  const rainN = 650; const rain = new THREE.InstancedMesh((() => { const g = new THREE.SphereGeometry(0.05, 8, 6); g.scale(1, 7, 1); return g; })(), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }), rainN); rain.frustumCulled = false; scene.add(rain);
  const rings = new THREE.InstancedMesh((() => { const g = new THREE.TorusGeometry(1, 0.06, 6, 24); g.rotateX(Math.PI / 2); return g; })(), new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.6, depthWrite: false }), 90); rings.frustumCulled = false; scene.add(rings);
  const bigDrops = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), new THREE.MeshStandardMaterial({ color: 0xbfe2ff, roughness: 0.02, metalness: 0.15, transparent: true, opacity: 0.75 })); m.scale.set(1, 1.25, 1); scene.add(m); return m; });
  const slideDrops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0x9ad0ff, roughness: 0.05, transparent: true, opacity: 0.8 }), 40); slideDrops.frustumCulled = false; scene.add(slideDrops);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh); const dissolve = makeDissolve(renderer, composer, W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (QS.get('ao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.25, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.5; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || (m && !Array.isArray(m) && (m.transparent || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bokeh = new BokehPass(scene, cam, { focus: 6, aperture: 0.002, maxblur: 0.007 }); if (!QS.get('nodof')) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.22, 0.5, 0.92); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new AntsHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- helpers ----------
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  function pathAt(pts, t0, t1, t) { // uniform speed along a polyline; y null → ground
    const P = pts.map(([x, y, z]) => V3(x, y == null ? groundY(x, z) : y, z)); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
    const u = clamp((t - t0) / (t1 - t0)); const d = u * L[L.length - 1]; let i = 1; while (i < P.length - 1 && L[i] < d) i++; const k = (d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
    const p = V3().lerpVectors(P[i - 1], P[i], clamp(k)); if (pts[Math.min(i, pts.length - 1)][1] == null && pts[i - 1][1] == null) p.y = groundY(p.x, p.z);
    const dir = V3().subVectors(P[i], P[i - 1]).normalize(); return { p, dir, moving: t > t0 && t < t1, speed: L[L.length - 1] / (t1 - t0) }; }
  function timedPath(pts, times, t) { if (t <= times[0]) return pathAt(pts.slice(0, 2), times[0], times[1], t); for (let i = 0; i < times.length - 1; i++) if (t <= times[i + 1]) return pathAt([pts[i], pts[i + 1]], times[i], times[i + 1], t); return pathAt(pts.slice(-2), times[times.length - 2], times[times.length - 1], t); }
  const faceCam = (dx, dz, bias = 0.7) => Math.atan2(dx, Math.abs(dx) * bias + dz);
  const WALK = (t, v = 1.2, ph = 0) => walkPose((t * v / 0.42) * Math.PI + ph, 0.5, v > 2.2 ? 0.6 : 0);
  const CARRY = { armR: [2.85, 0.28, 0], elbowR: 0.55, armL: [2.85, 0.28, 0], elbowL: 0.55 };
  const DIGP = (t, ph = 0) => { const sw = Math.sin((t - ph) * 13); return { spine: [0.45 + sw * 0.12, 0, 0], armR: [1.2 + sw * 0.55, 0.1, 0], elbowR: 0.5, armL: [1.0 - sw * 0.55, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.05], legL: [0.35, 0.05], head: [-0.15, 0, 0] }; };
  const LAUGH = (t, ph = 0) => { const j = Math.sin(t * 17 + ph); return { spine: [-0.16 + 0.05 * j, 0, 0.04 * j], head: [-0.25 + 0.06 * j, 0, 0], armL: [0.55, 0.3, 0], elbowL: 1.9, armR: [1.55, 0.25, 0], elbowR: 0.15 + 0.1 * j, kneeR: 0.08, kneeL: 0.08 }; };
  const PROUD = { armR: [0.3, 0.75, 0.6], elbowR: 1.7, armL: [0.3, 0.75, 0.6], elbowL: 1.7, spine: [-0.06, 0, 0], head: [-0.1, 0, 0] };
  const LIE = { armR: [2.95, 0.45, 0], elbowR: 2.3, armL: [2.95, 0.45, 0], elbowL: 2.3, legR: [0.05, 0.06], legL: [0.25, 0.1], kneeL: 0.45 };
  const SITG = { legR: [1.5, 0.14], legL: [1.5, 0.2], kneeR: 0.18, kneeL: 0.35, hipY: -0.8, armR: [0.35, 0.45, 0], elbowR: 0.4, armL: [0.35, 0.45, 0], elbowL: 0.4 };
  const SITC = { legR: [1.3, 0.12], legL: [1.3, 0.16], kneeR: 1.3, kneeL: 1.3, hipY: -0.36 };
  const CHEER = (t, ph = 0) => { const j = Math.abs(Math.sin(t * 4.6 + ph)); return { armR: [2.9, 0.35, 0], elbowR: 0.4, armL: [2.9, 0.35, 0], elbowL: 0.4, legR: [0.25 * j, 0.1], legL: [0.25 * j, 0.1], kneeR: 0.45 * j, kneeL: 0.45 * j, head: [-0.2, 0, 0], _jump: j * 0.16 }; };
  const PANIC = (t, ph = 0) => { const w = Math.sin(t * 16 + ph); return { armR: [2.6 + w * 0.3, 0.7, 0], elbowR: 0.4, armL: [2.6 - w * 0.3, 0.7, 0], elbowL: 0.4, head: [-0.15, 0.25 * w, 0] }; };
  const UMB = { armR: [2.55, 0.12, 0], elbowR: 1.0, armL: [0.3, 0.2, 0], elbowL: 0.6 };
  const WIPE = { armL: [2.0, -0.35, 0], elbowL: 2.2, head: [0.15, 0, 0] };

  // per-character state (state time ts); returns { vis, x, y, z, ry, pose, face, carry, needle, lie, umb, ant }
  function heroOne(ts, t) { // colony 1 hero
    const S = { vis: true, ry: 0, pose: {}, face: { eyes: 'open', mouth: 'smile' }, carry: false, ant: 1 };
    if (ts < 6.3) { const w = pathAt([[-11.5, null, -1.3], [-4.6, null, -1.1]], 3.55, 5.4, ts); Object.assign(S, { x: w.p.x, y: w.p.y, z: w.p.z, ry: w.moving ? faceCam(w.dir.x, w.dir.z, 0.9) : 0.15 }); S.pose = w.moving ? WALK(ts, w.speed) : {}; S.face = { eyes: 'happy', mouth: 'grin' };
      if (ts > 5.9 && ts < 6.3) { S.pose = { armL: [1.6, 0.5, 0], elbowL: 0.1, head: [0, 0.5, 0], spine: [0, 0.2, 0] }; S.ry = -0.3; S.face = { eyes: 'open', mouth: 'grin' }; } }
    else if (ts < 7.1) { const w = pathAt([[-4.6, null, -1.1], [-1.0, 0, ZT]], 6.75, 7.1, ts); Object.assign(S, { x: w.p.x, y: w.p.y, z: w.p.z, ry: faceCam(w.dir.x, w.dir.z, 0.5) }); S.pose = WALK(ts, 3.0); S.face = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts < 6.75) { S.pose = { armR: [1.6, 0.3, 0], elbowR: 0.1, head: [0, -0.5, 0] }; S.x = -4.6; S.y = groundY(-4.6, -1.1); S.z = -1.1; S.ry = 0.5; } }
    else if (ts < 9.9) { const w = timedPath(R1, R1T, ts); Object.assign(S, { x: w.p.x, y: w.p.y, z: w.p.z, ry: faceCam(w.dir.x, 0, 0.75) }); S.pose = { ...WALK(ts, 1.0), ...DIGP(ts) }; S.face = { eyes: 'open', mouth: 'grin', brow: 'angry' }; S.dig = true; }
    else if (ts < 18.8) { const x = -2.0 + 0.06 * Math.sin(ts * 0.8); S.x = x; S.y = fl1(x); S.z = -0.6; S.ry = -0.35; S.pose = ts < 11.2 ? { armR: [1.5, 0.4, 0], elbowR: 0.1, head: [0, 0.4, 0] } : PROUD; S.face = { eyes: ts < 11.2 ? 'open' : 'happy', mouth: 'grin' }; }
    else if (ts < 20.7) { S.x = 5.9; S.z = -1.15; S.y = groundY(5.9, -1.15); S.ry = 0.45; S.pose = ts > 19.05 ? LAUGH(ts) : { armR: [1.55, 0.25, 0], elbowR: 0.15, head: [0, 0.3, 0] }; S.face = ts > 19.05 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'open', mouth: 'smile', brow: 'angry' }; }
    else if (ts < 23.0) { S.x = -2.0; S.y = fl1(-2.0); S.z = -0.6; S.ry = -0.35; S.pose = PROUD; S.face = { eyes: 'happy', mouth: 'grin' }; if (ts > 22.1 && ts < 22.7) { S.pose = { armR: [2.9, 0.5, 0], elbowR: 0.3, armL: [2.9, 0.5, 0], elbowL: 0.3 }; } }
    else if (ts < 28.66) { // hammock
      S.lie = true; S.pose = LIE; S.face = { eyes: 'closed', mouth: 'smile' }; S.shades = ts < 26.9; S.drink = ts < 26.0;
      if (S.drink) { S.pose = { ...LIE, armR: [1.4, 0.3, 0], elbowR: 1.3 }; }
      if (ts > 26.0) S.face = { eyes: 'open', mouth: 'flat', brow: 'worried' };
      if (ts > 26.86) { S.face = { eyes: 'squeeze', mouth: 'wavy' }; } if (ts > 27.24) { S.lie = false; S.sitHam = true; S.pose = { ...SITG, ...PANIC(ts) }; S.face = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      if (ts > 27.24 && ts < 27.5) S.pose = { ...SITG, armR: [0.6, 0.3, 0], elbowR: 0.5, armL: [0.6, 0.3, 0], elbowL: 0.5, head: [-0.3, 0, 0] }; }
    else { S.raft = 'ham'; S.pose = { ...SITG, ...PANIC(ts) }; S.face = { eyes: 'wide', mouth: 'scream', brow: 'up' }; if (ts > 38) { S.pose = { ...SITG, armR: [0.5, 0.3, 0], elbowR: 1.4, armL: [0.5, 0.3, 0], elbowL: 1.4, head: [-0.3, 0, 0] }; S.face = { eyes: 'open', mouth: 'frown', brow: 'worried' }; } }
    return S; }
  function workerOne(name, ts, t) { // colony 1 workers (w1a: digger, w1b: carrier)
    const A = name === 'w1a', ph = A ? 1.3 : 2.6; const S = { vis: true, ry: 0, pose: {}, face: { eyes: 'open', mouth: 'smile' }, carry: false, ant: 1 };
    if (ts < 6.94) { const w = pathAt([[A ? -12.6 : -13.7, null, A ? -0.85 : -1.55], [A ? -5.6 : -6.6, null, A ? -0.8 : -1.6]], 3.55, A ? 5.6 : 5.8, ts); Object.assign(S, { x: w.p.x, y: w.p.y, z: w.p.z, ry: w.moving ? faceCam(w.dir.x, w.dir.z, 0.9) : 0.2 }); S.pose = w.moving ? WALK(ts, w.speed, ph) : {}; S.face = { eyes: 'happy', mouth: 'grin' };
      if (ts > 6.05) { S.face = { eyes: 'open', mouth: 'o' }; S.pose = { head: [0, -0.4, 0] }; } }
    else if (ts < 12.0 && A) { const w = timedPath(R1, R1T.map((v) => v + 0.4), ts); if (ts > 9.9) { w.p.set(-2.6, fl1(-2.6), ZT); } Object.assign(S, { x: w.p.x, y: w.p.y, z: w.p.z - 0.05, ry: faceCam(w.dir.x, 0, 0.75) }); S.pose = { ...WALK(ts, 1.0, ph), ...DIGP(ts, 0.2) }; S.face = { eyes: 'open', mouth: 'grin' };
      if (ts > 10.0) { const x = lerp(-2.6, -2.5, smooth(seg(ts, 10.0, 10.9))); S.x = x; S.y = fl1(x); S.z = -0.6; S.ry = ts < 10.9 ? -0.9 : -0.6; S.pose = ts < 10.9 ? WALK(ts, 2, ph) : { armR: [2.2, 0.2, 0], elbowR: 0.9, armL: [2.2, 0.2, 0], elbowL: 0.9 }; S.face = { eyes: 'happy', mouth: 'grin' }; } }
    else if (ts < 12.0) { const w = pathAt(R1.slice(1).concat([[-3.0, -3.76, ZT]]), 9.1, 11.35, ts); Object.assign(S, { x: w.p.x, y: w.p.y, z: w.p.z, ry: faceCam(w.dir.x, 0, 0.75) }); S.vis = ts > 9.1; S.carry = ts < 11.4; S.pose = ts < 11.35 ? { ...WALK(ts, 3.0, ph), ...CARRY } : {}; S.face = { eyes: 'open', mouth: 'grin' };
      if (ts > 11.35) { S.pose = { armR: [0.4, 0.3, 0], elbowR: 0.3, armL: [0.4, 0.3, 0], elbowL: 0.3 }; S.face = { eyes: 'happy', mouth: 'grin' }; S.ry = 0.2; } }
    else if (ts < 18.8) { S.vis = false; }
    else if (ts < 20.7) { S.x = A ? 6.75 : 5.15; S.z = A ? -0.75 : -0.6; S.y = groundY(S.x, S.z); S.ry = A ? 0.7 : 0.55; S.pose = ts > 19.15 ? LAUGH(ts, ph) : {}; S.face = ts > 19.15 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'open', mouth: 'smile' }; }
    else if (ts < 23.0) { const x = A ? -2.5 : -2.95; S.x = x; S.y = fl1(x) + 0.05; S.z = -0.68; S.ry = A ? -0.95 : 0.95; S.pose = { ...SITG, armR: [0.3, 0.4, 0], elbowR: 0.4, armL: [0.3, 0.4, 0], elbowL: 0.4 }; S.face = { eyes: 'happy', mouth: 'smile' }; S.y += 0.0; }
    else if (ts < 27.6) { // w1a sits on a crumb with a drink, w1b sunbathes on a leaf mat
      if (A) { S.seat = true; S.pose = { ...SITC, armR: [1.3, 0.3, 0], elbowR: 1.4 }; S.drink = ts < 26.2; S.face = ts < 26.0 ? { eyes: 'happy', mouth: 'smile' } : { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else { S.mat = true; S.lie = true; S.pose = LIE; S.face = ts < 26.2 ? { eyes: 'closed', mouth: 'smile' } : { eyes: 'wide', mouth: 'o', brow: 'up' }; if (ts > 26.9) { S.lie = false; S.pose = { ...SITG, ...PANIC(ts, 1) }; } } }
    else { S.raft = A ? 'seat' : 'mat'; S.pose = A ? { ...SITC, ...PANIC(ts, 2) } : { ...SITG, ...PANIC(ts, 3) }; S.face = { eyes: 'wide', mouth: 'scream', brow: 'up' }; if (ts > 38) { S.pose = A ? { ...SITC, armR: [0.5, 0.3, 0], elbowR: 1.4, armL: [0.5, 0.3, 0], elbowL: 1.4 } : SITG; S.face = { eyes: 'open', mouth: 'frown', brow: 'worried' }; } }
    return S; }
  const onTop = (x, z) => ({ x, z, y: groundY(x, z) });
  function colonyTwo(name, ts, t) {
    const S = { vis: true, ry: 0, pose: {}, face: { eyes: 'open', mouth: 'smile' }, carry: false, ant: 1 }; const ph = { h2: 0, w2a: 1.1, w2b: 2.3, w2c: 3.1 }[name];
    const place = (x, z, ry = 0) => { const p = onTop(x, z); S.x = p.x; S.y = p.y; S.z = p.z; S.ry = ry; };
    const carryUp = (x0, x1, t0, t1, z = ZS) => { const w = pathAt([[x0, null, z], [x1, null, z]], t0, t1, ts); S.x = w.p.x; S.y = w.p.y; S.z = w.p.z; S.ry = w.moving ? faceCam(w.dir.x, 0, 0.55) : 0.3; S.carry = true; S.pose = w.moving ? { ...WALK(ts, w.speed * 1.5, ph), ...CARRY, spine: [0.22, 0, 0] } : CARRY; S.face = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; };
    if (name === 'h2') {
      if (ts < 12.0) { place(13.9, -0.55, 0.3); S.pose = {}; }
      else if (ts < 13.55) { const w = pathAt([[12.4, null, ZS], [14.35, null, -0.95]], 12.0, 13.2, ts); S.x = w.p.x; S.y = w.p.y; S.z = w.p.z; S.ry = w.moving ? faceCam(w.dir.x, w.dir.z, 0.6) : 1.2; S.needle = true; S.pose = w.moving ? { ...WALK(ts, 1.6), ...CARRY } : CARRY; S.face = { eyes: 'open', mouth: 'grin' };
        if (ts > 13.2) { S.needle = ts < 13.4; S.pose = { armR: [1.6, 0.3, 0], elbowR: 0.3, armL: [1.6, 0.3, 0], elbowL: 0.3, spine: [0.3, 0, 0] }; } }
      else if (ts < 14.6) { place(14.25, -0.6, 0.2); S.pose = { armR: [2.9, 0.4, 0], elbowR: 0.3, armL: [0.2, 0.2, 0] }; S.face = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < 18.9) { // the long uphill carry (stops to wipe the sweat)
        const tt = ts < 17.9 ? ts : ts < 18.35 ? 17.9 : ts - 0.45; carryUp(8.3, 13.6, 14.6, 18.45, ZS); const w = pathAt([[8.3, null, ZS], [13.6, null, ZS]], 14.6, 18.45, tt); S.x = w.p.x; S.y = w.p.y;
        if (ts > 17.9 && ts < 18.35) { S.pose = { ...CARRY, armL: [2.85, 0.28, 0], ...{ head: [0.2, 0, 0], spine: [0.3, 0, 0] }, kneeR: 0.2, kneeL: 0.2, hipY: -0.04 }; S.face = { eyes: 'closed', mouth: 'open', brow: 'worried' }; } }
      else if (ts < 25.9) { place(13.95, -0.6, 0.35); S.pose = { armR: [0.6, 0.6, 0], elbowR: 0.9, armL: [0.6, 0.6, 0], elbowL: 0.9 }; S.face = { eyes: 'open', mouth: 'smile', brow: 'worried' }; if (ts > 24.2) { S.pose = WIPE; S.face = { eyes: 'closed', mouth: 'open' }; } }
      else if (ts < 38.1) { place(13.85, -0.5, 0.25); S.umb = 0; S.pose = UMB; S.face = { eyes: 'open', mouth: 'smile' }; if (ts > 33.5) S.face = { eyes: 'happy', mouth: 'grin' }; }
      else { const p = { x: DOME.x, z: -0.35 }; S.x = p.x; S.z = p.z; S.y = domeY(p.x) - 1.35 * Math.pow(0.35 / DOME.r, 2) - 0.02; S.ry = -0.15; S.carry = true; S.pose = { ...CHEER(ts), ...CARRY }; S.face = { eyes: 'happy', mouth: 'grin' }; }
    } else if (name === 'w2a') {
      if (ts < 12.95) { place(11.55, -0.5, -0.9); S.pose = { armR: [0.4, 0.2, 0], elbowR: 0.4 }; }
      else if (ts < 15.3) { const w = pathAt(R2, 12.95, 15.2, ts); S.x = w.p.x; S.y = w.p.y; S.z = w.p.z; S.ry = faceCam(w.dir.x, 0, 0.75); S.pose = { ...WALK(ts, 1.0, ph), ...DIGP(ts, 0.5) }; S.face = { eyes: 'open', mouth: 'grin', brow: 'angry' }; S.dig = true; }
      else if (ts < 18.85) { S.x = 15.95; S.y = fl2(15.95); S.z = -0.62; S.ry = 0.3; S.pose = DIGP(ts); }
      else if (ts < 20.7) carryUp(8.9, 11.2, 18.85, 20.7);
      else if (ts < 24.2) { S.vis = false; }
      else if (ts < 25.9) carryUp(9.7, 12.3, 24.2, 25.9);
      else if (ts < 38.1) { place(18.05, -0.55, -0.3); S.umb = 1; S.pose = { ...UMB, armR: [2.55, -0.05, 0] }; S.face = { eyes: 'open', mouth: 'smile' }; }
      else { place(13.65, -0.62, 0.35); S.pose = CHEER(ts, ph); S.face = { eyes: 'happy', mouth: 'grin' }; }
    } else if (name === 'w2b') {
      if (ts < 12.0) { place(14.6, -1.3, 0); S.vis = false; }
      else if (ts < 14.6) { const w = pathAt([[11.9, null, -1.3], [14.15, null, -1.65]], 12.0, 13.6, ts); S.x = w.p.x; S.y = w.p.y; S.z = w.p.z; S.ry = w.moving ? faceCam(w.dir.x, w.dir.z, 0.6) : 0.8; S.needle = ts < 13.75; S.pose = ts < 13.6 ? { ...WALK(ts, 1.8, ph), ...CARRY } : ts < 13.75 ? CARRY : { armR: [0.4, 0.3, 0], elbowR: 0.3 }; S.face = { eyes: 'open', mouth: 'grin' }; }
      else if (ts < 18.9) carryUp(6.9, 12.4, 14.6, 18.9);
      else if (ts < 24.2) { S.vis = false; }
      else if (ts < 25.9) carryUp(11.0, 13.1, 24.2, 25.9);
      else if (ts < 38.1) { const x = 15.75; S.x = x; S.y = fl2(x) + 0.05; S.z = -0.7; S.ry = 0.95; S.pose = { ...SITG, armR: [0.4, 0.4, 0], elbowR: 0.4, armL: [0.4, 0.4, 0], elbowL: 0.4 }; S.face = { eyes: 'happy', mouth: 'smile' }; if (ts > 33.5) S.pose = { ...S.pose, armR: [1.7, 0.7, 0], elbowR: 0.3 }; }
      else { place(14.45, -0.66, 0.1); S.pose = CHEER(ts, ph); S.face = { eyes: 'happy', mouth: 'grin' }; }
    } else { // w2c
      if (ts < 25.9) { S.vis = false; }
      else if (ts < 38.1) { const x = 15.0; S.x = x; S.y = stadFloor(TUN[11], x) + 0.05; S.z = -0.7; S.ry = 0.95; S.pose = { ...SITG, armR: [1.3, 0.3, 0], elbowR: 1.4 }; S.drink = true; S.face = { eyes: 'happy', mouth: 'smile' }; }
      else { place(17.85, -0.62, -0.35); S.pose = CHEER(ts, ph); S.face = { eyes: 'happy', mouth: 'grin' }; }
    }
    return S; }
  // rafts (hammock leaf, mat leaf, seat crumb) drift after the water lifts them
  const RAFT = { ham: { p0: V3(4.5, 0, -1.95), t0: 28.66, path: (u) => V3(lerp(4.5, -0.1, smooth(clamp(u / 3.6))), 0, lerp(-1.95, -1.75, clamp(u / 3.6))), fin: V3(6.9, 0, -1.6) },
    seat: { p0: V3(2.8, 0, -1.0), t0: 27.95, path: (u) => V3(lerp(2.8, 2.2, clamp(u / 4.4)), 0, lerp(-1.0, -0.4, clamp(u / 4.4))), fin: V3(5.4, 0, -0.45) },
    mat: { p0: V3(6.8, 0, -0.9), t0: 27.9, path: (u) => V3(lerp(6.8, 7.4, clamp(u / 4.4)), 0, lerp(-0.9, -0.75, clamp(u / 4.4))), fin: V3(7.2, 0, -0.7) } };
  function raftPos(k, ts) { const R = RAFT[k]; const wl = wlAt(ts); if (ts < R.t0) return null; const p = ts > 38 ? R.fin.clone() : R.path(ts - R.t0); p.y = wl + 0.01 + Math.sin(ts * 2.4 + p.x) * 0.025; return p; }

  // ---------- camera: shots that keep the action in the centre ----------
  // each shot: t0, focus(t, ts) → [x, y, z] (the point kept in the centre), camera offset from the focus (off0 → off1), fov0 → fov1,
  // tr = blend time from the previous shot (0 = continuous move). Focus on characters = their state path averaged over ±w s (no jitter).
  let SN = {}; // last computed states
  const STF = { h1: (s) => heroOne(s, s), w1a: (s) => workerOne('w1a', s, s), w1b: (s) => workerOne('w1b', s, s), h2: (s) => colonyTwo('h2', s, s), w2a: (s) => colonyTwo('w2a', s, s), w2b: (s) => colonyTwo('w2b', s, s) };
  const posOf = (n, s) => { const S = STF[n](s); if (S.raft) { const p = raftPos(S.raft, s); return p ? [p.x, p.y + 0.15, p.z] : null; }
    if (n === 'h1' && (S.lie || S.sitHam)) return [HAM.x, HAM.y + 0.05, HAM.z]; if (S.x == null || S.vis === false) return null; return [S.x, S.y, S.z]; };
  const fol = (n, dy = 0.55, w = 0.5) => (t, ts) => { let acc = [0, 0, 0], k = 0; for (let i = -3; i <= 3; i++) { const p = posOf(n, ts + (i / 3) * w); if (!p) continue; const g = 1 - Math.abs(i) / 4; acc = acc.map((v, j) => v + p[j] * g); k += g; }
    return k ? [acc[0] / k, acc[1] / k + dy, acc[2] / k] : [0, 0, 0]; };
  const fix = (p) => () => p;
  const mov = (p0, p1, a, b) => (t) => { const k = smoother(seg(t, a, b)); return p0.map((v, j) => lerp(v, p1[j], k)); };
  const SHOTS = [
    // hook: the flood in slow motion, then the wide «who was right?» — flooded meadow vs dry hill
    { t0: 0.0, f: fol('h1', 0.5, 0.15), o0: [0.95, 0.75, 2.5], o1: [0.75, 0.65, 2.15], v0: 38, v1: 40 },
    { t0: 1.05, f: mov([8.5, 1.4, -0.8], [13.6, 3.7, -0.6], 1.05, 2.95), o0: [-2.8, 1.8, 8.2], o1: [-3.0, 1.5, 7.4], v0: 48, v1: 48, tr: 0.9 },
    // rewind → colony 1 walks onto the clean meadow
    { t0: 2.95, f: (t, ts) => fol('h1')(t, t < 3.55 ? 3.56 : ts), o0: [0.6, 0.5, 3.9], o1: [0.7, 0.55, 3.7], v0: 42, v1: 42, tr: 0.6 },
    { t0: 5.55, f: fix([-7.4, 0.55, -2.3]), o0: [1.2, 0.75, 3.6], o1: [1.0, 0.7, 3.3], v0: 44, v1: 44, tr: 0.8 },   // food
    { t0: 6.2, f: fix([-2.6, 0.55, -3.25]), o0: [-0.5, 1.0, 3.5], o1: [-0.4, 0.95, 3.3], v0: 44, v1: 44, tr: 0.75 },  // water
    // cutaway: the hero digs down, the camera rides with him
    { t0: 6.75, f: fol('h1', 0.5, 0.45), o0: [0, 0.45, 6.2], o1: [0, 0.35, 5.6], v0: 46, v1: 46, tr: 0.8 },
    { t0: 9.9, f: mov([-2.0, -2.95, -0.3], [-2.3, -3.0, -0.3], 9.9, 12.0), o0: [0, 0.3, 5.3], o1: [0, 0.25, 4.8], v0: 46, v1: 46, tr: 0.85 },
    // comparison: rise out of the meadow nest (low, flat) and fly to the hill top (high) — one continuous move
    { t0: 12.0, f: mov([-1.4, -0.2, -0.4], [15.0, 4.35, -0.6], 12.0, 13.7), o0: [-1.0, 3.6, 11.0], o1: [-2.6, 1.5, 6.6], v0: 50, v1: 46, tr: 0.8 },
    // colony 2 carries uphill — follow the hero
    { t0: 14.6, f: fol('h2', 0.75), o0: [1.4, 0.4, 3.7], o1: [1.3, 0.45, 3.5], v0: 44, v1: 44, tr: 0.85 },
    // colony 1 laughs (seen from the front: the cut and the hill slope behind them)
    { t0: 18.85, f: fix([7.4, 1.1, -1.2]), o0: [-5.8, 0.45, 3.2], o1: [-5.5, 0.4, 3.0], v0: 52, v1: 50, tr: 0.85 },
    // huge store, resting
    { t0: 20.7, f: fix([-1.95, -3.0, -0.3]), o0: [0, 0.3, 5.0], o1: [0, 0.25, 4.6], v0: 46, v1: 46, tr: 0.8 },
    // hammock (rest) → over his shoulder: the neighbours still carry uphill → back to the hammock as the storm hits; short moves around one place
    { t0: 22.9, f: fix([4.95, 0.85, -1.95]), o0: [0.35, 1.25, 2.9], o1: [0.3, 1.1, 2.6], v0: 40, v1: 39, dis: 0.8 },
    { t0: 24.1, f: mov([10.4, 2.85, -1.3], [11.3, 3.15, -1.2], 24.1, 25.9), c0: [2.0, 1.5, -2.75], c1: [2.45, 1.55, -2.6], v0: 44, v1: 42, tr: 1.1, arc: 0.5 },
    { t0: 25.9, f: mov([4.95, 0.85, -1.9], [4.4, 0.9, -1.9], 25.9, 27.45), o0: [0.5, 1.6, 3.5], o1: [0.3, 1.05, 2.6], v0: 44, v1: 40, tr: 0.9, arc: 1.6 },
    { t0: 27.45, f: fol('h1', 0.45, 0.3), o0: [0.3, 1.05, 2.6], o1: [0.5, 1.2, 3.6], v0: 40, v1: 44, tr: 0 },
    // flooded nest (cutaway)
    { t0: 28.7, f: mov([-2.0, -1.6, 0], [-2.3, -2.35, 0], 28.7, 32.3), o0: [0, 0.6, 8.6], o1: [0, 0.5, 7.8], v0: 47, v1: 47, tr: 0.8 },
    // comparison: pan over the flooded meadow to the dry hill and its rooms
    { t0: 32.3, f: mov([-0.4, 0.3, -0.4], [16.3, 2.35, 0], 32.3, 33.8), o0: [-0.6, 1.6, 7.6], o1: [0, 0.45, 7.2], v0: 48, v1: 47, tr: 0.75 },
    // pull back from the rooms: the whole nest inside the hill, the flood stops at the hill foot
    { t0: 34.15, f: mov([16.3, 2.35, 0], [13.7, 3.1, 0], 34.15, 36.2), o0: [0, 0.45, 7.2], o1: [0, 1.2, 25.0], v0: 47, v1: 54, tr: 0 },
    { t0: 36.2, f: mov([13.7, 3.1, 0], [13.6, 3.15, 0], 36.2, 38.4), o0: [0, 1.2, 25.0], o1: [0, 1.3, 26.0], v0: 54, v1: 54, tr: 0 },
    // finale on the hill top, then pull back to show both places
    { t0: 38.4, f: fol('h2', 0.8), o0: [-1.3, 0.55, 4.6], o1: [-1.6, 0.9, 5.6], v0: 44, v1: 46, dis: 0.8 },
    { t0: 40.6, f: mov([16.0, 4.5, -0.4], [12.5, 2.6, -1.5], 40.6, 43.5), o0: [-1.6, 0.9, 5.6], o1: [-3.0, 3.4, 14.5], v0: 46, v1: 50, tr: 0 },
  ];
  const shotCam = (i, t) => { const S = SHOTS[i], t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t0 : DURATION; const u = smoother(clamp((t - S.t0) / (t1 - S.t0)));
    const f = S.f(t, stateT(t)); if (S.c0) return [S.c0.map((v, j) => lerp(v, S.c1[j], u)), f, lerp(S.v0, S.v1, u)];
    const o = S.o0.map((v, j) => lerp(v, S.o1[j], u)); return [f.map((v, j) => v + o[j]), f, lerp(S.v0, S.v1, u)]; };
  function camAt(t) {
    let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].t0) i++;
    const cur = shotCam(i, t); const tr = SHOTS[i].tr || 0; if (!i || !tr || t - SHOTS[i].t0 >= tr) return cur;
    const prev = shotCam(i - 1, t), u = (t - SHOTS[i].t0) / tr, k = smoother(u), kt = smoother(clamp(u * 1.15)); // target leads a little: the camera turns, then travels
    const dist = Math.hypot(...prev[0].map((v, j) => v - cur[0][j])); const arc = Math.sin(Math.PI * k) * (SHOTS[i].arc ?? Math.min(1.4, dist * 0.1));
    const pos = prev[0].map((v, j) => lerp(v, cur[0][j], k)); pos[1] += arc;
    return [pos, prev[1].map((v, j) => lerp(v, cur[1][j], kt)), lerp(prev[2], cur[2], k)];
  }
  // dissolve between two shots (a change of place across the cut): [k, prev shot cam, this shot cam] or null
  const disAt = (t) => { for (let i = 1; i < SHOTS.length; i++) { const S = SHOTS[i]; if (!S.dis || Math.abs(t - S.t0) >= S.dis / 2) continue;
      return [smoother(clamp((t - S.t0 + S.dis / 2) / S.dis)), shotCam(i - 1, t), shotCam(i, t)]; } return null; };
  // world-anchored wrap: value v (fixed in the world) folded into a window of width w around c → rain does not ride with the camera
  const wrapN = (v, c, w) => { const a = c - w / 2; return a + ((((v - a) % w) + w) % w); };
  const BEATS = [0.15, 7.15, 11.4, 19.98, 22.18, 26.86, 27.24, 28.84, 30.8, 33.54, 39.92];

  // ---------- settle: lift the body out of whatever it sinks into (soil, tunnel floor, leaf, dome, seat crumb), keep it behind the cut ----------
  let leafCache = null, curTs = 0; const sv = new THREE.Vector3();
  const tunAir = (x, y) => tunJS(x, y) < -0.005;
  const leafData = () => leafCache || (leafCache = [hamLeaf, matLeaf].filter((l) => l.visible).map((l) => { l.updateMatrixWorld(true); const P = l.geometry.attributes.position, pts = []; for (let i = 0; i < P.count; i++) pts.push(sv.fromBufferAttribute(P, i).applyMatrix4(l.matrixWorld).clone()); return { pts, bb: new THREE.Box3().setFromPoints(pts) }; }));
  function settle(ch, S) {
    if (!ch.group.visible) return; ch.group.updateMatrixWorld(true);
    const onLeaf = S.lie || S.sitHam || S.mat || S.raft === 'ham' || S.raft === 'mat', onSeat = S.seat || S.raft === 'seat';
    const L = onLeaf ? leafData() : null;
    let seatS = null; if (onSeat) { seatCrumb.updateMatrixWorld(true); seatCrumb.traverse((o) => { if (o.isMesh && !seatS) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); seatS = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); } }); }
    const pen = (p) => { let r = 0; const g = groundY(p.x, p.z); const slab = p.z > -1.05 && p.z < 0.03;
      if (p.y < g && p.z <= 0.03) { if (!slab) r = g - p.y; else if (!tunAir(p.x, p.y)) { let d = 0; while (d < 0.5 && !tunAir(p.x, p.y + d) && p.y + d < g) d += 0.02; r = d; } }
      if (L) for (const lf of L) { if (p.x < lf.bb.min.x || p.x > lf.bb.max.x || p.z < lf.bb.min.z || p.z > lf.bb.max.z) continue; let best = 1e9, ly = 0; for (const q of lf.pts) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < best) { best = d; ly = q.y; } } if (best < 0.03 && p.y < ly + 0.015 && p.y > ly - 0.45) r = Math.max(r, ly + 0.015 - p.y); }
      if (seatS) { const dx = p.x - seatS.center.x, dz = p.z - seatS.center.z, Rr = seatS.radius * 0.72; const h2 = Rr * Rr - dx * dx - dz * dz; if (h2 > 0) { const top = seatS.center.y + Math.sqrt(h2); if (p.y < top && p.y > seatS.center.y - Rr) r = Math.max(r, top - p.y); } }
      const rho = Math.hypot(p.x - DOME.x, p.z); if (dome.visible && p.z < 0 && rho < DOME.r && p.y > HH - 0.1) { const top = HH + DOME.h * U.domeK.value * (1 - (rho / DOME.r) ** 2); if (p.y < top) r = Math.max(r, top - p.y + 0.01); }
      return r; };
    const scan = (root, below, cb) => { root.updateMatrixWorld(true); root.traverse((o) => { if (!o.isMesh || !o.visible || o === ch.userData.needle) return; const P = o.geometry.attributes.position; const step = Math.max(1, Math.floor(P.count / 14));
      for (let i = 0; i < P.count; i += step) { const p = sv.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (p.y < below) cb(p); } }); };
    const legPen = (i, dy = 0) => { let m = 0; scan(ch.legs[i], 1e9, (p) => { p.y += dy; m = Math.max(m, pen(p)); }); return m; };
    const hy = ch.hips.getWorldPosition(new THREE.Vector3()).y + 0.12;
    let body = 0, push = 0; const legSet = new Set(); ch.legs.forEach((l) => l.traverse((o) => legSet.add(o)));
    ch.group.traverse((o) => { if (!o.isMesh || !o.visible || legSet.has(o) || o === ch.userData.needle) return; const P = o.geometry.attributes.position; const step = Math.max(1, Math.floor(P.count / 14));
      for (let i = 0; i < P.count; i += step) { const p = sv.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (p.y < hy) body = Math.max(body, pen(p)); } });
    const standing = !(S.lie || S.sitHam || S.mat || S.raft || S.seat) && (S.pose.hipY || 0) > -0.3;
    const pl = [legPen(0), legPen(1)];
    // standing / walking: the body rests on the higher foot, the other knee bends; seated / lying: lift by the deepest point
    let lift = standing ? Math.max(body, Math.min(pl[0], pl[1])) : Math.max(body, pl[0], pl[1]); lift = Math.min(lift, 0.5);
    if (lift > 0) { ch.group.position.y += lift; ch.group.updateMatrixWorld(true); }
    if (standing) for (let i = 0; i < 2; i++) { let k = 0; while (k < 8 && legPen(i) > 0.012) { ch.legs[i].rotation.x -= 0.09; ch.knees[i].rotation.x += 0.2; ch.group.updateMatrixWorld(true); k++; } }
    scan(ch.group, 1e9, (p) => { if (p.z > -0.04 && p.x > -8 && p.x < 26 && p.y < groundY(p.x, p.z) - 0.02) push = Math.max(push, p.z + 0.04); });
    if (push > 0) ch.group.position.z -= Math.min(push, 0.5);
    if (AUDIT && (lift > 0.15 || push > 0.15)) console.warn(`AUDL ${curTs.toFixed(2)} ${Object.keys(C).find((k) => C[k] === ch)} ${lift.toFixed(2)} ${push.toFixed(2)}`);
  }
  // ---------- apply a state to a character ----------
  function apply(ch, S, ts, t, name) {
    ch.group.visible = S.vis !== false; if (!ch.group.visible) return; let x = S.x, y = S.y, z = S.z, ry = S.ry;
    let pose = { ...S.pose }; const jump = pose._jump || 0; delete pose._jump; const br = Math.sin(ts * 2.2 + (x || 0)) * 0.02; pose.spine = pose.spine ? [pose.spine[0] + br * 0.3, pose.spine[1], pose.spine[2]] : [br * 0.3, 0, 0];
    ch.group.rotation.set(0, 0, 0, 'XYZ');
    const sitY = (surf, hipLocal) => surf + (0.1 - hipLocal) * HS;   // group y so that the hips rest on a surface
    const LIE_ROT = () => ch.group.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, 'YXZ');
    if (S.lie && name === 'h1') { ch.group.position.set(HAM.x - 0.98 * HS, HAM.y + 0.11, HAM.z); LIE_ROT(); }
    else if (S.mat && S.lie) { ch.group.position.set(6.8 - 0.98 * HS, 0.16, -0.9); LIE_ROT(); }
    else if (S.mat) { ch.group.position.set(6.8, sitY(0.06, 0.18), -0.85); ch.group.rotation.set(0, 0.3, 0); pose.hipY = -0.8; }
    else if (S.sitHam) { ch.group.position.set(HAM.x - 0.25, sitY(HAM.y + 0.17, 0.18), HAM.z); ch.group.rotation.set(0, 1.0, 0); pose.hipY = -0.8; }
    else if (S.raft) { const p = raftPos(S.raft, ts); if (!p) { ch.group.visible = false; return; } const seatTop = S.raft === 'seat' ? p.y + 0.05 + 0.36 : S.raft === 'ham' ? p.y + 0.02 : p.y + 0.1; const hl = S.raft === 'seat' ? 0.62 : 0.18;
      { const ry0 = 0.3 + Math.sin(ts * 0.7 + p.x) * 0.25 + (S.raft === 'seat' ? 0 : 0.8); const fw = S.raft === 'seat' ? 0.28 : 0; ch.group.position.set(p.x + Math.sin(ry0) * fw, sitY(seatTop, hl), p.z + Math.cos(ry0) * fw); } ch.group.rotation.set(0, 0.3 + Math.sin(ts * 0.7 + p.x) * 0.25 + (S.raft === 'seat' ? 0 : 0.8), 0); pose.hipY = hl - 0.98; }
    else if (S.seat) { ch.group.position.set(2.8 + Math.sin(0.35) * 0.28, sitY(0.2 + 0.36, 0.62), -1.0 + Math.cos(0.35) * 0.28); ch.group.rotation.set(0, 0.35, 0); }
    else { ch.group.position.set(x, y + jump * HS, z); ch.group.rotation.set(0, ry, 0); }
    ch.pose(pose);
    let f = S.face; if (f.eyes === 'open' && blink(ts, x || 0)) f = { ...f, eyes: 'closed' }; ch.setFace({ brow: null, ...f });
    ch.userData.crumb.visible = !!S.carry; ch.userData.needle.visible = !!S.needle; wiggleAntennae(ch, ts, S.dig ? 2 : (f.eyes === 'wide' ? 2.2 : 1), x || 0);
    settle(ch, S);
  }

  // ---------- audit (?audit=1): body points inside soil / tunnel walls / dome / leaves / props / other people ----------
  const AUDIT = !!QS.get('audit');
  const tunJS = (x, y) => { let d = 1e5; const EA = U.EA.value, EB = U.EB.value; for (let i = 0; i < NT; i++) { const a = EA[i], b = EB[i]; if (b.y <= 0.001) continue; let di;
      if (b.z < 0.5) { const Bx = lerp(a.x, a.z, b.y), By = lerp(a.y, a.w, b.y); const px = x - a.x, py = y - a.y, bx = Bx - a.x, by = By - a.y; const h = clamp((px * bx + py * by) / Math.max(bx * bx + by * by, 1e-5)); di = Math.hypot(px - bx * h, py - by * h) - b.x * b.w * Math.min(1, b.y * 6); }
      else { const rx = a.z * b.y, ry = a.w * b.w; const cx = a.x, cy = a.y - a.w * (1 - b.w); const rr = Math.min(b.x, rx, ry); const qx = Math.abs(x - cx) - (rx - rr), qy = Math.abs(y - cy) - (ry - rr); di = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr; }
      d = Math.min(d, di); } return d; };
  const AUD = {}; const vv = new THREE.Vector3();
  function audit(ts) {
    scene.updateMatrixWorld(true);
    const leaves = [hamLeaf, matLeaf].filter((l) => l.visible).map((l) => { const P = l.geometry.attributes.position, pts = []; for (let i = 0; i < P.count; i++) pts.push(vv.fromBufferAttribute(P, i).applyMatrix4(l.matrixWorld).clone()); const bb = new THREE.Box3().setFromPoints(pts); return { pts, bb }; });
    const props = []; scene.traverse((o) => { if (!o.isMesh || !o.geometry.boundingSphere && !o.geometry.computeBoundingSphere()) return; });
    for (const m of [...foodCr, ...pile1, ...pile2, ...pile3, seatCrumb, sugar, bcap]) { if (!m.visible) continue; m.traverse((o) => { if (!o.isMesh) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const sph = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); props.push(sph); }); }
    const hips = {};
    for (const n in C) { const c = C[n]; if (!c.group.visible) continue; const cnt = {}; const bump = (k, d) => { cnt[k] = cnt[k] || [0, 0, '']; cnt[k][0]++; if (d > cnt[k][1]) { cnt[k][1] = d; cnt[k][2] = `@${vv.x.toFixed(2)},${vv.y.toFixed(2)},${vv.z.toFixed(2)}#${curO.geometry.type.slice(0, 5)}`; } }; let curO = null;
      c.hips.getWorldPosition(vv); hips[n] = vv.clone();
      c.group.traverse((o) => { if (!o.isMesh || !o.visible) return; let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) { vis = false; break; } if (!vis) return; curO = o; const own = o === c.userData.crumb || o === c.userData.needle;
        const P = o.geometry.attributes.position; const step = Math.max(1, Math.floor(P.count / 60));
        for (let i = 0; i < P.count; i += step) { const p = vv.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const g = groundY(p.x, p.z);
          const slab = p.z > -1.05 && p.z < 0.02, inTun = slab && tunJS(p.x, p.y) < 0;
          if (p.z <= 0.02 && p.y < g - 0.03 && !inTun) { const dd = slab ? Math.min(g - p.y, tunJS(p.x, p.y)) : g - p.y; if (dd > 0.03) bump(slab ? 'стена/земля' : 'земля', dd); }
          if (p.z > 0.02 && p.y < g - 0.03 && p.x > -8 && p.x < 26 && !inTun) bump('торчит из среза', p.z);
          const rho = Math.hypot(p.x - DOME.x, p.z); if (dome.visible && p.z < 0 && rho < DOME.r) { const dy = HH + DOME.h * U.domeK.value * (1 - (rho / DOME.r) ** 2) - p.y; if (dy > 0.03 && p.y > HH - 0.05) bump('купол', dy); }
          for (const L of leaves) { if (p.x < L.bb.min.x || p.x > L.bb.max.x || p.z < L.bb.min.z || p.z > L.bb.max.z) continue; let best = 1e9, ly = 0; for (const q of L.pts) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < best) { best = d; ly = q.y; } } if (best < 0.02 && p.y < ly - 0.02 && p.y > ly - 0.4) bump('лист', ly - p.y); }
          if (!own) for (const sph of props) { const d = sph.radius * 0.7 - p.distanceTo(sph.center); if (d > 0.03) bump('предмет', d); }
        } });
      const out = Object.entries(cnt).filter(([, [k, d]]) => k >= 2 && d > 0.04).map(([k, [m, d, w]]) => `${k.replace(/ /g, '_')}:${m}/${d.toFixed(2)}${w}`); if (out.length) console.warn(`AUD ${ts.toFixed(2)} ${n} ${out.join(' ')}`); }
    const ns = Object.keys(hips); for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) { const d = Math.hypot(hips[ns[i]].x - hips[ns[j]].x, hips[ns[i]].z - hips[ns[j]].z); if (d < 0.32 && Math.abs(hips[ns[i]].y - hips[ns[j]].y) < 0.6) console.warn(`AUD ${ts.toFixed(2)} ${ns[i]}+${ns[j]} люди:${d.toFixed(2)}`); }
  }
  return {
    render(t) {
      const ts = stateT(t);
      // ---- world state ----
      U.time.value = ts; wf.u.time.value = ts;
      const EA = U.EA.value, EB = U.EB.value;
      TUN.forEach((e, i) => { const [d0, d1] = DIG[i]; let k = smooth(seg(ts, d0, d1)); let rs = 1;
        if (e.t === 1) { const ent = { 3: [-1.5, -3.0], 5: [-5.2, -1.2], 7: [15.0, 2.85], 9: [18.95, 2.85], 11: [14.45, 1.5], 13: [17.0, 1.25] }[i]; EA[i].set(lerp(ent[0], e.a[0], k), e.a[1], e.a[2], e.a[3]); }
        if (i === 1) rs = 1 - smooth(seg(ts, 30.8, 31.3)); if (i === 2) rs = 1 - smooth(seg(ts, 30.95, 31.45)); if (i === 4) rs = 1 - smooth(seg(ts, 31.1, 31.6)); if (i === 5) rs = lerp(1, 0.35, smooth(seg(ts, 31.2, 31.7))); if (i === 3) rs = lerp(1, 0.42, smooth(seg(ts, 31.0, 31.7)));
        EB[i].set(e.r, k, e.t, Math.max(rs, 0.001)); if (rs < 0.02) EB[i].y = 0; });
      const domeK = smooth(seg(ts, 12.35, 14.0)); U.domeK.value = Math.max(0.0, domeK); dome.visible = domeK > 0.01; dome.scale.set(1, Math.max(0.01, domeK), 1); dome.userData.needles.visible = domeK > 0.6;
      const wl = wlAt(ts), twl = twlAt(ts), mud = 0.35 * seg(ts, 29.4, 30.6), rainK = rainAt(ts), storm = stormAt(ts);
      wf.u.wl.value = wl; wf.u.twl.value = twl; wf.u.mud.value = mud; flood.userData.update(ts, wl, mud * 0.6);
      { const on = ts > 27.9 && ts < 30.9; stream.visible = on; const u = clamp((ts - 27.9) / 1.4); streamGeo.setDrawRange(0, Math.floor(u * streamGeo.index.count / 3) * 3); }
      sky.material.uniforms.storm.value = storm; sky.material.uniforms.time.value = ts; U.wind.value = 1 + storm * 2.5;
      hemi.intensity = lerp(1.1, 0.55, storm); key.intensity = lerp(2.1, 0.45, storm); fill.intensity = lerp(0.55, 0.35, storm); scene.fog.color.set(0xcfe6f0).lerp(new THREE.Color(0x6a7684), storm); scene.fog.near = lerp(30, 14, storm); scene.fog.far = lerp(140, 70, storm);
      hemi.color.set(0xfff8ec).lerp(new THREE.Color(0xa8b8d0), storm); terrain.material.roughness = lerp(0.9, 0.45, rainK);
      const lightning = Math.max(0, 1 - Math.abs(ts - 26.88) / 0.08) + Math.max(0, 1 - Math.abs(ts - 27.02) / 0.05) * 0.6 + Math.max(0, 1 - Math.abs(ts - 30.82) / 0.07) * 0.7 + Math.max(0, 1 - Math.abs(ts - 34.3) / 0.07) * 0.5; flashL.intensity = lightning * 3;
      rainbow.material.uniforms.k.value = smooth(seg(ts, 39.0, 40.5));
      // storage piles: fill, float in the flood, muddy
      const n1 = n1At(ts), n2 = n2At(ts);
      pile1.forEach((m, i) => { const b = m.userData.base; m.visible = i < n1; if (!m.visible) return; let y = b.y, x = b.x; if (twl > b.y - 0.1 && ts < 33) { const fy = Math.min(twl - 0.08, S1.a[1] + S1.a[3] - 0.2); y = Math.max(b.y, fy + Math.sin(ts * 3 + i) * 0.04); x = b.x + Math.sin(ts * 0.9 + i * 1.7) * 0.35 * seg(ts, 28.5, 30); }
        m.position.set(x, y, b.z); m.rotation.set(m.userData.rot.x + (y - b.y) * 0.8, m.userData.rot.y + (y - b.y) * 0.6, m.userData.rot.z); });
      pile2.forEach((m, i) => { m.visible = i < n2; }); pile3.forEach((m) => { m.visible = ts > 23.0; });
      rubble.forEach((m) => { const u = ts - m.userData.t0; m.visible = u > 0 && ts < 33; if (!m.visible) return; const p = m.userData.p; m.position.set(p.x, p.y + 0.55 - Math.min(0.9, 4.9 * u * u), p.z); m.rotation.set(u * 5, u * 3, 0); });
      // hammock leaf / rafts
      { const rp = raftPos('ham', ts); if (!rp) { hamLeaf.position.copy(HAM); hamLeaf.rotation.set(0, 0, 0); ropes.forEach((r, i) => { r.visible = true; const a = V3(i ? 5.68 : 3.32, 1.05, -1.95), b = V3(HAM.x + (i ? 1.25 : -1.25), HAM.y + 0.5, HAM.z); r.position.copy(a).add(b).multiplyScalar(0.5); r.scale.y = a.distanceTo(b); r.quaternion.setFromUnitVectors(V3(0, 1, 0), V3().subVectors(b, a).normalize()); }); }
        else { hamLeaf.position.set(rp.x, rp.y - 0.15, rp.z); hamLeaf.rotation.set(0, 0.3 + Math.sin(ts * 0.7 + rp.x) * 0.25, 0); ropes.forEach((r) => (r.visible = false)); } }
      { const rp = raftPos('mat', ts); if (!rp) { matLeaf.position.set(6.8, 0.06, -0.9); matLeaf.rotation.set(0, 0, 0); matLeaf.visible = ts > 22.9; } else { matLeaf.visible = true; matLeaf.position.copy(rp); matLeaf.rotation.set(0, 0.3 + Math.sin(ts * 0.7 + rp.x) * 0.25, 0); } }
      { const rp = raftPos('seat', ts); seatCrumb.visible = ts > 22.9; if (!rp) { seatCrumb.position.set(2.8, 0.2, -1.0); seatCrumb.rotation.set(0, 1, 0); } else { seatCrumb.position.set(rp.x, rp.y + 0.05, rp.z); seatCrumb.rotation.set(0, 1 + ts * 0.2, 0); } }
      // ---- characters ----
      SN = { h1: heroOne(ts, t), w1a: workerOne('w1a', ts, t), w1b: workerOne('w1b', ts, t), h2: colonyTwo('h2', ts, t), w2a: colonyTwo('w2a', ts, t), w2b: colonyTwo('w2b', ts, t), w2c: colonyTwo('w2c', ts, t) };
      leafCache = null; curTs = ts;
      for (const n in SN) apply(C[n], SN[n], ts, t, n);
      shades.visible = !!SN.h1.shades;
      // drinks in hands
      { const holders = [['h1', SN.h1.drink], ['w1a', SN.w1a.drink]]; if (SN.w2c.drink) holders[1] = ['w2c', true]; holders.forEach(([n, on], i) => { const d = drinks[i]; d.visible = !!on && C[n].group.visible; if (!d.visible) return; C[n].group.updateMatrixWorld(true); d.position.copy(C[n].hands[0].localToWorld(V3(0, -0.1, 0.08))); }); }
      // umbrellas (leaf over the head, stem down to the raised hand)
      umbrellas.forEach((u, i) => { const n = i === 0 ? 'h2' : 'w2a'; const on = SN[n].umb === i && C[n].group.visible; u.visible = on; if (!on) return; const ch = C[n]; ch.group.updateMatrixWorld(true); const top = ch.head.localToWorld(V3(0, 1.25, 0.05)); const hand = ch.hands[0].localToWorld(V3(0, -0.05, 0));
        u.position.copy(top); u.rotation.set(Math.sin(ts * 1.7 + i) * 0.06, i * 1.2, Math.sin(ts * 1.3 + i) * 0.06); const st = u.userData.stem; const a = u.worldToLocal(hand.clone()); st.position.copy(a).multiplyScalar(0.5); st.scale.y = a.length(); st.quaternion.setFromUnitVectors(V3(0, 1, 0), a.clone().normalize()); });
      if (AUDIT) { audit(ts); return; }
      // ---- particles ----
      { let n = 0; const col = new THREE.Color(); const put = (p, s, c) => { if (n >= 260) return; m4.compose(p, qq.identity(), V3(s, s, s)); bits.setMatrixAt(n, m4); bits.setColorAt(n, col.setHex(c)); n++; };
        // dirt thrown back by the diggers
        for (const nm of ['h1', 'w1a', 'w2a']) { const s = SN[nm]; if (!s.dig || !C[nm].group.visible) continue; for (let i = 0; i < 14; i++) { const u = ((ts * 2.2 + i / 14 + hash(i + nm.length)) % 1); const back = -Math.sign(Math.sin(s.ry) || 1); put(V3(s.x + back * u * 0.8 + (hash(i * 3) - 0.5) * 0.2, s.y + 0.35 + u * 0.9 - 2.2 * u * u, ZT + (hash(i * 7) - 0.5) * 0.4), 1.3 * (1 - u * 0.5), 0x6a4426); } }
        // crumb dropped onto the pile, splashes of the big drops
        if (ts > 11.35 && ts < 11.9) { const u = ts - 11.35; for (let i = 0; i < 10; i++) put(V3(-3.3 + Math.cos(i) * u * 1.2, fl1(-3.3) + 0.2 + u * 1.5 - 4.9 * u * u, ZT + Math.sin(i * 2) * 0.2), 1, 0xe8c080); }
        for (const D of DROPS) { const u = ts - D.t; if (u < 0 || u > 0.6) continue; const p = D.pos(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; const v = 1.6 + hash(i + D.t) * 1.4; put(V3(p.x + Math.cos(a) * v * u, p.y + 2.6 * u - 6 * u * u + 0.05, p.z + Math.sin(a) * v * u * 0.6), 1.4 * (1 - u / 0.6), 0xd8eeff); } }
        bits.count = n; bits.instanceMatrix.needsUpdate = true; if (bits.instanceColor) bits.instanceColor.needsUpdate = true; bits.visible = n > 0; }
      // big drops falling (y before impact), rings, rain, drops sliding down the hill
      const [cp1, ct1, fov] = camAt(t); const tgt = V3(...ct1);
      bigDrops.forEach((m) => (m.visible = false)); { let k = 0; for (const D of DROPS) { const u = D.t - ts; if (u < 0 || u > 0.7 || k >= bigDrops.length) continue; const p = D.pos(); const m = bigDrops[k++]; m.visible = true; m.position.set(p.x, p.y + u * 14, p.z); } }
      { let n = 0; if (rainK > 0.02) for (let i = 0; i < 90; i++) { const per = 0.55; const ph = ((ts + hash(i) * per) % per) / per; const x = wrapN(hash(i * 3) * 12, tgt.x, 12), z = Math.min(-0.15, wrapN(-hash(i * 5) * 9, tgt.z - 3.5, 9)); const g = Math.max(groundY(x, z), wl); if (hash(i * 11) > rainK) continue; m4.compose(V3(x, g + 0.02, z), qq.identity(), V3(0.05 + ph * 0.4, 1, 0.05 + ph * 0.4)); rings.setMatrixAt(n++, m4); }
        for (const D of DROPS) { const u = ts - D.t; if (u < 0 || u > 0.8) continue; const p = D.pos(); for (let j = 0; j < 2; j++) { m4.compose(V3(p.x, p.y + 0.03, p.z), qq.identity(), V3(0.2 + (u - j * 0.15) * 2.0, 1, 0.2 + (u - j * 0.15) * 2.0)); if (u - j * 0.15 > 0) rings.setMatrixAt(n++, m4); } }
        rings.count = n; rings.instanceMatrix.needsUpdate = true; rings.visible = n > 0; rings.material.opacity = 0.55; }
      { let n = 0; if (rainK > 0.01) { const H = 16; for (let i = 0; i < rainN; i++) { if (hash(i * 13) > rainK) continue; const x = wrapN(hash(i) * 16, tgt.x, 16), z = Math.min(-0.12, wrapN(-hash(i * 7) * 13, tgt.z - 4.5, 13)); const y = wrapN(hash(i * 3) * H - ts * 13, tgt.y + 2, H); if (y < Math.max(groundY(x, z), wl)) continue; m4.compose(V3(x, y, z), qq.identity(), V3(1, 1, 1)); rain.setMatrixAt(n++, m4); } }
        rain.count = n; rain.instanceMatrix.needsUpdate = true; rain.visible = n > 0; }
      { let n = 0; if (ts > 32.0 && ts < 38.6) for (let i = 0; i < 24; i++) { const side = i % 2 ? 1 : -1; const zz = [-0.25, -0.9, -1.6][i % 3]; const u = ((ts * 0.55 + hash(i * 5)) % 1); const x = HX + side * lerp(1.9, 7.2, u); const y = groundY(x, zz); if (y < wl) continue; m4.compose(V3(x, y + 0.07, zz), qq.identity(), V3(1.2, 0.7, 1.0)); slideDrops.setMatrixAt(n++, m4); }
        slideDrops.count = n; slideDrops.instanceMatrix.needsUpdate = true; slideDrops.visible = n > 0; }
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > 30.8 && ts < 32.2) { const u = (ts - 30.8) / 1.4; for (let i = 0; i < 14; i++) { const e = [[-1.6, -1.2], [-0.6, -2.5], [-3.0, -2.6], [-4.4, -1.1]][i % 4]; put(V3(e[0] + Math.cos(i) * u * 0.8, e[1] + Math.sin(i * 2) * 0.3 + u * 0.4, -0.2), 0.5 + u * 0.8, 0x9a7050, 0.75 * (1 - u)); } }
        for (const D of DROPS) { const u = ts - D.t; if (u < 0 || u > 0.5) continue; const p = D.pos(); for (let i = 0; i < 5; i++) put(V3(p.x + Math.cos(i * 1.3) * u, p.y + 0.2 + u * 0.6, p.z + Math.sin(i * 1.3) * u * 0.5), 0.35 + u * 0.8, 0xeaf6ff, 0.7 * (1 - u / 0.5)); }
        if (ts > 7.15 && ts < 10.4) for (let i = 0; i < 6; i++) { const u = (ts * 1.5 + i / 6) % 1; put(V3(-1.3 + Math.cos(i) * 0.4, 0.15 + u * 0.8, -0.5 + Math.sin(i) * 0.3), 0.3 + u * 0.5, 0xb08a60, 0.5 * (1 - u)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- lights follow the action ----
      { const tg = V3(ct1[0], Math.max(-2, ct1[1] - 0.5), Math.min(-0.5, ct1[2])); key.target.position.copy(tg); key.position.copy(tg).add(V3(5, 11, 9)); fill.target.position.copy(tg); }
      under.intensity = ct1[1] < -0.5 || (ct1[0] > 13 && ct1[1] < 3.3 && cp1[2] > 6) ? 2.2 : 0; under.position.set(ct1[0], ct1[1] + 0.8, 1.5);
      // ---- grade ----
      grade.uniforms.time.value = t; grade.uniforms.vhs.value = t > REW0 - 0.03 && t < REW1 + 0.03 ? 1 : 0;
      grade.uniforms.sat.value = lerp(1.14, 0.95, storm) + 0.06 * (ts > 38.5 ? smooth(seg(ts, 38.5, 39.5)) : 0); grade.uniforms.contrast.value = 1.06;
      const fb = lerp(1, 0.88, storm); grade.uniforms.tint.value.set(fb * lerp(1, 0.95, storm), fb, fb * lerp(1, 1.06, storm));
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = lightning * 0.35 + flp(REW1, 0.08, 0.35) + flp(39.92, 0.1, 0.25);
      // ---- camera ----
      const applyCam = ([cp, ct, fv], [cq0, ctq0, fov0], still) => {
      cam.position.set(...cp); cam.lookAt(...ct); cam.fov = fv;
      if (!DBG) { const d = Math.min(20, Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2])); const amp = 0.003 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fv * (1 - 0.05 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cq0); camPrev.lookAt(...ctq0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const shake = bump(t, 0.15, 0.04, 40, 6) + bump(t, 30.8, 0.05, 40, 5) + bump(t, 26.88, 0.02, 40, 7) + bump(ts > 3.6 ? t : -9, 11.4, 0.01, 50, 9);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      // depth of field: focus on the target (macro look)
      { const fd = cam.position.distanceTo(V3(...ct)); bokeh.uniforms.focus.value = fd; bokeh.uniforms.aperture.value = (DBG ? 0.0015 : 0.0022) * clamp(7 / fd, 0.45, 1.6) * 0.001 * 1000; bokeh.uniforms.maxblur.value = 0.007; }
      // motion blur from camera motion (whips)
      const fp = V3(...ct); const a = fp.clone().project(cam), b = fp.clone().project(camPrev); const velS = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (velS.length() > 0.03) velS.setLength(0.03);
      const jump = Math.hypot(cp[0] - cq0[0], cp[1] - cq0[1], cp[2] - cq0[2]); if (jump > 3 || (t > REW0 && t < REW1)) velS.set(0, 0);
      const vl = velS.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) velS.multiplyScalar(ve / vl);
      blur.enabled = !DBG && !still && ve > 0.0015; blur.uniforms.vel.value.copy(velS).multiplyScalar(-0.9);
      if (QS.get('nobloom')) bloom.enabled = false;
      };
      const DIS = disAt(t);
      if (DIS) { dissolve(DIS[0], () => applyCam(DIS[1], DIS[1], true), () => applyCam(DIS[2], DIS[2], true)); }
      else { applyCam([cp1, ct1, fov], camAt(t - 1 / 30)); composer.render(); }
      // ---- HUD ----
      const P = (v) => hud.proj(v, cam); const vis = (v) => { const p = P(v); return p[2] < 1 ? p : null; };
      const dh = DROPS[0].pos();
      hud.draw(t, cam, { h1: C.h1, h2: C.h2, n1: n1At(ts), dropPt: t < 1 ? P(dh) : null, hookA: P(V3(5.0, 1.4, -1.4)), hookB: P(V3(13.6, 4.7, -0.6)),
        clearPt: P(V3(-3.4, 0.05, -1.6)), foodPt: P(V3(-7.8, 0.65, -2.35)), waterPt: P(V3(-2.4, 0.75, -3.5)), surfPt: P(V3(-1.2, 0, 0)), deepPt: P(V3(-1.2, -3.6, 0)), tunPt: P(V3(-1.2, -1.3, -0.5)), storePt: P(V3(-3.3, -2.9, -0.5)),
        topPt: P(V3(14.4, 4.3, -0.6)), slopeA: P(V3(9.5, groundY(9.5, ZS) + 0.15, ZS)), slopeB: P(V3(13.6, groundY(13.6, ZS) + 0.15, ZS)), laughers: [C.w1b, C.h1, C.w1a], workers: [C.w2a, C.w2b],
        facePt: t > 26.5 && t < 27.6 ? P(C.h1.head.localToWorld(V3(0, 0.3, 0.3))) : null, collPt: P(V3(-1.4, -1.8, 0)), wlPt: P(V3(10.5, 0.85, 0)), st2Pt: P(V3(16.6, 2.75, 0)), roomPt: P(V3(15.3, 1.4, 0)), room2Pt: P(V3(17.75, 1.4, 0)), plainPt: P(V3(-1.3, 0.05, -0.2)), hillTopPt: P(V3(HX - 2.0, HH, -0.2)),
        runL: [P(V3(13.2, groundY(13.2, -0.4) + 0.4, -0.4)), P(V3(10.0, groundY(10.0, -0.4) + 0.4, -0.4))], runR: [P(V3(19.0, groundY(19.0, -0.4) + 0.4, -0.4)), P(V3(22.2, groundY(22.2, -0.4) + 0.4, -0.4))] });
    },
  };
  // (DROPS defined below via hoisting of function scope)
}
// big drops: { t: impact state time, pos(): impact point }
const DROPS = [
  { t: 28.04, pos: () => V3(3.75, Math.max(0.02, lerp(-0.05, 0.85, smooth(seg(28.04, 27.55, 29.6)))), -1.35) },
  { t: 26.5, pos: () => V3(3.6, 0.02, -1.0) },
  { t: 26.68, pos: () => V3(5.4, 0.02, -2.4) },
  { t: 26.86, pos: () => V3(HAM_HEAD.x, HAM_HEAD.y, HAM_HEAD.z) },
  { t: 32.9, pos: () => V3(16.6, domeY(16.6) + 0.05, -0.3) },
  { t: 33.5, pos: () => V3(12.3, groundY(12.3, -0.5) + 0.02, -0.5) },
  { t: 34.2, pos: () => V3(19.4, groundY(19.4, -0.6) + 0.02, -0.6) },
  { t: 36.0, pos: () => V3(11.4, groundY(11.4, -0.4) + 0.02, -0.4) },
];
const HAM_HEAD = V3(4.5 + 0.98 * 0.6 * 0.5 + 0.25, 0.62 + 0.2, -1.95);
