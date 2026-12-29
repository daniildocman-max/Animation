// «Брат Мажор» — plasticine characters, 9:16, 60 fps (render with --fps 60). Times = voice-over times (audio/bro_voice.mp3).
// World along x: the brother's mansion (x = -9.5) with a pool and a golden car | hedge (x = -1.6) | the hero's parking spot (x = 3).
// Loop: the mansion FALLS from the sky in the first frame and is LIFTED back by the «БАНК» claw at the end.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { makeSmoothHair, makeSoftHighlights, STYLE1_BLOOM } from '../style1.js';
import { makeShades } from './lift_models.js';
import * as TX from '../tex.js';
import { BroHUD } from './bro_hud.js';
import * as B from './bro_models.js';
import * as WD from './bro_world.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
const { V3, sm, metal, box, cyl, shadowAll, goldM, MAN, TUB } = B;

export const DURATION = 43.4;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number), DBT = QS.has('st') ? +QS.get('st') : null;

// ---------- layout ----------
const MX = -9.5, MZ = -10, HX = 3, HZ = -2.9, FH = 2.45, HW = 2.3, HD = 1.7;
const BALC = V3(MX + 0.6, MAN.bal, MZ + MAN.d / 2 + 1.35);
// teaser: 4.72–5.42 shows the ending (the jacuzzi on the roof)
const stateT = (t) => (DBT != null ? DBT : t >= 4.7 && t < 5.44 ? 31.95 + (t - 4.7) * 0.8 : t);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.44 }, grain: { value: 0.018 }, sat: { value: 1.14 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain; gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [MX, 0.95, 7.0], [MX, 3.1, -2.0], 58],
  [1.0, [MX, 1.0, 7.3], [MX, 3.0, -2.0], 57],
  [1.75, [MX + 0.6, 2.4, 14.5], [MX, 5.3, -7.0], 52],
  [2.6, [MX + 1.0, 2.6, 13.6], [MX, 5.3, -7.0], 52],
  [2.86, [2.2, 1.5, 3.9], [1.45, 1.4, -1.0], 46, 'whip'],
  [4.6, [2.0, 1.45, 3.3], [1.4, 1.42, -1.0], 46],
  [4.84, [6.6, 10.0, 1.6], [4.0, 8.35, -2.9], 48, 'whip'],
  [5.32, [6.3, 9.8, 1.2], [4.0, 8.35, -2.9], 48],
  [5.58, [-4.6, 2.4, 4.0], [-5.4, 1.05, -1.5], 44, 'whip'],
  [7.65, [-5.3, 1.9, 2.9], [-5.4, 1.05, -1.5], 42],
  [7.92, [3.6, 1.6, 3.6], [3.0, 1.35, -1.6], 44, 'whip'],
  [9.42, [2.9, 1.5, 2.6], [3.0, 1.35, -1.6], 42],
  [9.68, [MX + 2.6, 5.9, -1.3], [BALC.x, 5.35, BALC.z], 44, 'whip'],
  [10.42, [MX + 2.2, 5.8, -1.6], [BALC.x, 5.3, BALC.z], 44],
  [10.7, [6.3, 2.0, 3.4], [1.3, 2.35, -2.6], 56, 'whip'],
  [12.2, [6.0, 1.9, 3.0], [1.8, 2.0, -2.4], 56],
  [12.5, [3.3, 1.8, 4.5], [3.0, 1.2, -1.6], 48, 'whip'],
  [13.6, [3.1, 1.6, 3.4], [3.0, 1.15, -1.6], 46],
  [14.2, [3.0, 1.7, 2.2], [3.0, 1.55, -1.4], 46],
  [15.2, [3.2, 1.8, 2.6], [3.0, 1.5, -1.4], 48],
  [15.5, [6.2, 2.6, 6.6], [2.7, 1.5, -1.6], 50, 'whip'],
  [17.2, [5.2, 3.0, 10.4], [2.9, 3.4, -2.0], 52],
  [17.48, [6.9, 2.0, 6.4], [6.3, 1.65, 0.0], 48, 'whip'],
  [18.5, [6.4, 1.9, 6.0], [4.4, 1.55, -0.2], 48],
  [19.3, [4.2, 1.9, 6.0], [3.3, 1.5, -0.4], 47],
  [19.58, [6.2, 5.7, 3.2], [2.8, 3.1, -2.8], 48, 'whip'],
  [21.35, [4.8, 5.9, 3.4], [3.0, 3.0, -2.8], 48],
  [21.62, [3.6, 1.7, 3.5], [1.5, 1.45, -0.9], 47, 'whip'],
  [22.2, [3.5, 1.7, 3.2], [1.5, 1.45, -0.9], 47],
  [22.44, [2.4, 1.7, 3.5], [4.5, 1.45, -0.9], 47, 'whip'],
  [23.02, [2.5, 1.7, 3.2], [4.5, 1.45, -0.9], 47],
  [23.06, [7.6, 2.0, 4.6], [3.0, 1.35, 2.0], 50, 'cut'],
  [24.05, [6.4, 1.9, 4.2], [3.0, 1.35, -0.5], 48],
  [24.55, [4.0, 1.7, 3.9], [3.0, 1.4, -1.2], 46],
  [25.4, [3.8, 1.7, 4.2], [3.0, 1.5, -0.8], 46],
  [25.75, [2.6, 1.7, 7.4], [3.0, 1.75, -1.5], 48, 'whip'],
  [27.45, [3.0, 1.6, 7.0], [3.0, 1.85, -1.5], 48],
  [27.95, [2.4, 1.6, 11.6], [3.0, 4.3, -2.0], 54],
  [29.33, [3.4, 1.9, 11.4], [3.0, 4.2, -2.0], 54],
  [29.34, [3.0, 4.2, 10.8], [3.0, 3.8, -2.9], 48, 'cut'],
  [30.62, [3.0, 4.0, 9.6], [3.0, 3.8, -2.9], 47],
  [30.94, [7.0, 10.0, 2.8], [3.2, 9.3, -2.7], 52, 'whip'],
  [31.55, [6.8, 10.1, 1.8], [3.95, 8.55, -2.9], 50],
  [32.4, [6.0, 9.7, 0.9], [4.0, 8.4, -2.9], 48],
  [32.72, [MX + 0.4, 1.5, 9.4], [MX, 5.0, -5.0], 56, 'whip'],
  [34.55, [MX, 1.5, 8.2], [MX, 4.6, -5.0], 56],
  [34.82, [MX + 0.9, 1.7, 4.0], [MX, 1.75, -1.2], 46, 'whip'],
  [36.9, [MX + 0.2, 1.7, 3.6], [MX, 1.75, -1.2], 46],
  [37.3, [MX - 0.6, 1.9, 4.3], [MX, 1.65, -1.2], 46],
  [38.9, [MX - 0.2, 1.7, 3.7], [MX, 1.65, -1.2], 45],
  [39.3, [MX + 0.8, 1.4, 11.6], [MX, 6.1, -7.0], 58, 'whip'],
  [40.5, [MX + 0.3, 1.3, 11.2], [MX, 6.6, -7.0], 58],
  [41.25, [MX, 1.2, 10.8], [MX, 7.0, -7.0], 58],
  [41.6, [1.35, 1.05, 8.1], [1.6, 4.35, -2.0], 61, 'whip'],
  [43.4, [1.4, 1.05, 7.7], [1.6, 4.35, -2.0], 61],
];
function camAt(t) {
  let i = 0; while (i < CK.length - 1 && CK[i + 1][0] <= t) i++; const a = CK[i], b = CK[i + 1]; if (!b || b[4] === 'cut') return [a[1], a[2], a[3]];
  const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
  return [a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
}
const isCutNear = (t) => CK.some((k) => k[4] === 'cut' && Math.abs(t - k[0]) < 0.034);

export async function init(renderer, W, H, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe2f0, 45, 200);
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.1, 2000), camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / light ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x3f93e6) }, hor: { value: new THREE.Color(0xd6ebf8) }, night: { value: 0 }, storm: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night, storm; varying vec3 vP; float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65)); vec3 nc = mix(vec3(0.10,0.13,0.30), vec3(0.02,0.03,0.12), h); vec2 g = floor(vP.xy*160.0); nc += step(0.994, n(g)) * smoothstep(0.05,0.2,vP.y) * 0.8; c = mix(c, nc, night); c = mix(c, mix(vec3(0.42,0.46,0.54), vec3(0.2,0.23,0.31), h), storm); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  { // soft sky reflections (gold, glass, plastic) from a tiny gradient scene
    const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec3 p; void main(){ vec3 c = p.y > 0.0 ? mix(vec3(1.0,0.93,0.8), vec3(0.22,0.5,1.0), pow(p.y,0.5)) : mix(vec3(0.5,0.6,0.25), vec3(0.2,0.2,0.1), -p.y); c += vec3(9.0,8.0,6.0) * smoothstep(0.93, 0.98, dot(p, normalize(vec3(-0.45,0.7,0.55)))); c += vec3(1.6) * smoothstep(0.06,0.0,abs(p.y-0.42)) * smoothstep(0.1,0.5,sin(atan(p.x,p.z)*3.0)); gl_FragColor = vec4(c,1.0); }' })));
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.02).texture; scene.environmentIntensity = 0.42; }
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x86704c, 0.85); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.5); sun.target.position.set(-4, 2, -4); scene.add(sun, sun.target); sun.castShadow = true; { const q = Q === 'final' ? 4096 : 2048; sun.shadow.mapSize.set(q, q); }
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -14, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.6); fill.position.set(6, 4, 20); scene.add(fill);
  const roomL = [0, 1, 2].map((i) => { const l = new THREE.PointLight(0xffd9a0, 0, 7, 1.3); l.position.set(HX, i * FH + 1.9, HZ + 0.7); scene.add(l); return l; });

  // ---------- ground ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8), tAsph = TX.concrete(3, '#6a6e76'), tConc = TX.concrete(5, '#c4beb0');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 }), soilP = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 3, roughness: 1 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, vertexColors: true, roughness: 0.9 }), concM = new THREE.MeshStandardMaterial({ map: tConc.map, bumpMap: tConc.bump, bumpScale: 1, roughness: 0.85 });
  const depthCol = (x, y) => new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 7));
  function worldBox(x0, x1, y0, y1, z0, z1, mat, scale = 2, colorFn = null, n = 1) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, n * 4, 1, n * 2); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv; const cols = colorFn ? new Float32Array(p.count * 3) : null;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(nn.getY(i)) > 0.5) uv.setXY(i, x / scale, z / scale); else if (Math.abs(nn.getX(i)) > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale); if (cols) { const c = colorFn(x, y, z); cols.set([c.r, c.g, c.b], i * 3); } }
    if (cols) g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; }
  const ZF = 4.6; const G = new THREE.Group(); scene.add(G);
  G.add(worldBox(-60, 60, -9, -0.03, -60, ZF, soilM, 2.4, depthCol, 10), worldBox(-60, 60, -0.03, 0, -60, ZF, grassM, 3, (x, y, z) => { const k = 0.86 + 0.1 * Math.sin(x * 0.7 + Math.sin(z * 0.5) * 1.4) * Math.sin(z * 0.6 + 1) + (x < -1.6 ? 0.07 * Math.sign(Math.sin(x * 2.1)) : 0); return new THREE.Color(k * 1.02, k * 1.05, k * 0.8); }, 60));
  { const t = WD.strataTex(); t.repeat.set(5, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(80, 8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.position.set(0, -4.02, ZF + 0.006); m.receiveShadow = true; G.add(m); }
  for (const [a, b] of [[-22, -10.85], [-8.15, 14]]) { const k = WD.makeKerb(b - a); k.position.set((a + b) / 2, -0.06, 2.96); G.add(k); }
  // paved way to the mansion + front walk
  G.add(worldBox(MX - 1.3, MX + 1.3, 0, 0.03, -4.2, 3.0, concM, 2.2)); G.add(worldBox(-40, 40, 0, 0.05, 3.0, ZF + 0.02, concM, 2.6, null, 6));
  { const pit = new THREE.Mesh(new THREE.CircleGeometry(1, 48), soilP); pit.rotation.x = -Math.PI / 2; pit.scale.set(5.6, 3.9, 1); pit.position.set(MX, 0.02, MZ); pit.receiveShadow = true; G.add(pit); }
  { const r = rng(21); const stM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 160; i++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04 + r() * 0.1, 0), stM); st.position.set(-22 + r() * 40, -0.2 - Math.pow(r(), 1.4) * 6, ZF); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); } }
  // grass blades, flowers
  { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-0.014, 0, 0, 0.014, 0, 0, 0.005, 0.5, 0, -0.005, 0.5, 0, 0, 1, 0.03], 3)); bg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bg.computeVertexNormals(); const N = 40000; const gr = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), N); const FP = [];
    const r = rng(77), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); let n = 0, nf = 0; const free = (x, z) => !(Math.abs(x - MX) < 5.9 && z < -4.0) && !(Math.abs(x - MX) < 1.4 && z > -4.5) && !(x > -8.1 && x < -2.7 && z > -3.7 && z < 0.7) && !(x > -14.4 && x < -11.4 && z > -3.4 && z < 1.2) && !(x > 0.1 && x < 5.9 && z > -5.3 && z < -0.1) && z < 2.95;
    const greens = [0x6fae3e, 0x82bd4a, 0x5a9434, 0x93c85a]; for (let i = 0; i < N * 2 && n < N; i++) { const x = -20 + r() * 34, z = 2.95 - Math.pow(r(), 1.2) * 13; if (!free(x, z)) continue; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, 0.09 + r() * 0.14, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, c.setHex(greens[i % 4]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; if (i % 70 === 0 && Math.hypot(x - 0.5, z - 1.5) > 1) FP.push([x, z]); }
    gr.count = n; gr.receiveShadow = true; gr.frustumCulled = false; G.add(gr, WD.makeFlowers(FP)); }
  // hedge between the lots, leafy trees; everything further away is a painted 2D backdrop (see bro_world.js)
  G.add(WD.makeHedge(-1.6, -10.4, 1.95));
  for (const [x, z, h, sd, o] of [[-18.0, -7, 7, 1], [-17.5, -14, 8, 2], [-1.6, -13, 7.2, 3, { cols: [0x2a6a2a, 0x4a9434, 0x86bc3e, 0xc4dc54] }], [8.8, -9.6, 6.6, 4, { fruit: 0xe8302a }], [12.6, -6.2, 6, 5], [3.4, -14.5, 7.6, 6], [-19.5, -1.5, 5.5, 7, { fruit: 0xff9a2a }]]) { const t = WD.makeLeafTree(h, sd, o); t.position.set(x, 0, z); G.add(t); }
  G.add(B.makeFence(6.6, -6.2, 13, -6.2));
  const lamp = WD.makeLampPost(); lamp.position.set(6.3, 0, -5.8); G.add(lamp); const lamp2 = WD.makeLampPost(); lamp2.position.set(-12.0, 0, -4.3); G.add(lamp2);
  { const b1 = WD.makeBin(), b2 = WD.makeBin(0x5f8a72); b1.position.set(-0.35, 0, -5.9); b2.position.set(0.5, 0, -6.1); b2.scale.setScalar(0.9); G.add(b1, b2); const u = WD.makeUmbrellaSet(); u.position.set(-4.1, 0, -4.9); G.add(u); }
  const back = WD.makeBackdrop(); scene.add(back);
  const gloom = new THREE.Group(); scene.add(gloom); { const r = rng(4); const m = sm(0x707a8c, { roughness: 1, emissive: 0x2a303c }), LG = [1, 2, 3].map((q) => WD.lumpGeo(q)); for (let k = 0; k < 16; k++) { const b = new THREE.Mesh(LG[k % 3], m); b.scale.setScalar(1.8 + r() * 1.2); b.rotation.y = r() * 6; b.position.set((r() - 0.5) * 11, (r() - 0.5) * 1.3, (r() - 0.5) * 4); b.scale.y *= 0.7; gloom.add(b); } }
  const NR = 420, rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.5, 0.018), new THREE.MeshBasicMaterial({ color: 0xa8c8f0 }), NR); rain.frustumCulled = false; scene.add(rain);

  // ---------- mansion side ----------
  const man = B.makeMansion(); { const cl = B.makeClump(9.6, 5.8, 2.6, soilP, 2); man.add(cl); } man.position.set(MX, 0, MZ); scene.add(man);
  const pool = B.makePool(4.0, 3.2); pool.position.set(-5.4, 0, -1.5); scene.add(pool);
  const car = B.makeSportCar(); car.position.set(-12.9, 0, -1.1); car.rotation.y = 0.35; scene.add(car);
  const car2 = B.makeSportCar(sm(0xff4fa0, { roughness: 0.3 })); scene.add(car2);
  const gToilet = B.makeToilet(); gToilet.traverse((o) => { if (o.isMesh) o.material = goldM; }); gToilet.scale.setScalar(1.25); scene.add(gToilet);
  const matt = new THREE.Group(); { const pk = sm(0xff5fa2, { roughness: 0.3 }); for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 1.7, 8, 16), i % 2 ? sm(0xffffff, { roughness: 0.3 }) : pk); c.rotation.x = Math.PI / 2; c.position.set(-0.46 + i * 0.23, 0, 0.15); matt.add(c); } const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.85, 8, 16), pk); p.rotation.z = Math.PI / 2; p.position.set(0, 0.16, -0.85); matt.add(p); shadowAll(matt); scene.add(matt); }
  const claw = B.makeClaw(); scene.add(claw);

  // ---------- parking spot ----------
  const park = new THREE.Group(); scene.add(park); { const m = new THREE.MeshStandardMaterial({ ...WD.asphaltTex(), bumpScale: 2.5, roughness: 0.88 }), e = new THREE.MeshStandardMaterial({ color: 0x5a5e66, roughness: 0.9 }); const b = box(park, 5.5, 0.12, 5.0, [e, e, m, e, e, e], 0, 0, 0); b.receiveShadow = true; park.add(B.makeClump(5.2, 4.7, 0.9, soilP, 5)); } park.position.set(HX, 0, -2.65);
  const sign = B.makePSign(); scene.add(sign); const sign2 = B.makePSign(); scene.add(sign2);
  const chair = B.makeFolding(); chair.position.set(HX, 0.06, -1.6); scene.add(chair);

  // ---------- junk: [object, throw time, flight, landing pos, landing rot, storage pos] ----------
  const jk = (o, t0, d, p, r, s, h = 3.2) => { scene.add(o); return { o, t0, d, p: V3(...p), r, s: V3(...s), h }; };
  const J = [
    jk(B.makeTable(0), 10.3, 1.1, [1.3, 0.06, -3.6], [0, 0.4, 0], [8.2, 0, -3.6]), jk(B.makeSofa(), 10.72, 0.95, [4.6, 0.06, -3.3], [0, -0.35, 0], [10.4, 0, -4.6]),
    jk(B.makeChair(), 11.0, 0.85, [1.2, 0.95, -3.5], [0.1, 0.8, 0], [7.0, 0, -4.9]), jk(B.makeTV(), 11.15, 0.9, [4.4, 0.62, -3.3], [0, -0.3, 0.12], [9.2, 0, -5.1]),
    jk(B.makeTable(3), 11.3, 0.95, [3.0, 0.06, -4.2], [0, -0.1, 0], [8.2, 0.82, -3.6]), jk(B.makeWasher(), 11.5, 0.9, [1.45, 0.06, -2.0], [0, 0.4, 0], [10.6, 0, -2.9]),
    jk(B.makeWindow(0.95, 1.15, 0), 11.7, 0.85, [3.2, 1.5, -4.0], [-0.25, 0.1, 0.2], [7.0, 0.7, -3.4]), jk(B.makeFridge(), 11.75, 0.9, [4.75, 0.06, -1.75], [0, -0.35, 0], [9.6, 0, -2.6]),
    jk(B.makeSheet(1.05, 2.4, 1), 11.9, 0.85, [2.2, 1.0, -3.7], [0.5, 0.5, 0.15], [9.4, 0.9, -4.5]), jk(B.makeWindow(0.95, 1.15, 4), 12.05, 0.8, [1.5, 1.5, -2.2], [-0.3, 0.4, 0], [7.4, 0.7, -3.2]), jk(B.makeToilet(), 12.2, 0.8, [3.9, 0.06, -0.75], [0, -0.3, 0], [11.4, 0, -3.6]),
  ];
  const shade = B.makeShade(); scene.add(shade);

  // ---------- house made of junk (local frame: floor centre at the origin) ----------
  const house = new THREE.Group(); house.position.set(HX, 0.06, HZ); scene.add(house);
  const FR = [0, 1, 2].map(() => new THREE.Group()); FR.forEach((g) => house.add(g)); const roofG = new THREE.Group(); house.add(roofG);
  const pieces = []; // {o, p, r, t0, d, from, spin}
  const put = (par, o, p, r, t0, from = null, d = 0.42) => { par.add(o); o.position.set(...p); o.rotation.set(...r); pieces.push({ o, p: V3(...p), r, t0, d, from: from ? V3(...from) : null }); return o; };
  const halves = [];
  for (let f = 0; f < 3; f++) { const F = FR[f], one = f === 0; const K = [[0, 3, 1, 5, 2, 4], [5, 2, 4, 0, 6, 1], [4, 6, 0, 2, 3, 5]][f]; const T = (x) => (one ? x : null); const ty = FH / 2;
    for (let i = 0; i < 5; i++) { const pl = box(F, 0.92, 0.1, HD * 2, new THREE.MeshStandardMaterial({ map: B.woodTex(20 + i + f * 5, ['#b98a56', '#a87644', '#c79a66', '#9a6a3c', '#b58450'][i], undefined, 2), roughness: 0.7 }), 0, 0, 0); shadowAll(pl); put(F, pl, [-1.84 + i * 0.92, 0.05, 0], [0, 0, 0], T(15.35 + i * 0.26), [2, 3.4, 3], 0.3); }
    for (const s of [-1, 1]) put(F, B.makeWallTable(HW - 0.02, FH, K[s < 0 ? 0 : 1], 0), [s * HW / 2, ty, -HD], [0, 0, 0], T(s < 0 ? 17.3 : 17.46), [5.5, 1.4, 0]);
    for (const s of [-1, 1]) for (const z of [-1, 1]) put(F, B.makeWallTable(HD - 0.02, FH, K[(z + s + 4) % 6], 0.32), [s * HW, ty, z * HD / 2], [0, s * Math.PI / 2, 0], T(17.62 + (s > 0 ? 0.3 : 0) + (z > 0 ? 0.15 : 0)), [5.5, 1.6, 1]);
    const L = new THREE.Group(), R = new THREE.Group(); L.position.set(-HW, 0, HD); R.position.set(HW, 0, HD); F.add(L, R); halves.push([L, R]);
    put(L, B.makeWallTable(1.8, FH, K[4], 0.32), [0.9, ty, 0], [0, 0, 0], T(18.14), [6.5, 1.8, 3]); put(R, B.makeWallTable(1.8, FH, K[2], 0.32), [-0.9, ty, 0], [0, 0, 0], T(18.5), null, 0.34).userData.carry = one;
    const wk = [[0, 4], [1, 2], [3, 0]][f];
    put(L, B.makeWindow(0.95, 1.15, wk[0]), [0.9, 1.3, 0], [0, 0, 0], T(21.72), [0.1, 0.05, 0.85], 0.34); put(R, B.makeWindow(0.95, wk[1] === 4 ? 0.95 : 1.15, wk[1]), [-0.9, 1.3, 0], [0, 0, 0], T(22.5), [0.1, 0.05, 0.85], 0.34);
    if (one) { put(L, B.makeWallTable(1.0, FH - 2.3, 5, 0), [2.3, 2.3 + (FH - 2.3) / 2, 0], [0, 0, 0], 18.95, [2, 2, 3]); const fr = B.makeFridge(0.98, 2.28); fr.name = 'fridge'; put(L, fr, [2.3, 0.02, 0.1], [0, 0, 0], 23.04, [0, 0, 3.1], 0.88); }
    else { put(L, B.makeWallTable(0.98, FH, K[3], 0), [2.3, ty, 0], [0, 0, 0], null); put(L, B.makeWindow(0.62, 1.5, f === 1 ? 4 : 2), [2.3, 1.3, 0], [0, 0, 0], null); }
  }
  const fridge = house.getObjectByName('fridge') || halves[0][0].getObjectByName('fridge');
  // interiors
  const inn = FR.map((F) => { const g = new THREE.Group(); F.add(g); g.position.y = 0.1; return g; });
  { const sf = B.makeSofa(0x3a7ac0); sf.position.set(-1.0, 0, -0.75); inn[0].add(sf); const tv = B.makeTV(); tv.position.set(1.45, 0.42, -0.7); tv.rotation.y = -0.5; inn[0].add(tv); tv.userData.scr.material.emissiveIntensity = 0.7; box(inn[0], 1.0, 0.42, 0.6, sm(0xb98a52), 1.45, 0.21, -0.7, 0.02); const rug = cyl(inn[0], 0.95, 0.95, 0.02, sm(0xe8893a, { roughness: 0.95 }), -0.2, 0.012, 0.35, 40); rug.scale.z = 0.7; const l = B.makeShade(0xffd070); l.scale.setScalar(0.7); l.position.set(-1.98, 1.35, -1.1); inn[0].add(l); cyl(inn[0], 0.02, 0.02, 1.3, metal(0x888888), -1.98, 0.65, -1.1, 8);
    const ws = B.makeWasher(); ws.position.set(1.75, 0, -1.1); inn[1].add(ws); const wc = B.makeToilet(); wc.position.set(0.7, 0, -1.1); inn[1].add(wc); const tile = new THREE.MeshStandardMaterial({ map: TX.tiles(11, '#bfe6f0', '#8ccbe0').map, roughness: 0.25 }); box(inn[1], 1.5, 2.2, 0.06, tile, -1.4, 1.1, -1.5); cyl(inn[1], 0.62, 0.62, 0.14, sm(0xffffff, { roughness: 0.2 }), -1.4, 0.07, -0.85, 36); cyl(inn[1], 0.025, 0.025, 1.9, metal(0xc8d0d8, 0.2), -1.4, 1.1, -1.42, 10); const hd = cyl(inn[1], 0.2, 0.08, 0.08, metal(0xc8d0d8, 0.2), -1.4, 2.0, -1.0, 24); const a = cyl(inn[1], 0.02, 0.02, 0.5, metal(0xc8d0d8, 0.2), -1.4, 2.06, -1.2, 8); a.rotation.x = Math.PI / 2; hd.userData = {};
    const mir = cyl(inn[1], 0.28, 0.28, 0.04, new THREE.MeshStandardMaterial({ color: 0xcfe8f4, roughness: 0.05, metalness: 0.4 }), 0.7, 1.5, -1.6, 32); mir.rotation.x = Math.PI / 2;
    box(inn[2], 1.5, 0.3, 2.1, sm(0x8a5a30), -1.2, 0.2, -0.45, 0.04); box(inn[2], 1.44, 0.22, 2.0, sm(0xffffff), -1.2, 0.45, -0.45, 0.08); box(inn[2], 1.5, 0.12, 1.3, sm(0xe8503a, { roughness: 0.9 }), -1.2, 0.56, -0.08, 0.05); box(inn[2], 0.9, 0.18, 0.42, sm(0xffe9a0), -1.2, 0.64, -1.15, 0.08); const ch = B.makeChair(0xd8a050); ch.position.set(1.5, 0, -0.5); ch.rotation.y = -0.6; inn[2].add(ch); box(inn[2], 0.9, 0.6, 0.03, new THREE.MeshStandardMaterial({ map: B.textTex('ДОМ\nМЕЧТЫ', { w: 512, h: 340, bg: '#ffd21f', fg: '#1f3a6a', size: 120, border: '#1f3a6a' }) }), 1.1, 1.5, -1.62); }
  WD.furnish(inn);
  for (const g of inn) { const w = new THREE.PointLight(); g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffc860, emissiveIntensity: 1.2 })); b.position.set(-2.0 + i * 0.5, 2.14 - Math.sin(i / 8 * Math.PI * 2) ** 2 * 0.12, -1.5); g.add(b); } }
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 6, 5), sm(0x9adcf4, { emissive: 0x2a6a8a }), 60); drops.frustumCulled = false; inn[1].add(drops);
  // roof
  for (let i = 0; i < 5; i++) { put(roofG, B.makeSheet(1.08, 3.95, i), [-2.0 + i * 1.0, 0.06 + (i % 2) * 0.025, 0.1], [0, 0, 0], 19.0 + i * 0.42, [2.6, 2.2, -0.5], 0.36); put(roofG, B.makeSheet(1.04, 0.75, i + 1), [-2.0 + i * 1.0, -0.06, 2.35], [0.45, 0, 0], 20.0 + i * 0.32, [0.8, 1.0, 1.0], 0.32); }
  const deco = new THREE.Group(); roofG.add(deco); { const p = sm(0x9a6a3a); for (const s of [-1, 1]) for (const z of [-1.55, 0, 1.6]) box(deco, 0.09, 0.95, 0.09, p, s * 2.25, 0.5, z, 0.01); for (const x of [-1.1, 0, 1.1]) box(deco, 0.09, 0.95, 0.09, p, x, 0.5, 1.6, 0.01); for (const y of [0.5, 0.9]) { box(deco, 4.6, 0.07, 0.06, p, 0, y, 1.6, 0.01); for (const s of [-1, 1]) box(deco, 0.06, 0.07, 3.2, p, s * 2.25, y, 0.02, 0.01); }
    const pipe = cyl(deco, 0.13, 0.13, 1.3, metal(0x8a929a, 0.4), -1.7, 0.7, -1.1, 18); pipe.castShadow = true; const cp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 18), metal(0x6a727a, 0.4)); cp.position.set(-1.7, 1.45, -1.1); deco.add(cp); for (const s of [-1, 1]) cyl(deco, 0.03, 0.03, 2.4, p, s * 2.2, 1.3, -1.6, 8); for (let i = 0; i < 13; i++) { const u = i / 12; const b = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), new THREE.MeshStandardMaterial({ color: [0xff6a5a, 0xffd21f, 0x6adf6a, 0x5ab8ff][i % 4], emissive: [0xff6a5a, 0xffd21f, 0x6adf6a, 0x5ab8ff][i % 4], emissiveIntensity: 0.5 })); b.position.set(-2.2 + u * 4.4, 2.45 - Math.sin(u * Math.PI) * 0.45, -1.6); deco.add(b); } shadowAll(deco); }
  const tub = B.makeTub(); roofG.add(tub); const TP = V3(1.05, 0.1, 0.1); const duck = B.makeDuck(); tub.add(duck);
  // blueprint hologram
  const plan = new THREE.Group(); house.add(plan); { const lm = new THREE.LineBasicMaterial({ color: 0x2f8cff, transparent: true }); const fm = new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }); plan.userData.lm = lm; const tube = new THREE.MeshBasicMaterial({ color: 0x2478e8 }); const bar = (a, b) => { const d = b.clone().sub(a), l = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, l, 8), tube); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return m; };
    for (let f = 0; f < 3; f++) { const g = new THREE.Group(); plan.add(g); const c = [[-HW, HD], [HW, HD], [HW, -HD], [-HW, -HD]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; g.add(bar(V3(a[0], 0, a[1]), V3(b[0], 0, b[1])), bar(V3(a[0], FH, a[1]), V3(b[0], FH, b[1])), bar(V3(a[0], 0, a[1]), V3(a[0], FH, a[1]))); } const fc = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, FH), fm); fc.position.set(0, FH / 2, HD); g.add(fc);
      const q = (x, y, w, h) => { for (const [a, b] of [[[x, y], [x + w, y]], [[x + w, y], [x + w, y + h]], [[x + w, y + h], [x, y + h]], [[x, y + h], [x, y]]]) g.add(bar(V3(a[0], a[1], HD), V3(b[0], b[1], HD))); }; q(-1.85, 0.75, 0.95, 1.1); q(0.9, 0.75, 0.95, 1.1); f ? q(-0.35, 0.6, 0.7, 1.4) : q(-0.45, 0, 0.9, 2.0); } }

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#f59a1c', pants: '#3a64a8', shoes: '#f2f2f2', sole: '#c8302a', coatLen: 0, hair: '#6a3a1e', skin: '#f2c199', cuff: '#d8800e' }); scene.add(hero.group);
  { const hood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.075, 12, 28), hero.M.coat); hood.rotation.x = Math.PI / 2 - 0.35; hood.position.set(0, 0.63, -0.05); hero.spine.add(hood); box(hero.spine, 0.26, 0.14, 0.05, sm(0xd8800e), 0, 0.17, 0.155, 0.02); for (const s of [-1, 1]) { const c = cyl(hero.spine, 0.01, 0.01, 0.17, sm(0xffffff), s * 0.05, 0.5, 0.17, 8); c.rotation.x = -0.1; } }
  const bro = new Char3D({ smooth: true, coat: '#7a2fd8', pants: '#f4f0ea', shoes: '#f2b62a', sole: '#8a5a10', coatLen: 0.2, hair: '#f0c850', skin: '#f2bd96', cuff: '#ffffff' }); scene.add(bro.group);
  { bro.hair.visible = false; bro.head.add(makeSmoothHair('#f0c850')); const qf = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), sm(0xf0c850)); qf.scale.set(1.45, 0.5, 0.95); qf.position.set(0.03, 0.585, 0.14); qf.rotation.set(-0.35, 0, 0.14); bro.head.add(qf);
    box(bro.spine, 0.13, 0.42, 0.03, sm(0xffffff), 0, 0.42, 0.148, 0.01); for (const s of [-1, 1]) { const l = box(bro.spine, 0.07, 0.36, 0.03, sm(0xf2b62a), s * 0.095, 0.44, 0.15, 0.01); l.rotation.z = s * 0.14; }
    const chn = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 10, 30), goldM); chn.rotation.x = Math.PI / 2 - 0.45; chn.position.set(0, 0.6, 0.045); bro.spine.add(chn); const md = cyl(bro.spine, 0.065, 0.065, 0.025, goldM, 0, 0.5, 0.19, 24); md.rotation.x = Math.PI / 2; const wt = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.02, 8, 20), goldM); wt.rotation.x = Math.PI / 2; wt.position.y = -0.24; bro.elbows[1].add(wt); }
  WD.dressHero(hero); WD.dressBro(bro, goldM);
  const shades = makeShades(); shades.position.set(0, 0.33, 0.325); shades.scale.setScalar(1.1); bro.head.add(shades);
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of [hero, bro]) p.group.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; const m = o.material; if (o === p.faceMesh || done.has(m) || m.transparent || m.metalness > 0.3 || m === goldM) return; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = p.M.skin === m ? 3 : 5; m.roughness = 0.5; m.needsUpdate = true; }); }
  // hard hat over smooth hair (hero, while building)
  const hatHair = makeSmoothHair('#6a3a1e'); hatHair.scale.set(0.97, 0.92, 0.97); hero.head.add(hatHair); const hat = B.makeHardHat(); hat.position.set(0, 0.42, -0.01); hat.rotation.x = -0.12; hero.head.add(hat);
  const spikesAll = hero.hair;
  const hammer = B.makeHammer(); hero.hands[0].add(hammer); hammer.rotation.set(-Math.PI / 2, 0, 0); hammer.position.set(0, -0.045, 0.0);
  const drinkB = B.makeCocktail(); bro.hands[1].add(drinkB); const drinkH = B.makeCocktail(); hero.hands[1].add(drinkH); for (const d of [drinkB, drinkH]) d.position.set(0, -0.05, 0.1);
  const suit = B.makeSuitcase(); scene.add(suit);
  const upright = (o, ch) => { ch.group.updateMatrixWorld(true); const q = new THREE.Quaternion(); o.parent.getWorldQuaternion(q); o.quaternion.copy(q.invert()); };

  // ---------- particles ----------
  const NB = 170, bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshStandardMaterial({ map: B.billTex(), side: THREE.DoubleSide, roughness: 0.8, emissive: 0x18300f, emissiveIntensity: 0.4 }), NB); bills.frustumCulled = false; bills.castShadow = true; scene.add(bills);
  const ND = 340, debts = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.45), new THREE.MeshStandardMaterial({ map: B.debtTex(), side: THREE.DoubleSide, roughness: 0.8 }), ND); debts.frustumCulled = false; debts.castShadow = debts.receiveShadow = true; scene.add(debts);
  const heap = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, 6.2832, 0, Math.PI / 2), sm(0xeee6d8, { roughness: 0.95 })); scene.add(heap);
  const pT = B.puffTex(), puffs = Array.from({ length: 90 }, () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: pT, transparent: true, depthWrite: false })); p.visible = false; scene.add(p); return p; });
  const NC = 90, clay = new THREE.InstancedMesh(WD.lumpGeo(4), sm(0xffffff, { roughness: 0.9 }), NC); { const c = new THREE.Color(); for (let i = 0; i < NC; i++) clay.setColorAt(i, c.setHex([0xf6eedf, 0xe4d6bc, 0xd2bf9c][i % 3])); } clay.frustumCulled = false; clay.castShadow = clay.receiveShadow = true; scene.add(clay);
  const spl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 8), sm(0x6ad8f0, { roughness: 0.1, emissive: 0x1a7a98 }), 80); spl.frustumCulled = false; scene.add(spl);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.12), new THREE.MeshBasicMaterial({ color: 0xffd27a }), 40); sparks.frustumCulled = false; scene.add(sparks);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H); composer.addPass(new RenderPass(scene, cam));
  if (!QS.has('noao')) { const p = new GTAOPass(scene, cam, W, H); p.updateGtaoMaterial({ radius: 0.32, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 8 }); p.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); p.blendIntensity = 0.75; composer.addPass(p);
    const r0 = p.render.bind(p); p.render = (...a) => { const hid = []; scene.traverse((o) => { if (o.visible && (o.isSprite || (o.material && (o.material.transparent || o.material.isShaderMaterial)))) { o.visible = false; hid.push(o); } }); r0(...a); for (const o of hid) o.visible = true; }; }
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: BlurShader.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (!(c.r == c.r && c.g == c.g && c.b == c.b) || max(max(c.r, c.g), c.b) > 6e4) c = vec4(0.5, 0.5, 0.5, 1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }' }));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), STYLE1_BLOOM, 0.5, 0.9)); const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass()); const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, H); composer.addPass(grade); composer.addPass(makeSoftHighlights());
  const hud = new BroHUD(renderer, W, H);

  // ---------- helpers ----------
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler(), v1 = V3(0, 0, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const place = (ch, x, z, yaw = 0, y = 0.065) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, yaw, 0, 'YXZ'); ch.group.scale.set(1, 1, 1); };
  const blink = (s, o) => ((s + o) % 2.7 < 0.1 ? 'closed' : 'open'); const talk = (s) => (Math.sin(s * 19) > -0.1 ? 'open' : 'grin');
  let pi = 0; const puff = (x, y, z, r, a, col = 0xd8ccb4) => { if (pi >= puffs.length || a <= 0.01) return; const p = puffs[pi++]; p.visible = true; p.position.set(x, y, z); p.scale.set(r, r, 1); p.material.opacity = a; p.material.color.setHex(col); p.material.rotation = pi * 1.7; };
  const ring = (s, t0, cx, cz, rx, rz, n = 26, d = 1.0, size = 1.6) => { if (s < t0 || s > t0 + d) return; const u = (s - t0) / d; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + hash(i) * 0.3; const k = 0.85 + easeOut(u) * 0.45; puff(cx + Math.cos(a) * rx * k, 0.25 + u * (0.5 + hash(i + 5) * 0.8), cz + Math.sin(a) * rz * k, size * (0.6 + u * 0.9), 0.75 * (1 - u) ** 1.3); } };
  const CHEER = (s) => ({ armR: [2.85, -0.5 + Math.sin(s * 12) * 0.14, 0], armL: [2.85, -0.5 + Math.cos(s * 12) * 0.14, 0], elbowR: 0.25, elbowL: 0.25, head: [-0.15, 0, 0] });
  const swing = (s, r = 9) => { const u = (s * r / 6.283) % 1; return u < 0.6 ? smooth(u / 0.6) : 1 - easeIn((u - 0.6) / 0.4); };
  const HAMMER = (s, bend = 0.5) => { const k = swing(s); return { armR: [0.7 + k * 1.7, 0.12, 0], elbowR: 0.4 + k * 0.7, armL: [0.8, 0.15, 0], elbowL: 0.5, spine: [bend, 0, 0], head: [-0.1, 0, 0], legR: [0.25, 0.08], legL: [-0.15, 0.08], kneeR: 0.2, kneeL: 0.3, hipY: -0.05 }; };

  const BROW = { worried: 'angry', angry: 'worried' }; // in the face texture these two are drawn the other way round
  function heroAt(s) { const g = hero.group; g.visible = true; let ham = false, helm = s > 15.2 && s < 28.9, drink = false; let eyes = blink(s, 0), mouth = 'flat', brow = null;
    if (s < 2.7) { place(hero, MX + 0.8, 2.0, -0.15); const up = 1 - smooth(seg(s, 0.5, 0.8)); const hop = s > 0.5 ? Math.max(0, Math.sin(seg(s, 0.5, 0.85) * Math.PI)) * 0.35 : 0; g.position.y += hop; const p1 = { armR: [1.3, 0.8, 0], armL: [1.3, 0.8, 0], elbowR: 1.5, elbowL: 1.5, head: [-0.45, 0, 0], spine: [-0.12, 0, 0] }, p2 = { armR: [0.1, 0.1, 0], armL: [0.1, 0.1, 0], head: [0.1, -0.5, 0], spine: [0.05, 0, 0] }; hero.pose(mixPose(p2, p1, clamp(up + seg(s, 0.5, 0.52) * (1 - seg(s, 0.9, 1.2))))); eyes = 'wide'; mouth = s < 1 ? 'scream' : 'frown'; brow = 'worried'; }
    else if (s < 5.5) { place(hero, 1.35, -1.0, 0.05); const hit = seg(s, 4.18, 4.26), dz = s > 4.18; const drop = seg(s, 2.7, 3.0); g.position.y += (1 - drop) * 0.0 + Math.max(0, Math.sin(seg(s, 3.0, 3.3) * Math.PI)) * 0.3; const sad = smooth(seg(s, 3.4, 3.7)); hero.pose({ armR: [0.15 + (1 - sad) * 0.5, 0.15 + (1 - sad) * 0.7, 0], armL: [0.15 + (1 - sad) * 0.5, 0.15 + (1 - sad) * 0.7, 0], elbowR: 0.3, elbowL: 0.3, spine: [0.1 * sad, 0, -0.18 * hit + wobble(s, 4.2, 3, 5) * 0.1], head: [0.15 * sad, 0.25 * sad * Math.sin(s * 3), -0.2 * hit], hipY: -0.07 * hit * (1 - seg(s, 4.3, 4.6)), kneeR: 0.2 * hit, kneeL: 0.2 * hit, legR: [0.1 * hit, 0.02], legL: [0.1 * hit, 0.02] }); eyes = dz ? 'dizzy' : s < 3.4 ? 'wide' : 'open'; mouth = dz ? 'wavy' : s < 3.3 ? 'o' : 'frown'; brow = 'worried'; }
    else if (s < 9.55) { place(hero, HX, -1.52, 0, 0.09); const n = Math.sin(s * 5); hero.pose({ hipY: -0.42, legR: [1.45, 0.12], legL: [1.45, 0.12], kneeR: 1.4, kneeL: 1.4 - 0.25 * Math.max(0, Math.sin(s * 14)), armR: [0.8, 0.05, 0.4], armL: [0.8, 0.05, -0.4], elbowR: 2.1, elbowL: 2.1, spine: [0.3, 0, 0], head: [0.1 + Math.max(0, n) * 0.1, 0.25 * Math.sin(s * 2.1), 0.12] }); eyes = Math.sin(s * 3.1) > 0.2 ? 'half' : 'open'; mouth = 'flat'; brow = 'flat'; }
    else if (s < 12.55) { place(hero, HX, -1.5, -0.75); const d = seg(s, 11.2, 11.5); hero.pose({ armR: [1.6 * d + 0.3, 0.3 + 0.4 * d, 0], armL: [1.6 * d + 0.3, 0.3 + 0.4 * d, 0], elbowR: 1.0, elbowL: 1.0, head: [-0.35 + 0.2 * d, 0, 0], spine: [0.1 * d + wobble(s, 11.4, 5, 2) * 0.06, 0, 0], legR: [0.35 * d, 0.08], legL: [0.35 * d, 0.08], kneeR: 0.7 * d, kneeL: 0.7 * d, hipY: -0.12 * d }); eyes = 'wide'; mouth = 'scream'; brow = 'worried'; }
    else if (s < 13.75) { place(hero, HX, -1.5, 0); const q = seg(s, 12.55, 12.75); hero.pose({ hipY: -0.32 * q, legR: [0.95 * q, 0.15], legL: [0.95 * q, 0.15], kneeR: 1.7 * q, kneeL: 1.7 * q, footR: 0.7 * q, footL: 0.7 * q, armR: [1.9, 0.45, 0], armL: [1.9, 0.45, 0], elbowR: 1.7, elbowL: 1.7, spine: [0.15, 0, 0], head: [0.05, 0, wobble(s, 13.0, 4, 4) * 0.2] }); eyes = s < 13.1 ? 'squeeze' : 'open'; mouth = s < 13.1 ? 'scream' : 'flat'; brow = s > 13.1 ? 'flat' : null; }
    else if (s < 15.3) { place(hero, HX, -1.4, 0); const k = easeOutBack(seg(s, 13.75, 14.05), 2), f = smooth(seg(s, 13.95, 14.15)); g.position.y += Math.max(0, Math.sin(seg(s, 13.85, 14.15) * Math.PI)) * 0.3; hero.pose(mixPose({ hipY: -0.3, legR: [0.95, 0.1], legL: [0.95, 0.1], kneeR: 1.6, kneeL: 1.6 }, { armR: [2.75 * f, 0.15 - 0.55 * f, 0], elbowR: 0.25, armL: [0.4, 0.5, 0], elbowL: 1.6, head: [-0.05, Math.sin(s * 5) * 0.12, 0.08] }, clamp(k))); eyes = s < 14.0 ? 'wide' : 'happy'; mouth = 'grin'; brow = 'up'; }
    else if (s < 17.38) { place(hero, 1.75, 0.12, 2.35); hero.pose(HAMMER(s, 0.62)); ham = true; mouth = 'smile'; }
    else if (s < 19.45) { const u = seg(s, 17.38, 18.45); const x = lerp(7.2, 4.6, u); if (s < 18.5) { place(hero, x, 0.0, -Math.PI / 2 + smooth(seg(s, 18.35, 18.5)) * -1.2); const w = walkPose(u * 11, 0.5, 0.1); hero.pose({ ...w, armR: [2.95, 0.12, 0], armL: [2.95, 0.12, 0], elbowR: 0.15, elbowL: 0.15, spine: [0.04, 0, Math.sin(u * 11) * 0.06] }); mouth = 'wavy'; brow = 'angry'; }
      else { place(hero, 4.6 - 1.4 * smooth(seg(s, 18.6, 19.1)), 0.15, lerp(-2.7, 0, smooth(seg(s, 18.8, 19.05)))); const k = seg(s, 18.95, 19.15); hero.pose(mixPose({ armR: [1.55, 0.1, 0], armL: [1.55, 0.1, 0], elbowR: 0.1, elbowL: 0.1 }, { armR: [0.5, 0.5, 0.5], elbowR: 1.7, armL: [2.7, -0.45, 0], elbowL: 0.15, head: [0, 0, -0.12] }, k)); eyes = 'happy'; mouth = 'grin'; } }
    else if (s < 21.45) { place(hero, HX - 1.9 + 1.9 * smooth(seg(s, 20.0, 21.2)), HZ + 0.1, 0.9, FH + 0.22); hero.pose(HAMMER(s, 0.72)); ham = true; mouth = 'smile'; }
    else if (s < 23.06) { const b = s >= 22.32; const x = b ? 4.95 : 1.0, t0 = b ? 22.5 : 21.72; const k = Math.sin(seg(s, t0, t0 + 0.42) * Math.PI); place(hero, b ? 5.0 : 0.95, -0.28, b ? -2.45 : 2.45); hero.pose({ armR: [1.4 + k * 0.2, 0.05, 0], armL: [1.4 + k * 0.2, 0.05, 0], elbowR: 0.5 - k * 0.45, elbowL: 0.5 - k * 0.45, spine: [0.08 + k * 0.18, 0, 0], legR: [0.3 * k, 0.05], legL: [-0.35 * k, 0.05], head: [0, b ? -0.5 : 0.5, 0] }); eyes = 'happy'; mouth = 'grin'; }
    else if (s < 24.36) { const u = seg(s, 23.04, 23.92); const z = HZ + HD + 0.1 + 3.1 * (1 - smooth(u)) + 1.02; place(hero, HX, z, Math.PI); const w = walkPose(u * 12, 0.55 * (u < 1 ? 1 : 0), 0.2); hero.pose({ ...w, armR: [1.45, 0.05, 0], armL: [1.45, 0.05, 0], elbowR: 0.25, elbowL: 0.25, spine: [0.28, 0, 0], head: [-0.15, 0, 0] }); }
    else if (s < 25.55) { const u = smooth(seg(s, 24.72, 25.15)); place(hero, HX, lerp(-2.0, -0.25, u), 0, lerp(0.22, 0.13, u)); const du = 1 - smooth(seg(u, 0.6, 1)); const w = walkPose(u * 7, 0.4 * (u < 1 ? 1 : 0)); w.hipY = -0.3 * du; w.spine = [0.42 * du, 0, 0]; w.legR = [0.75 * du + w.legR[0] * 0.5, 0.05]; w.legL = [0.75 * du + w.legL[0] * 0.5, 0.05]; w.kneeR = 1.45 * du; w.kneeL = 1.45 * du; w.footR = w.footL = 0.6 * du; const k = seg(s, 25.05, 25.25); hero.pose(mixPose({ ...w, armR: [1.2, 0.3, 0], armL: [1.2, 0.3, 0], elbowR: 1.2, elbowL: 1.2 }, { armR: [2.7, -0.55 + Math.sin(s * 16) * 0.25, 0], elbowR: 0.4, armL: [0.5, 0.5, 0], elbowL: 1.7 }, k)); eyes = s > 25 ? 'happy' : 'open'; mouth = 'grin'; }
    else if (s < 27.62) { const a = s * 2.4; place(hero, HX + Math.sin(a) * 0.95, 0.85 + Math.cos(a * 2) * 0.1, Math.cos(a) > 0 ? 2.2 : -2.2); hero.pose(HAMMER(s * 1.4, 0.25)); ham = true; mouth = 'grin'; }
    else if (s < 29.34) { place(hero, HX, 1.5, 0, 0.065 + Math.abs(Math.sin(seg(s, 27.7, 28.9) * Math.PI * 3)) * 0.22); hero.pose(CHEER(s)); eyes = 'happy'; mouth = 'grin'; }
    else if (s < 30.8) { g.position.set(HX - 0.8, 0.12 + 0.05, HZ - 0.62); g.rotation.set(0, 0.35, 0); hero.pose({ hipY: -0.33, legR: [1.45, 0.12], legL: [1.55, 0.05], kneeR: 1.35, kneeL: 0.9, armR: [1.0, 0.1, 0], elbowR: 0.8, armL: [0.3, 1.3, 0], elbowL: 0.3, spine: [-0.15, 0, 0], head: [0.05, 0.3, 0] }); eyes = 'happy'; mouth = 'grin'; }
    else if (s < 41.4) { const u = seg(s, 31.05, 31.42); const ry = FH * 3 + 0.12 + 0.06; const T = [HX + TP.x, ry + TP.y, HZ + TP.z]; helm = false; const y1 = T[1] - 0.18; const sit = { hipY: -0.42, legR: [1.45, 0.15], legL: [1.45, 0.15], kneeR: 1.3, kneeL: 1.3 };
      if (u < 1) { g.position.set(lerp(HX - 0.7, T[0], u), lerp(ry + 0.12, y1, u) + 1.7 * 4 * u * (1 - u), lerp(HZ + 0.4, T[2] - 0.35, u)); g.rotation.set(0, 0.7, 0); hero.pose({ ...sit, hipY: 0, kneeR: 1.9, kneeL: 1.9, armR: [2.7, -0.6, 0], armL: [2.7, -0.6, 0], elbowR: 0.2, elbowL: 0.2 }); g.visible = s > 30.75; eyes = 'happy'; mouth = 'scream'; }
      else { g.position.set(T[0] - 0.12, y1 + 0.02 * Math.sin(s * 5) - 0.25 * Math.exp(-(s - 31.42) * 7), T[2] - 0.4); g.rotation.set(0, 0.45, 0); const k = seg(s, 31.7, 31.9); hero.pose(mixPose({ ...sit, armR: [2.4, -0.6, 0], armL: [2.4, -0.6, 0] }, { ...sit, armR: [0.35, 1.25, 0], elbowR: 0.35, armL: [1.5, 0.25, 0], elbowL: 1.25, spine: [-0.18, 0, 0], head: [0.05, Math.sin(s * 3) * 0.12, 0.08] }, k)); drink = s > 31.7; eyes = 'happy'; mouth = s > 32 ? 'smile' : 'grin'; } }
    else { place(hero, HX - 0.6, HZ + 1.25, -0.25, FH * 3 + 0.3); helm = false; drink = true; const u = seg(s, 41.75, 42.05); const thr = u < 0.5 ? smooth(u * 2) : 1; hero.pose({ armR: [lerp(2.9, 1.2, u >= 1 ? 1 : easeIn(u)), 0.2, 0], elbowR: lerp(1.0, 0.1, u), armL: [1.3, 0.3, 0], elbowL: 1.3, spine: [lerp(-0.1, 0.25, thr * u), 0, 0], head: [0.3, 0, 0] }); if (s > 42.4) hero.pose({ armR: [2.7, -0.5 + Math.sin(s * 14) * 0.3, 0], elbowR: 0.4, armL: [1.3, 0.3, 0], elbowL: 1.3, head: [0.3, 0, 0.1] }); eyes = 'happy'; mouth = 'grin'; }
    hat.visible = helm; hatHair.visible = helm; spikesAll.visible = !helm; hammer.visible = ham; drinkH.visible = drink; hero.setFace({ eyes, mouth, brow: BROW[brow] ?? brow }); if (drink) upright(drinkH, hero); }

  function broAt(s) { const g = bro.group; let eyes = blink(s, 1.1), mouth = 'grin', brow = null, drink = false, sh = false; g.visible = true; suit.visible = false;
    if (s < 2.7) { place(bro, MX - 0.8, 2.0, 0.12); if (s < 0.55) { bro.pose({ armR: [0.4, 1.0, 0], armL: [0.4, 1.0, 0], elbowR: 1.0, elbowL: 1.0, head: [-0.5, 0, 0], spine: [-0.12, 0, 0] }); eyes = 'wide'; mouth = 'o'; } else { g.position.y += Math.abs(Math.sin((s - 0.55) * 7)) * 0.4; const k = CHEER(s); bro.pose({ ...k, legR: [0.15, 0.12], legL: [-0.1, 0.12] }); eyes = 'happy'; } sh = false; }
    else if (s < 8) { const y = 0.36 + Math.sin(s * 2.4) * 0.025; matt.position.set(-5.4, y - 0.04, -1.5); matt.rotation.set(0, 0.35 + Math.sin(s) * 0.05, Math.sin(s * 2) * 0.03); g.scale.set(1, 1, 1); g.position.set(-5.4, y - 0.76, -1.75); g.rotation.set(0, 0.35 + Math.sin(s) * 0.05, 0); bro.pose({ hipY: 0, legR: [1.5, 0.12], legL: [1.42, 0.05], kneeR: 0.12, kneeL: 0.1, spine: [-0.42, 0, 0], head: [0.32, -0.05, 0.06 * Math.sin(s * 3)], armL: [1.5, 0.35, 0], elbowL: 1.0, armR: [2.4, 0.75, 0], elbowR: 2.2 }); drink = true; sh = true; mouth = s > 6.6 ? 'grin' : 'smile'; }
    else if (s < 14) { place(bro, BALC.x, BALC.z - 0.25, 0.5, BALC.y + 0.05); const n = [10.3, 10.72, 11.0, 11.3, 11.75, 12.2].filter((x) => x <= s + 0.12).pop() ?? 0; const u = clamp((s + 0.12 - n) / 0.35); const k = n ? Math.sin(u * Math.PI) : 0; const w = seg(s, 9.6, 9.8); bro.pose({ armR: [0.5 + k * 1.7, 0.2, 0], armL: [0.5 + k * 1.7, 0.2, 0], elbowR: 1.6 - k * 1.4, elbowL: 1.6 - k * 1.4, spine: [-0.1 + k * 0.4, 0, 0], head: [0.05, s < 10.2 ? Math.sin(s * 12) * 0.12 : 0.1, 0], legR: [0.05, 0.05], legL: [-0.05, 0.05] }); eyes = s < 10.2 ? 'half' : 'open'; mouth = s < 10.2 ? 'frown' : 'grin'; brow = 'angry'; }
    else if (s < 41.45) { const bz = s < 34.65 ? 2.3 : -1.2; place(bro, MX, bz, 0);
      if (s < 34.65) { bro.pose({ armR: [2.1, 0.55, -0.3], armL: [2.1, 0.55, 0.3], elbowR: 2.1, elbowL: 2.1, head: [-0.1, Math.sin(s * 6) * 0.25, 0], spine: [-0.05, Math.sin(s * 6) * 0.1, 0] }); eyes = 'wide'; mouth = 'scream'; brow = 'worried'; }
      else if (s < 36.98) { const a = Math.sin(s * 11); bro.pose({ armR: [0.95 + a * 0.55, 0.75, 0], armL: [0.95 - a * 0.55, 0.75, 0], elbowR: 0.6 - a * 0.4, elbowL: 0.6 + a * 0.4, spine: [0, a * 0.14, 0], head: [-0.06, -a * 0.1, a * 0.06], legR: [0.08, 0.1], legL: [-0.05, 0.1], hipY: -0.02 }); g.position.y += Math.abs(Math.sin(s * 8)) * 0.07; sh = true; mouth = 'grin'; }
      else if (s < 39.05) { const p = seg(s, 37.0, 37.35); bro.pose({ armR: [lerp(0.5, 2.0, p), 0.55, -0.3], armL: [lerp(0.5, 2.0, p), 0.55, 0.3], elbowR: 2.0, elbowL: 2.0, head: [0.05, Math.sin(s * 9) * 0.16, 0], spine: [0.08, 0, wobble(s % 0.4, 0, 5, 6) * 0.03] }); eyes = 'wide'; mouth = s > 38 ? 'wavy' : 'scream'; brow = 'worried'; }
      else { place(bro, MX, 1.2, Math.PI * (s < 40.3 ? 0.88 : 0.88)); const a = Math.sin(s * 15) * 0.2; bro.pose({ armR: [2.7, -0.45 + a, 0], armL: [2.7, -0.45 - a, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.35, 0, 0], spine: [-0.1, 0, 0], legR: [0.1, 0.1], legL: [-0.1, 0.1] }); g.position.y += s > 40.4 ? Math.abs(Math.sin((s - 40.4) * 9)) * 0.3 : 0; eyes = 'wide'; mouth = 'scream'; brow = 'worried'; } }
    else { suit.visible = true; suit.position.set(0.5, 0, 1.3); suit.rotation.y = 0.15; place(bro, 0.5, 1.36, 0.25, 0.02); const j = s > 42.42 ? Math.max(0, Math.sin(seg(s, 42.42, 42.7) * Math.PI)) * 0.16 : 0; g.position.y += j; const h = smooth(seg(s, 42.5, 42.75)); bro.pose({ hipY: -0.33, legR: [1.4, 0.14], legL: [1.4, 0.14], kneeR: 1.35, kneeL: 1.35, armR: [0.8, 0.05, 0.4], armL: [0.8, 0.05, -0.4], elbowR: 2.1, elbowL: 2.1, spine: [0.3, 0.25 * h, 0], head: [0.15 - 0.2 * h, 0.75 * h, 0] }); eyes = s < 42.4 ? 'half' : s < 42.75 ? 'wide' : 'open'; mouth = s < 42.4 ? 'frown' : s < 42.75 ? 'o' : 'frown'; brow = 'worried'; }
    shades.visible = sh; drinkB.visible = drink; matt.visible = s < 9 || s > 100; bro.setFace({ eyes, mouth, brow: BROW[brow] ?? brow }); if (drink) upright(drinkB, bro); }

  function billRain(s) { // [t0, t1, cx, y0, cz, spread, explode]
    const M = [[0.95, 2.75, MX, 6.5, -0.4, 5.5, 0], [5.5, 7.95, -5.4, 4.2, -3.6, 4.6, 0], [34.66, 37.3, MX, 1.7, -1.1, 0, 1]].find((m) => s >= m[0] && s < m[1]); bills.visible = !!M; if (!M) return; const [t0, , cx, y0, cz, sp, ex] = M;
    for (let i = 0; i < NB; i++) { const h1 = hash(i * 1.7), h2 = hash(i * 2.9 + 1), h3 = hash(i * 4.3 + 2); let x, y, z; if (!ex) { const T = 1.7 + h3; const q = (s - t0) / T + h1 * 0.9 - 0.75; if (q < 0) { bills.setMatrixAt(i, ZERO); continue; } y = y0 * (1 - (q % 1)) + 0.05; x = cx + (h2 - 0.5) * sp + Math.sin(s * 3 + i) * 0.22; z = cz + (h3 - 0.5) * 3.2; }
      else { const b = t0 + 0.1 + h1 * 2.1, a = s - b; if (a < 0) { bills.setMatrixAt(i, ZERO); continue; } const sd = i % 2 ? 1 : -1; x = cx + sd * 0.35 + sd * (0.4 + h2 * 1.5) * easeOut(a / 1.2) * 1.3; z = cz + 0.3 + (h3 - 0.3) * 1.3 * easeOut(a / 1.2); y = Math.max(0.06 + h2 * 0.05, y0 + 2.6 * (0.5 + h3 * 0.7) * a - 2.4 * a * a); x += Math.sin(a * 6 + i) * 0.08; }
      const gnd = y < 0.12; eu.set(gnd ? -Math.PI / 2 : s * 3 + i, gnd ? 0 : s * 2.3 + i * 2, i); m4.compose(v1.set(x, y, z), qq.setFromEuler(eu), V3(1, 1, 1)); bills.setMatrixAt(i, m4); } bills.instanceMatrix.needsUpdate = true; }
  function debtRain(s) { const on = s > 36.8 && s < 39.3; debts.visible = heap.visible = on; if (!on) return; const hk = smooth(seg(s, 37.3, 38.8)); heap.position.set(MX, 0, -1.3); heap.scale.set(0.6 + 0.85 * hk, 0.02 + 1.0 * hk, 0.55 + 0.55 * hk);
    for (let i = 0; i < ND; i++) { const h1 = hash(i * 1.9), a = i * 2.4, rr = Math.sqrt(hash(i * 3.3 + 1)); const tl = 36.95 + h1 * 1.75; const u = seg(s, tl, tl + 0.42); if (u <= 0) { debts.setMatrixAt(i, ZERO); continue; } const X = Math.cos(a) * rr, Z = Math.sin(a) * rr; const gy = Math.sqrt(Math.max(0, 1 - rr * rr)) * heap.scale.y + 0.03; const x = MX + X * heap.scale.x * 1.07, z = -1.3 + Z * heap.scale.z * 1.09; const y = lerp(4.4, gy, u * u * 0.4 + u * 0.6); const w = 1 - u; eu.set(-Math.PI / 2 + Z * 0.95 + w * 5, X * 0.95 * 1 + w * 3, a); m4.compose(v1.set(x + (w > 0 ? Math.sign(X || 1) * (0.35 + 0.5 * w) * Math.min(1, w * 3) : 0), y, z + w * 0.4), qq.setFromEuler(eu), V3(1, 1, 1)); debts.setMatrixAt(i, m4); } debts.instanceMatrix.needsUpdate = true; }

  function render(t) {
    const s = stateT(t); pi = 0; puffs.forEach((p) => (p.visible = false));
    // ---------- sky, light, day/night time-lapse ----------
    const lp = seg(s, 8.05, 9.4), night = s > 8.05 && s < 9.4 ? smooth((0.5 - 0.5 * Math.cos(lp * Math.PI * 4)) * 1.25 - 0.12) : 0; const gl = smooth(seg(s, 32.45, 32.9)) * (1 - smooth(seg(s, 41.2, 41.5)));
    skyMat.uniforms.night.value = night; skyMat.uniforms.storm.value = gl * 0.72; sun.intensity = 2.5 * (1 - night * 0.74) * (1 - gl * 0.5); scene.environmentIntensity = 0.42 * (1 - night * 0.7) * (1 - gl * 0.35); back.userData.update(s, night, gl * 0.85, lp * 0.5); lamp.userData.glow.emissiveIntensity = lamp2.userData.glow.emissiveIntensity = 0.25 + night * 2.5; hemi.intensity = 0.85 * (1 - night * 0.42) * (1 - gl * 0.12); fill.intensity = 0.6 * (1 - night * 0.3); const sa = lp > 0 && lp < 1 ? ((lp * 2 + 0.25) % 1 - 0.25) * 2.4 : 0; sun.position.set(-12 + Math.sin(sa) * 24, 22 - Math.abs(Math.sin(sa)) * 9, 16); sun.color.setHex(night > 0.5 ? 0x9ab8ff : 0xfff0d6);
    scene.fog.color.setHex(0xcfe2f0).lerp(new THREE.Color(0x10142a), night).lerp(new THREE.Color(0x7a8290), gl * 0.8);
    grade.uniforms.tint.value.set(1 - night * 0.06, 1, 1 + night * 0.08); grade.uniforms.sat.value = 1.16 - gl * 0.12;
    gloom.visible = gl > 0.02; gloom.position.set(MX + Math.sin(s) * 0.3, 16.4 + (1 - gl) * 8, MZ - 3.5); rain.visible = gl > 0.3 && s < 41.4; if (rain.visible) { for (let i = 0; i < NR; i++) { const q = (hash(i * 2.1) + s * 1.7) % 1; m4.makeTranslation(MX + (hash(i) - 0.5) * 12, 14.5 * (1 - q), -10 + hash(i * 3.7) * 8.0); rain.setMatrixAt(i, m4); } rain.instanceMatrix.needsUpdate = true; }
    const rl = smooth(seg(s, 29.3, 29.7)); roomL.forEach((l) => (l.intensity = 5 * rl * (s < 31 ? 1 : 0.3)));

    // ---------- mansion: falls in, lives, is lifted by the claw ----------
    const fu = seg(s, 0, 0.5); let my = s < 0.5 ? 7.4 * (1 - fu * fu) : 0; const lift = seg(s, 40.42, 41.5); my += 26 * lift * lift + (s > 40.15 && s < 40.42 ? Math.sin(s * 90) * 0.04 : 0); man.position.y = my; man.rotation.z = s > 40.42 ? Math.sin((s - 40.42) * 7) * 0.035 : 0; const sq = s > 0.5 ? wobble(s, 0.5, 4, 6) * 0.07 : 0; man.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5); man.visible = s < 41.5; ring(s, 0.5, MX, MZ + 1, 6.4, 5.4, 34, 1.1, 2.4); ring(s, 40.42, MX, MZ + 1, 6.0, 4.6, 26, 0.9, 2.0); if (s > 0.5 && s < 1.6) for (let i = 0; i < 8; i++) puff(MX - 6 + i * 1.7, 0.6 + (s - 0.5), -3.6 + (s - 0.5) * 1.4, 2.6, 0.5 * (1 - seg(s, 0.5, 1.5)));
    claw.visible = s > 39.0 && s < 41.6; claw.position.set(MX, MAN.top + 1.5 + 17 * (1 - easeOut(seg(s, 39.1, 40.1))) + my, MZ); claw.userData.open(1 - smooth(seg(s, 40.05, 40.35)) * 1.0);
    if (lift > 0 && s < 41.6) for (let i = 0; i < 14; i++) { const q = (s * 1.6 + hash(i)) % 1; puff(MX + (hash(i * 3) - 0.5) * 8, Math.max(0.3, my - 2 - q * 5), MZ + 2 + hash(i * 5) * 2, 0.9, 0.5 * (1 - q), 0x8a5a3a); }
    { const u = seg(s, 36.02, 36.3), v = seg(s, 35.42, 35.72); car2.visible = s > 36.02; car2.position.set(MX + 2.9, 7 * (1 - u * u), -3.0); car2.rotation.set(0, -0.6, 0); gToilet.visible = s > 35.42; gToilet.position.set(MX - 1.15, 6 * (1 - v * v), -0.75); gToilet.rotation.y = 0.35; const w = wobble(s, 35.72, 5, 6) * 0.15; gToilet.scale.set(1.25 + w, 1.25 - w, 1.25 + w); ring(s, 35.72, MX - 1.15, -0.75, 0.5, 0.4, 8, 0.6, 0.7); ring(s, 36.3, MX + 2.9, -3.0, 1.5, 1.8, 14, 0.7, 1.0); }
    pool.userData.tex.offset.set(s * 0.05, Math.sin(s) * 0.04);

    // ---------- parking ----------
    { const u = seg(s, 2.62, 3.0); park.position.y = s < 3.0 ? 5 * (1 - u * u) : 0; const w = wobble(s, 3.0, 5, 7) * 0.05; park.scale.set(1 + w, 1, 1 + w); if (s < 5) ring(s, 3.0, HX, -2.65, 3.0, 2.8, 22, 0.8, 1.2);
      const v = seg(s, 3.42, 3.62); const tip = s < 5 ? easeIn(seg(s, 4.0, 4.18)) * 0.42 - wobble(s, 4.18, 4, 6) * 0.06 : 0; sign.position.set(0.42, s < 3.62 ? 6 * (1 - v) : 0, -1.0); sign.visible = s > 3.42 && s < 41.4; sign.rotation.set(0, 0, -tip + wobble(s, 3.62, 6, 6) * 0.08); }
    { const u = seg(s, 42.02, 42.42); sign2.visible = s > 41.5; if (u <= 0) { sign2.position.set(HX - 1.25, FH * 3 + 0.9, HZ + 1.75); sign2.rotation.set(0, 0, 0.9); sign2.position.y += 0.55; } else { sign2.position.set(lerp(HX - 1.25, 1.75, u), lerp(FH * 3 + 1.4, 0, u) + 3.2 * u * (1 - u), lerp(HZ + 1.75, 1.35, u)); sign2.rotation.set(u < 1 ? (1 - u) * 6.283 : 0, 0, lerp(0.9, 0, u) + wobble(s, 42.42, 6, 4) * 0.12); } ring(s, 42.42, 1.75, 1.35, 0.35, 0.3, 8, 0.6, 0.6); }
    chair.visible = s > 5.5 && s < 9.6;

    // ---------- junk ----------
    for (let i = 0; i < J.length; i++) { const j = J[i], o = j.o; const u = seg(s, j.t0, j.t0 + j.d); o.visible = s > j.t0 && s < 26.5; if (!o.visible) continue; const st = seg(s, 14.15 + i * 0.075, 14.6 + i * 0.075);
      if (st > 0) { const k = smooth(st); o.position.lerpVectors(j.p, j.s, k); o.position.y += 4 * k * (1 - k) * 2.4; o.rotation.set(j.r[0] * (1 - k), j.r[1] + k * 6.283, j.r[2] * (1 - k)); }
      else { o.position.lerpVectors(v1.set(BALC.x + 0.7, BALC.y + 1.1, BALC.z + 0.5), j.p, u); o.position.y += 4 * u * (1 - u) * j.h; const k = 1 - u; o.rotation.set(j.r[0] + k * (4 + i % 3 * 2), j.r[1] + k * 3, j.r[2] + k * (i % 2 ? 5 : -5)); const w = wobble(s, j.t0 + j.d, 6, 8) * 0.12; o.scale.set(1 + w, 1 - w, 1 + w); if (u >= 1) { const q = s - j.t0 - j.d; if (q < 0.5) for (let k2 = 0; k2 < 3; k2++) puff(j.p.x + (k2 - 1) * 0.6, 0.35 + q, j.p.z + 0.5, 0.9 + q * 1.4, 0.55 * (1 - q * 2)); } }
      // consumed by the house
      if ((i === 0 || i === 4) && s > 18.2) o.visible = false; if ((i === 6 || i === 9) && s > 21.6) o.visible = false; if (i === 7 && s > 23.1) o.visible = false; if (i === 8 && s > 19.6) o.visible = false; }
    { const u = seg(s, 12.55, 12.98); shade.visible = s > 12.5 && s < 14.6; if (u < 1) { shade.position.set(lerp(-3, HX, u), lerp(5, 2.0, u) + 5 * u * (1 - u), lerp(-4, -1.42, u)); shade.rotation.set(0, 0, (1 - u) * 9); } }

    // ---------- the house ----------
    heroAt(s); broAt(s);
    house.visible = s > 15.3; if (shade.visible && s >= 12.98) { const k = seg(s, 13.95, 14.4); hero.head.updateWorldMatrix(true, false); shade.position.set(0, 0.66, 0); hero.head.localToWorld(shade.position); shade.position.y += k * 3.2; shade.position.x += k * 2.5; shade.rotation.set(0, k * 9, wobble(s, 13.0, 4, 4) * 0.2 + k * 4); }
    if (house.visible) {
      const pf = [1, easeOutBack(seg(s, 27.68, 27.98), 2.2), easeOutBack(seg(s, 28.12, 28.46), 2.2)]; let y = 0; FR.forEach((F, i) => { F.position.y = y; F.visible = pf[i] > 0.02; F.scale.set(1 + (1 - Math.min(1, pf[i])) * 0.12, Math.max(0.001, pf[i]), 1 + (1 - Math.min(1, pf[i])) * 0.12); y += FH * pf[i]; }); const bob = wobble(s, 28.8, 4, 6) * 0.015; house.scale.set(1 - bob, 1 + bob, 1 - bob); roofG.position.y = y + 0.06;
      for (const p of pieces) { if (p.t0 == null) continue; const u = seg(s, p.t0, p.t0 + p.d); p.o.visible = u > 0; if (!u) continue; if (p.o.userData.carry) { p.o.position.copy(p.p); p.o.rotation.set(0, 0, 0); continue; } if (p.o === fridge) { const k = smooth(u); p.o.position.set(p.p.x, p.p.y + (1 - seg(u, 0.75, 1)) * 0.0, lerp(p.p.z + 3.1, p.p.z, k)); p.o.rotation.set(0, 0, Math.sin(u * 18) * 0.04 * (1 - u)); p.o.scale.setScalar(1); continue; }
        const k = u * u; p.o.position.lerpVectors(v1.copy(p.p).add(p.from), p.p, k); p.o.position.y += 1.2 * u * (1 - u) * 2; const sp = p.from.z < 1 && (p.from.x < 1 || p.from.z === -0.5) ? 0.12 : 1; p.o.rotation.set(p.r[0] + (1 - k) * 2.6 * sp, p.r[1] + (1 - k) * 3.2 * sp, p.r[2] + (1 - k) * 1.6 * sp); const w = wobble(s, p.t0 + p.d, 6, 9) * 0.07; p.o.scale.set(1 + w, 1 + w, 1); }
      // carried table: over the hero's head, then slammed into the wall
      const ct = pieces.find((p) => p.o.userData.carry).o; if (s > 17.3 && s < 18.84) { ct.visible = true; const u = seg(s, 18.46, 18.8), k = u * u; const hx = lerp(7.2, 4.6, seg(s, 17.38, 18.45)); const R0 = v1.set(hx - (HX + HW), 2.56 + Math.sin(s * 20) * 0.02, 0.0 - (HZ + HD)); ct.position.lerpVectors(R0, V3(-0.9, FH / 2, 0), k); ct.rotation.set(lerp(Math.PI / 2 * -1, 0, k), 0, lerp(Math.PI / 2, 0, k)); }
      if (s > 18.8 && s < 19.3) for (let i = 0; i < 8; i++) puff(HX + 0.5 + i * 0.28, 0.4 + hash(i) * 2, HZ + HD + 0.25, 0.5 + (s - 18.8) * 2, 0.6 * (1 - (s - 18.8) * 2));
      // fridge door
      const od = easeOutBack(seg(s, 24.58, 24.95), 1.4) * (1 - smooth(seg(s, 25.7, 26.0))); fridge.userData.door.rotation.y = -od * 1.95; if (s > 24.55 && s < 25.6) for (let i = 0; i < 10; i++) { const q = (s - 24.55) * 0.9 + hash(i) * 0.3; puff(HX + (hash(i * 3) - 0.5) * (0.7 + q), 0.25 + hash(i * 7) * 0.5, HZ + HD + 0.2 + q * 1.4, 0.7 + q * 0.9, 0.55 * (1 - seg(s, 25.0, 25.6)), 0xeaf6ff); }
      // doll-house facade
      halves.forEach(([L, R], i) => { const k = easeOutBack(seg(s, 29.42 + (2 - i) * 0.1, 29.95 + (2 - i) * 0.1), 1.1) * (1 - smooth(seg(s, 30.75, 30.9))); L.rotation.y = -k * 1.98; R.rotation.y = k * 1.98; });
      inn.forEach((g) => (g.visible = s > 29.3)); if (s > 29.3 && s < 31) { for (let i = 0; i < 60; i++) { const q = (hash(i) + s * 1.8) % 1; m4.makeTranslation(-1.4 + (hash(i * 3) - 0.5) * 0.36 * (0.6 + q), 1.95 - q * 1.8, -1.0 + (hash(i * 5) - 0.5) * 0.36); drops.setMatrixAt(i, m4); } drops.instanceMatrix.needsUpdate = true; }
      const dk = easeOutBack(seg(s, 28.62, 28.95), 1.8); deco.visible = dk > 0.02; deco.scale.set(1, Math.max(0.001, dk), 1);
      const tu = seg(s, 30.72, 31.02); tub.visible = s > 30.72; tub.position.set(TP.x, TP.y + 5 * (1 - tu * tu), TP.z); const tw = wobble(s, 31.02, 5, 7) * 0.09; tub.scale.set(1 + tw, 1 - tw, 1 + tw); tub.userData.water.rotation.z = s * 0.4; for (let i = 0; i < 90; i++) { const a = i * 2.4 + s * 0.35, r = 0.9 * Math.sqrt(hash(i * 1.3)); const b = 0.6 + 0.5 * Math.abs(Math.sin(s * 5 + i)); m4.makeScale(b, b * 0.7, b); m4.setPosition(Math.cos(a) * r, TUB.WY + 0.01, Math.sin(a) * r); tub.userData.foam.setMatrixAt(i, m4); } tub.userData.foam.instanceMatrix.needsUpdate = true; duck.position.set(0.55 + Math.sin(s) * 0.08, TUB.WY + 0.08 + Math.sin(s * 5) * 0.02, 0.55); duck.rotation.y = 0.5 + Math.sin(s * 1.3) * 0.4;
      if (s > 31.4 && s < 41.5) for (let i = 0; i < 7; i++) { const q = (s * 0.5 + i / 7) % 1; puff(HX + TP.x + (hash(i) - 0.5) * 1.4, FH * 3 + 1.1 + q * 1.2, HZ + TP.z - 1.1 + (hash(i * 3) - 0.5) * 0.4, 0.6 + q * 0.7, 0.3 * Math.sin(q * Math.PI), 0xffffff); }
    }
    plan.visible = s > 15.75 && s < 17.32; if (plan.visible) { plan.children.forEach((g, i) => { const k = easeOutBack(seg(s, 15.8 + i * 0.3, 16.1 + i * 0.3), 1.6) * (1 - seg(s, 17.18, 17.3)); g.visible = k > 0.02; g.position.y = 0.12 + i * FH; g.scale.set(1, Math.max(0.001, k), 1); }); }
    // building cloud
    if (s > 25.85 && s < 28.6) { const k = smooth(seg(s, 25.85, 26.2)) * (1 - smooth(seg(s, 27.6, 28.3))); for (let i = 0; i < NC; i++) { const a = hash(i) * 6.283 + s * (1.6 + hash(i * 3)); const r = 0.75 + hash(i * 5) * 0.5; const q = k * (0.42 + hash(i * 9) * 0.42) * (0.9 + 0.16 * Math.sin(s * 11 + i * 2)); m4.makeScale(q, q, q); m4.setPosition(HX + Math.cos(a) * 2.2 * r, 0.35 + hash(i * 7) * 2.7 + Math.sin(s * 8 + i) * 0.18, HZ + HD + 0.3 + Math.sin(a) * 0.3); clay.setMatrixAt(i, m4); } clay.instanceMatrix.needsUpdate = true; }
    clay.visible = s > 25.85 && s < 28.3;
    // splash
    { const q = s - 31.42; spl.visible = q > 0 && q < 0.6; if (spl.visible) { for (let i = 0; i < 80; i++) { const a = i * 2.4, sp2 = 1.0 + hash(i) * 2.0; m4.makeScale(1.4 * (1 - q / 0.6), 1.4 * (1 - q / 0.6), 1.4 * (1 - q / 0.6)); m4.setPosition(HX + TP.x + Math.cos(a) * (0.4 + sp2 * q), FH * 3 + 0.95 + (2.6 + hash(i * 3) * 2.6) * q - 8.0 * q * q, HZ + TP.z + Math.sin(a) * (0.4 + sp2 * q)); spl.setMatrixAt(i, m4); } spl.instanceMatrix.needsUpdate = true; } }
    // hammer sparks
    sparks.visible = hammer.visible; if (hammer.visible) { hero.group.updateMatrixWorld(true); const hp = hammer.localToWorld(V3(0, -0.36, 0.14)); const c = (s * 9 / 6.283) % 1, a = c < 0.12 ? c + 0.0 : -1; for (let i = 0; i < 40; i++) { if (a < 0 || (s > 25.6)) { sparks.setMatrixAt(i, ZERO); continue; } const q = a * 0.9 + 0.02; eu.set(hash(i) * 6, hash(i * 3) * 6, 0); m4.compose(v1.set(hp.x + (hash(i * 5) - 0.5) * 4 * q * 1.5, hp.y + hash(i * 7) * 3 * q, hp.z + (hash(i * 9) - 0.5) * 4 * q * 1.5), qq.setFromEuler(eu), V3(1, 1, 1)); sparks.setMatrixAt(i, m4); } sparks.instanceMatrix.needsUpdate = true; }
    billRain(s); debtRain(s);

    // ---------- camera ----------
    const [cp, ct, fov] = camAt(t), [cp0, ct0, fov0] = camAt(isCutNear(t) ? t : Math.max(0, t - 1 / 60)); const hit = (t0, a, d = 0.5) => (t >= t0 && t < t0 + d ? wobble(t, t0, 11, 7) * a : 0);
    const shake = hit(0.5, 0.16, 0.8) + hit(3.0, 0.05) + hit(4.18, 0.03) + hit(12.65, 0.07) + hit(18.8, 0.06) + hit(23.93, 0.05) + hit(27.98, 0.08) + hit(28.46, 0.1) + hit(31.02, 0.06) + hit(35.72, 0.04) + hit(36.3, 0.06) + hit(40.2, 0.08) + hit(42.42, 0.05);
    cam.position.set(cp[0], cp[1] + shake, cp[2]); cam.lookAt(ct[0], ct[1] + shake * 0.6, ct[2]); cam.fov = fov; if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.updateProjectionMatrix(); camPrev.updateMatrixWorld(); const a = V3(...ct).project(cam), b = V3(...ct).project(camPrev); const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (!isFinite(vel.x + vel.y)) vel.set(0, 0); if (vel.length() > 0.08) vel.setLength(0.08); blur.enabled = !DBG && vel.length() > 0.004; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
    grade.uniforms.time.value = t; composer.render();
    if (!QS.has('nohud')) hud.draw(t, cam, { hero, bro, floorP: [0, 1, 2].map((i) => V3(HX + HW + 0.5, (i + 0.5) * FH, HZ + HD)), roomP: [0, 1, 2].map((i) => V3(HX, (i + 0.97) * FH, HZ + HD)), signP: V3(1.75, 1.95, 1.35) });
  }
  return { render };
}
