// «Супер Граната СССР» — cutaway trench story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/grenade_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { GrenadeHUD } from './grenade_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, makeStar, makeTank, tankUpdate, makeGrenade, makePutty, makePuttyBlock, makeCrate, makeSandbag, makeCannon, makeTree, makeStick, makePull, STICK } from './grenade_models.js';

export const DURATION = 31.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- layout (section plane z = 0, ground y = 0) ----------
const TFL = -1.2, TRX = 3.5, TBZ = -1.5; // trench floor, half length, back wall
const FY = TFL + 0.05;                   // feet height in the trench
const CT = TFL + 0.85;                   // top of the crate stack
const SGS = 1.3; // supergrenade scale
const W0 = V3(0.78, CT + (STICK.half + 0.03) * SGS, -0.98); // stick grenade standing on the crate (handle centre)
const LY = V3(0.76, CT + 0.032 * SGS, -0.98);                // stick grenade lying on the crate at the start
const B0 = W0.clone().add(V3(0, STICK.ballY * SGS, 0));      // putty ball centre
const G2R = V3(1.03, CT + 0.06, -0.88), G3R = V3(1.05, CT + 0.06, -1.13), G4R = V3(0.64, CT + 0.06, -0.85), PBR = V3(0.62, CT + 0.04, -1.17);
// grenades around the putty ball (SG local): left, front, right
const ATT = [-1.15, 0, 1.15].map((a) => ({ p: V3(Math.sin(a) * 0.128, STICK.ballY - 0.01, Math.cos(a) * 0.128), ry: a - Math.PI / 2 }));
const T1X = 0.6, T2P = V3(5.4, 0, -18.5);

// ---------- key times (voice) ----------
const T_REL0 = 1.38, T_HIT0 = 2.38, T_LAND0 = 2.9, T_EXP0 = 3.1, T_DUCK = 4.45, T_THINK = 4.92, T_SEP0 = 5.68, T_SEP1 = 8.42,
  T_PICK = 8.55, T_PUTTY = 10.15, T_KNEAD = 10.7, T_MORE = 12.12, T_G2 = 12.5, T_G4 = 12.9, T_G3 = 13.3, T_SUPER = 13.98, T_LIFT = 14.3, T_TURN = 16.35,
  T_PIN = 16.84, T_PINOUT = 17.2, T_WIND = 17.4, T_REL = 17.95, T_STICK = 19.0, T_BOOM = 19.4, T_HEAVY = 20.92, T_REL2 = 21.1, T_STICK2 = 22.1, T_BOOM2 = 22.32,
  T_CMP = 23.36, T_CANNON = 24.0, T_EQ = 25.24, T_FIRE = 25.8, T_SUB = 27.86;
const stateT = (t) => (DBT ? DBT : t);
const sepiaK = (t) => smooth(seg(t, T_SEP0 - 0.15, T_SEP0 + 0.2)) * (1 - smooth(seg(t, T_SEP1 - 0.2, T_SEP1 + 0.1)));
const tank1Z = (t) => lerp(-26, -10.5, easeOut(seg(t, 0, 3.4)));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, sepia: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, sepia; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    float h1(float x){ return fract(sin(x*91.7)*43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec3 sp = vec3(l*1.08+0.06, l*0.92+0.03, l*0.68); float fr = floor(time*24.0);
      sp *= 0.94 + 0.06*h1(fr); for (int i=0;i<3;i++){ float x = h1(fr*3.1+float(i)); float on = step(0.55, h1(fr*7.3+float(i))); sp *= 1.0 - on*0.35*smoothstep(0.0025, 0.0, abs(vUv.x - x)); }
      c = mix(c, sp, sepia);
      vec2 d = vUv-0.5; c *= mix(1.0-vignette-sepia*0.25, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain+sepia*0.06);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [3.0, 0.8, -15.2], [0.4, 1.3, -26], 42],
  [0.72, [2.2, 1.7, -9.0], [0.5, 1.2, -17.5], 44],
  [1.05, [0.85, 0.75, 3.6], [0.15, 0.05, -3.5], 46, 'whip'],
  [1.95, [0.8, 0.8, 3.3], [0.2, 0.2, -4.5], 45],
  [2.25, [2.6, 0.85, -3.2], [0.6, 0.95, -9.6], 40, 'whip'],
  [3.55, [2.35, 0.9, -3.6], [0.6, 1.0, -9.8], 40],
  [4.3, [1.9, 1.0, -4.6], [0.6, 1.25, -10.2], 38],
  [4.65, [0.75, -0.1, 3.0], [0.0, -0.5, -1.0], 44, 'whip'],
  [5.6, [0.55, -0.2, 3.1], [-0.3, -0.55, -1.0], 46],
  [8.3, [0.45, -0.25, 3.3], [-0.45, -0.5, -1.0], 46],
  [8.75, [0.75, 0.3, 2.5], [0.45, -0.08, -1.0], 40, 'whip'],
  [11.9, [0.9, 0.36, 2.4], [0.5, 0.0, -1.0], 40],
  [13.9, [0.85, 0.38, 2.45], [0.5, 0.02, -1.0], 40],
  [14.45, [0.55, 0.4, 3.3], [0.15, 0.35, -1.0], 46],
  [16.3, [0.5, 0.45, 3.0], [0.15, 0.45, -1.0], 45],
  [16.8, [1.3, 1.25, -3.5], [0.1, 0.35, -1.0], 40, 'whip'],
  [17.85, [1.45, 1.3, -3.8], [0.1, 0.4, -1.0], 40],
  [18.35, [1.9, 1.3, -3.4], [0.7, 1.2, -8.0], 44],
  [18.95, [2.6, 1.55, -4.9], [0.8, 1.4, -9.6], 40, 'whip'],
  [19.4, [2.7, 1.6, -5.1], [0.8, 1.45, -9.8], 40],
  [20.7, [3.6, 2.4, -1.2], [0.7, 2.0, -10.5], 50],
  [21.25, [7.5, 1.7, -9.2], [5.3, 1.7, -18.3], 42, 'whip'],
  [22.6, [7.2, 1.8, -10.0], [5.3, 1.9, -18.3], 44],
  [22.95, [7.4, 2.4, -8.6], [5.3, 2.2, -18.3], 48],
  [23.75, [0.25, 1.45, 4.6], [-0.65, 0.35, -2.5], 46, 'whip'],
  [27.3, [0.15, 1.5, 4.2], [-0.65, 0.4, -2.5], 45],
  [28.25, [0.85, 0.2, 2.6], [0.2, -0.05, -1.0], 40, 'whip'],
  [29.3, [0.8, 0.25, 2.45], [0.2, 0.0, -1.0], 40],
  [31.0, [1.4, 1.6, 5.6], [0.6, 0.7, -7.0], 48],
];
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_REL0, T_HIT0, T_EXP0, T_THINK, T_SEP0, T_PICK, T_KNEAD, T_G2, T_G3, 15.48, T_PIN, T_REL, T_STICK, T_BOOM, T_BOOM2, T_CANNON, T_EQ, T_FIRE, T_SUB];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe4f2, 40, 160);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4f9ae8) }, hor: { value: new THREE.Color(0xd8ecf8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.7)),1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x8a7a5a, 1.05); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.5); sun.position.set(-8, 15, 12); sun.target.position.set(1, -1, -6); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 18, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xcfe0ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const boomL = new THREE.PointLight(0xff9a40, 0, 30, 1.2); scene.add(boomL);

  // ---------- ground (section) ----------
  const tSoil = TX.soil(7, '#8a6440');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const depthCol = (x, y, z) => new THREE.Color().lerpColors(new THREE.Color(0xc89a68), new THREE.Color(0x5a3a22), clamp(-y / 6) ** 0.8).multiplyScalar(z < -0.01 ? 0.82 : 1);
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = depthCol(x, y, ax > 0.5 || (Math.abs(n.getZ(i)) > 0.5 && z < -0.01) ? -1 : 0); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g; }
  const G = new THREE.Group(); scene.add(G);
  { const gs = [boxGeo(-40, 40, -7, 0, -60, TBZ), boxGeo(-40, -TRX, -7, 0, TBZ, 0), boxGeo(TRX, 40, -7, 0, TBZ, 0), boxGeo(-TRX, TRX, -7, TFL, TBZ, 0)];
    const m = new THREE.Mesh(mergeGeometries(gs), soilM); m.receiveShadow = true; G.add(m); }
  const grassT = TX.grass(8).map; grassT.wrapS = grassT.wrapT = THREE.RepeatWrapping;
  const grassM = new THREE.MeshStandardMaterial({ map: grassT, roughness: 0.95, color: 0xd8f0b0 });
  const skin = (x0, x1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, 0.07, z1 - z0); g.translate((x0 + x1) / 2, -0.03, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.5, p.getZ(i) / 2.5); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); };
  skin(-40, 40, -60, TBZ); skin(-40, -TRX, TBZ, 0); skin(TRX, 40, TBZ, 0);
  // far field + hills
  { const g = new THREE.PlaneGeometry(400, 260); g.rotateX(-Math.PI / 2); g.translate(0, -0.01, -190); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); G.add(m);
    const r = rng(3); const hM = new THREE.MeshStandardMaterial({ color: 0x7aa85a, roughness: 0.95 });
    for (let i = 0; i < 8; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-90 + i * 26 + r() * 8, -5, -75 - r() * 30); hl.scale.set(22 + r() * 12, 10 + r() * 6, 12); G.add(hl); } }
  // trench: plank revetment on the back wall, posts, duckboards, sandbags on the parapet
  { const pl = TX.planks(4); const plM = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.85 }); plM.map.wrapS = plM.map.wrapT = THREE.RepeatWrapping; plM.map.repeat.set(3, 0.6); plM.map.rotation = Math.PI / 2;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(TRX * 2, -TFL, 0.04), plM); wall.position.set(0, TFL / 2, TBZ + 0.02); wall.receiveShadow = true; G.add(wall);
    const postM = sm(0x6a4a2a, { roughness: 0.9 }); for (let x = -TRX + 0.15; x < TRX; x += 1.15) { const p = box(G, 0.12, -TFL + 0.2, 0.1, postM, x, TFL / 2 + 0.1, TBZ + 0.08, 0.02); p.castShadow = true; }
    for (const s of [-1, 1]) { const end = new THREE.Mesh(new THREE.BoxGeometry(0.04, -TFL, -TBZ), plM); end.position.set(s * (TRX - 0.02), TFL / 2, TBZ / 2); G.add(end); }
    const dbM = sm(0x8a6238, { roughness: 0.9 }); for (let x = -TRX + 0.1; x < TRX; x += 0.24) box(G, 0.2, 0.04, -TBZ - 0.1, dbM, x, TFL + 0.02, TBZ / 2 - 0.02, 0.01).receiveShadow = true;
    for (const z of [TBZ / 2 - 0.45, TBZ / 2 + 0.45]) box(G, TRX * 2, 0.03, 0.08, sm(0x5a3a20), 0, TFL + 0.005, z, 0);
    let k = 0; for (let row = 0; row < 3; row++) for (let x = -TRX + 0.25 + (row % 2) * 0.28; x < TRX - 0.1; x += 0.56) { if (row > 0 && Math.abs(x) < 0.9) continue; const b = makeSandbag(k++); b.position.set(x, 0.1 + row * 0.19, TBZ - 0.28 - (row === 0 ? 0 : 0.03 * row)); b.rotation.y = (hash(k) - 0.5) * 0.2; G.add(b); } }
  // section detail: stones + roots in the cut face
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    for (let i = 0; i < 220; i++) { const x = -12 + r() * 24, y = -0.15 - Math.pow(r(), 1.3) * 6.5; if (Math.abs(x) < TRX + 0.08 && y > TFL - 0.08) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.025 + r() * 0.07, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.6; G.add(st); }
    for (let i = 0; i < 50; i++) { let x = -12 + r() * 24, y = -0.06; if (Math.abs(x) < TRX + 0.3) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.25; y -= 0.06 + r() * 0.12; pts.push(V3(x, y, 0.004)); } const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.012, 5), rootM); tb.scale.z = 0.3; G.add(tb); } }
  // trees, bushes, clouds
  { const r = rng(4); const trees = [[-7, -9, 5.5], [-9.5, -14, 6.5], [-4.5, -22, 6], [9.5, -10, 5.5], [12, -15, 6.8], [-12, -24, 7], [2.5, -34, 7], [14, -28, 6.5], [-16, -12, 6], [17, -9, 6]];
    trees.forEach(([x, z, h], i) => { const t = makeTree(h, i + 2); t.position.set(x, 0, z); G.add(t); });
    for (let i = 0; i < 26; i++) { const t = makeTree(4 + r() * 3, 40 + i); t.position.set(-60 + i * 4.8 + r() * 2, 0, -48 - r() * 12); G.add(t); }
    for (let i = 0; i < 14; i++) { const x = -14 + r() * 28, z = -4 - r() * 26; if (x > -1.8 && x < 2.8) continue; if (Math.hypot(x - T2P.x, z - T2P.z) < 3.4) continue; const b = new THREE.Group(); for (let k = 0; k < 3; k++) { const s2 = 0.25 + r() * 0.25; const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(s2, 1), sm(new THREE.Color(0x4f8a32).offsetHSL(0, 0, (r() - 0.5) * 0.1), { flatShading: true })); bl.position.set((r() - 0.5) * 0.6, s2 * 0.8, (r() - 0.5) * 0.4); bl.castShadow = true; b.add(bl); } b.position.set(x, 0, z); G.add(b); }
    for (let i = 0; i < 9; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-90 + i * 30 + r() * 10, 50 + r() * 25, -220 - r() * 80); scene.add(c); } }
  G.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || !o.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; root.add(m); } };
  mergeStatic(G);
  // grass blades
  { const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
    const N = 16000; const grass = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(77); let n = 0;
    const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44, 0xa2b860];
    const blocked = (x, z) => (Math.abs(x) < TRX + 0.05 && z > TBZ - 0.75) || (x > -1.2 && x < 2.4 && z < -7.5 && z > -28) || Math.hypot(x - T2P.x, z - T2P.z) < 3.4 || (Math.abs(x + 1.45) < 1.0 && z > -4.6 && z < -1.5) || z > -0.005;
    const place = (x, z, hm = 1) => { if (n >= N || blocked(x, z)) return; const h = (0.12 + r() * 0.2) * hm; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * Math.PI * 2, (r() - 0.5) * 0.5)); m4.compose(V3(x, 0, z), q, V3(1, h, 1)); grass.setMatrixAt(n, m4); grass.setColorAt(n, col.setHex(greens[Math.floor(r() * greens.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; };
    for (let i = 0; i < 5000; i++) place(-10 + r() * 20, -r() * 1.5, 1.1);
    for (let i = 0; i < 7000; i++) place(-8 + r() * 16, -2 - r() * 10, 1.3);
    for (let i = 0; i < 5000; i++) place(-14 + r() * 28, -10 - r() * 16, 1.4);
    grass.count = n; grass.receiveShadow = true; grass.instanceMatrix.needsUpdate = true; scene.add(grass); }

  // ---------- props ----------
  const crateLo = makeCrate(0.72, 0.45, 0.46, 'ПОДПИШИСЬ', 1); crateLo.position.set(0.85, TFL, -1.05); scene.add(crateLo);
  const crateHi = makeCrate(0.62, 0.4, 0.42, 'ГРАНАТЫ', 2); crateHi.position.set(0.86, TFL + 0.45, -1.05); crateHi.rotation.y = 0.04; scene.add(crateHi);
  { const c = makeCrate(0.6, 0.42, 0.42, 'ГРАНАТЫ', 3); c.position.set(-2.7, TFL, -1.1); c.rotation.y = 0.12; scene.add(c); const c2 = makeCrate(0.6, 0.42, 0.42, null, 4); c2.position.set(-2.65, TFL + 0.42, -1.1); c2.rotation.y = -0.1; scene.add(c2);
    const sh = new THREE.Group(); box(sh, 0.04, 1.0, 0.04, sm(0x7a5230), 0, 0.5, 0); box(sh, 0.2, 0.26, 0.03, metal(0x6a6e70, 0.5), 0, 1.08, 0, 0.02); sh.position.set(-1.8, TFL, -1.38); sh.rotation.x = -0.25; shadowAll(sh); scene.add(sh); }
  const tank1 = makeTank({ seed: 1 }); tank1.rotation.y = -Math.PI / 2; scene.add(tank1); const TU = tank1.userData;
  const tank2 = makeTank({ heavy: true, seed: 2 }); tank2.rotation.y = -Math.PI / 2 - 0.27; scene.add(tank2); const TU2 = tank2.userData;
  const cannon = makeCannon(); cannon.position.set(-1.45, 0, -2.9); cannon.rotation.y = Math.PI - 0.9; scene.add(cannon);
  // grenades
  const g0 = makeGrenade(); scene.add(g0);
  const SG = new THREE.Group(); scene.add(SG);
  const stick = makeStick(); SG.add(stick); const putty = makePutty(0xeeeae0); putty.position.set(0, STICK.ballY, 0); SG.add(putty);
  const pull = makePull(); pull.position.set(0, -STICK.half - 0.03, 0); SG.add(pull);
  const [c2, c4, c3] = ATT.map((a) => { const g = makeGrenade(); g.position.copy(a.p); g.rotation.set(0, a.ry, 0); SG.add(g); return g; });
  const g2 = makeGrenade(), g3 = makeGrenade(), g4 = makeGrenade(); for (const g of [g2, g3, g4]) { g.scale.setScalar(SGS); scene.add(g); }
  const pblock = makePuttyBlock(); scene.add(pblock);
  const ringFree = makePull(); scene.add(ringFree);
  const SG2 = SG.clone(); SG2.scale.setScalar(SGS); scene.add(SG2);
  const spareG = [0, 1].map((i) => { const g = makeGrenade(); g.position.set(0.68 + i * 0.12, CT + 0.06, -0.86 - i * 0.02); g.rotation.set(0, 0.3 + i, Math.PI / 2); scene.add(g); return g; });

  // ---------- characters ----------
  const mkSoldier = (o) => { const s = new Char3D({ smooth: true, coat: '#5f7d3a', pants: '#56723a', shoes: '#2a2420', sole: '#161210', hat: 'helmet', hatColor: '#4e6a30', coatLen: 0.2, buttons: '#2a3a1a', cuff: '#5f7d3a', skin: '#f2c49b', hair: '#6a3a1a', ...o }); scene.add(s.group); s.group.scale.setScalar(0.8);
    box(s.hips, 0.5, 0.07, 0.36, sm(0x5a3a1e), 0, 0.06, 0, 0.02); box(s.hips, 0.09, 0.075, 0.03, metal(0xc8a040, 0.4), 0, 0.06, 0.18, 0.01);
    const st = makeStar(0.065); st.position.set(0, 0.58, 0.33); st.rotation.x = -0.32; s.head.add(st);
    const st2 = makeStar(0.05); st2.position.set(0.1, 0.47, 0.168); s.spine.add(st2);
    for (const sx of [-1, 1]) box(s.spine, 0.06, 0.04, 0.03, sm(0xb82a2a), sx * 0.075, 0.655, 0.15, 0.01).rotation.x = -0.3; // collar tabs
    box(s.spine, 0.035, 0.42, 0.03, sm(0x5a3a1e), -0.1, 0.36, 0.165, 0.01).rotation.z = -0.45; // strap
    return s; };
  const hero = mkSoldier({}); const comrade = mkSoldier({ mustache: '#5a3a1a', stubble: true });
  const people = [hero, comrade];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.3, 'rgba(255,200,90,0.8)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const smoke = [], fire = [];
  for (let i = 0; i < 150; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })); p.visible = false; scene.add(p); smoke.push(p); }
  for (let i = 0; i < 60; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); p.visible = false; scene.add(p); fire.push(p); }
  const debris = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), sm(0x3a3634, { flatShading: true, roughness: 0.8 }), 90); debris.frustumCulled = false; debris.castShadow = true; scene.add(debris);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }), 40); sparks.frustumCulled = false; scene.add(sparks);
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 64), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, depthWrite: false, side: THREE.DoubleSide })); shock.rotation.x = -Math.PI / 2; scene.add(shock);
  const scorch = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x1a1612, transparent: true, opacity: 0.6, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.visible = false; scene.add(m); return m; });

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.35, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new GrenadeHUD(renderer, W, Hh);
  const tmp = V3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const grip = (ch, i, out = V3()) => { ch.group.updateMatrixWorld(true); return ch.hands[i].localToWorld(out.set(0, -0.1, 0.03)); };
  // hero-local point → world (x right of the character = local -x for hand 0; y up; z forward)
  const local = (ch, x, y, z) => { ch.group.updateMatrixWorld(true); return ch.group.localToWorld(V3(x, y, z)); };
  // 2-bone IK: put hand i's grip on a world target; pole = world direction the elbow points to; k blends from the FK pose
  const qA = new THREE.Quaternion(), qS = new THREE.Quaternion();
  function ik(ch, i, target, pole, k = 1) {
    if (k <= 0) return; ch.group.updateMatrixWorld(true); const sp = ch.spine; const S = ch.arms[i].position.clone(); const Tl = sp.worldToLocal(target.clone());
    sp.getWorldQuaternion(qS); const pl = pole.clone().applyQuaternion(qS.invert()).normalize();
    const l1 = 0.33, l2 = 0.43; const w = Tl.sub(S); const d = clamp(w.length(), 0.08, (l1 + l2) * 0.998); w.normalize();
    const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); const E = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    const n = pl.clone().sub(w.clone().multiplyScalar(pl.dot(w))).normalize();
    const u = w.clone().multiplyScalar(Math.cos(A)).add(n.multiplyScalar(Math.sin(A)));
    const y = u.clone().negate(); const z = w.clone().sub(u.clone().multiplyScalar(w.dot(u))).normalize(); const x = V3().crossVectors(y, z);
    qA.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    ch.arms[i].quaternion.slerp(qA, k); ch.elbows[i].rotation.x = lerp(ch.elbows[i].rotation.x, -E, k); ch.group.updateMatrixWorld(true);
  }
  const SQUAT = { legR: [1.3, 0.15], legL: [1.3, 0.15], kneeR: 2.3, kneeL: 2.3, hipY: -0.45, footR: 1.0, footL: 1.0, spine: [0.3, 0, 0] };
  const SALUTE = { armR: [2.2, 1.05, 0.6], elbowR: 2.45, armL: [0.05, 0.08, 0], head: [-0.05, 0, 0] };
  const STAND = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] };
  const RY_T = Math.PI - 0.28, RY_C = 1.2; // facing the tank / facing the crate
  const HOOK = V3(0.0, FY, -0.95), CRAFT = V3(0.06, FY, -0.8), CMP = V3(0.3, FY, -0.85);
  const ballistic = (P0, P1, T) => { const v = P1.clone().sub(P0).multiplyScalar(1 / T); v.y += 4.9 * T; return (tau) => V3(P0.x + v.x * tau, P0.y + v.y * tau - 4.9 * tau * tau, P0.z + v.z * tau); };

  // hero pose + IK; returns which hand holds what
  function heroUpdate(ts) {
    let p = { ...STAND }, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; let pos = HOOK, ry = RY_T; let blinkOK = true; const H = { g0: false, sg: false, pb: false, g2: false, g3: false, ring: false };
    const iks = []; const Lc = (x, y, z) => V3(x, y, z).multiplyScalar(0.8).applyAxisAngle(V3(0, 1, 0), ry).add(pos);
    if (ts < T_DUCK) { // hook: throw a normal grenade, it bounces off
      H.g0 = ts < T_REL0;
      if (ts < 1.0) { p = { armR: [0.85, 0.3, 0], elbowR: 1.75, armL: [0.3, 0.2, 0], elbowL: 0.6, spine: [0.08, 0, 0], head: [0.05, 0, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
      else if (ts < 1.28) { const k = smooth(seg(ts, 1.0, 1.28)); p = mixPose({ armR: [0.85, 0.3, 0], elbowR: 1.75, armL: [0.3, 0.2, 0], spine: [0.08, 0, 0] }, { armR: [2.9, 0.3, 0], elbowR: 2.0, armL: [1.3, 0.25, 0], elbowL: 0.3, spine: [-0.18, 0, 0.05], head: [0.1, 0, 0] }, k); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 1.7) { const k = easeOut(seg(ts, 1.28, 1.42)), k2 = smooth(seg(ts, 1.42, 1.7)); p = mixPose(mixPose({ armR: [2.9, 0.3, 0], elbowR: 2.0, armL: [1.3, 0.25, 0], elbowL: 0.3, spine: [-0.18, 0, 0.05] }, { armR: [1.45, 0.2, 0], elbowR: 0.15, armL: [0.3, 0.3, 0], elbowL: 0.6, spine: [0.32, 0, -0.05] }, k), { armR: [0.7, 0.15, 0], elbowR: 0.4, armL: [0.3, 0.3, 0], elbowL: 0.6, spine: [0.25, 0, 0] }, k2); f = { eyes: 'squeeze', mouth: 'scream', brow: 'angry' }; }
      else if (ts < T_HIT0) { p = { armR: [0.6, 0.35, 0], elbowR: 1.9, armL: [0.6, 0.35, 0], elbowL: 1.9, spine: [0.1, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 3.55) { p = { armR: [0.45, 0.3, 0], elbowR: 1.2, armL: [0.45, 0.3, 0], elbowL: 1.2, spine: [0.0, 0, 0], head: [-0.05, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
      else { const sh = Math.sin(ts * 40) * 0.03; p = { armR: [2.6, 0.55, 0], elbowR: 2.4, armL: [2.6, 0.55, 0], elbowL: 2.4, spine: [-0.05, 0, sh], head: [-0.05, sh * 2, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false; }
    } else if (ts < T_PICK) { // duck → think → (flashback) stand + salute with a comrade
      const kd = smooth(seg(ts, T_DUCK, T_DUCK + 0.35)); ry = lerp(RY_T, 0.25, kd); pos = HOOK.clone().lerp(V3(-0.15, FY, -0.9), kd);
      if (ts < T_THINK) { p = mixPose({ armR: [2.6, 0.55, 0], elbowR: 2.4, armL: [2.6, 0.55, 0], elbowL: 2.4 }, { ...SQUAT, armR: [1.0, 0.3, 0], elbowR: 1.2, armL: [1.0, 0.3, 0], elbowL: 1.2 }, kd); f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
      else if (ts < 5.95) { p = { ...SQUAT, armR: [1.9, 0.25, 0], elbowR: 2.45, armL: [0.9, 0.35, 0], elbowL: 1.5, head: [-0.28, 0.25, 0.1] }; f = { eyes: 'open', mouth: ts > 5.22 ? 'smile' : 'flat', brow: 'up' }; }
      else { const ku = smooth(seg(ts, 5.95, 6.35)); const ks = smooth(seg(ts, 6.35, 6.6)) * (1 - smooth(seg(ts, 8.15, 8.45)));
        p = mixPose(mixPose({ ...SQUAT, armR: [1.9, 0.25, 0], elbowR: 2.45, armL: [0.9, 0.35, 0], elbowL: 1.5 }, STAND, ku), SALUTE, ks); f = { eyes: 'open', mouth: 'smile', brow: 'flat' }; }
      if (ts > 8.2) { const k = smooth(seg(ts, 8.2, T_PICK)); ry = lerp(0.25, RY_C, k); pos = V3(-0.15, FY, -0.9).lerp(CRAFT, k); }
    } else if (ts < T_TURN) { // crafting at the crate
      pos = CRAFT; ry = RY_C; p = { ...STAND, spine: [0.32, 0, 0], head: [0.25, 0, 0], legR: [0.05, 0.05], legL: [-0.05, 0.05], armL: [0.35, 0.15, 0], elbowL: 0.5 }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
      const PR = V3(0, -1, 0), PRo = V3(0.2, -1, 0.6);
      const SHOW = () => Lc(-0.12, 1.42, 0.42);
      if (ts < 10.2) { // pick the grenade, show it, put it back
        if (ts < 8.8) { iks.push([0, LY.clone(), PRo, smooth(seg(ts, T_PICK, 8.8))]); }
        else if (ts < 9.95) { const k = smooth(seg(ts, 8.8, 9.15)); const tg = LY.clone().lerp(SHOW(), k); iks.push([0, tg, PRo, 1]); H.sg = true; f = { eyes: 'happy', mouth: 'grin', brow: null }; p.spine = [lerp(0.32, 0.05, k), 0, 0]; p.head = [lerp(0.25, 0.1, k), 0, 0]; }
        else { const k = smooth(seg(ts, 9.95, T_PUTTY)); iks.push([0, SHOW().lerp(W0.clone(), k), PRo, 1]); H.sg = ts < T_PUTTY - 0.02; p.spine = [lerp(0.05, 0.32, k), 0, 0]; }
        if (ts > 9.6) f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      } else if (ts < T_KNEAD) { // fetch the putty
        const k1 = smooth(seg(ts, T_PUTTY, 10.4)), k2 = smooth(seg(ts, 10.4, T_KNEAD - 0.02)); const a = W0.clone(), b = PBR.clone().add(V3(0, 0.03, 0)), c = B0.clone().add(V3(0.0, 0.08, 0.03));
        iks.push([0, k2 > 0 ? b.clone().lerp(c, k2) : a.clone().lerp(b, k1), PRo, 1]); H.pb = ts > 10.4;
      } else if (ts < T_MORE) { // knead the putty around the grenade
        const ph = Math.sin((ts - T_KNEAD) * 11); const top = B0.clone().add(V3(0, 0.1, 0));
        iks.push([0, top.clone().add(V3(-0.02, Math.max(0, ph) * 0.05, 0.08)), PRo, 1]); iks.push([1, top.clone().add(V3(0.04, Math.max(0, -ph) * 0.05, -0.07)), V3(0.3, -1, -0.5), smooth(seg(ts, T_KNEAD, T_KNEAD + 0.2))]);
        f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; if (ts > 11.5) f = { eyes: 'happy', mouth: 'grin', brow: null };
      } else if (ts < T_SUPER) { // two more grenades
        const top = B0.clone().add(V3(0, 0.1, 0)); const [A2, A4, A3] = ATT.map((a) => W0.clone().add(a.p.clone().multiplyScalar(SGS)).add(V3(0, 0.02, 0)));
        let tg; const pickPlace = (t0, t1, t2, from, R0, A) => { const k1 = smooth(seg(ts, t0, t1)), k2 = smooth(seg(ts, t1, t2)); return k2 > 0 ? R0.clone().add(V3(0, 0.03, 0)).lerp(A, k2) : from.clone().lerp(R0.clone().add(V3(0, 0.03, 0)), k1); };
        if (ts < T_G2) { tg = pickPlace(T_MORE, 12.3, T_G2, top, G2R, A2); H.g2 = ts > 12.3; }
        else if (ts < T_G4) { tg = pickPlace(T_G2 + 0.02, 12.7, T_G4, A2, G4R, A4); H.g4 = ts > 12.7; }
        else if (ts < T_G3) { tg = pickPlace(T_G4 + 0.02, 13.1, T_G3, A4, G3R, A3); H.g3 = ts > 13.1; }
        else { const ph = Math.sin((ts - T_G3) * 12); tg = top.clone().add(V3(0, Math.max(0, ph) * 0.04, 0.08)); iks.push([1, top.clone().add(V3(0.04, Math.max(0, -ph) * 0.04, -0.08)), V3(0.3, -1, -0.5), smooth(seg(ts, T_G3, T_G3 + 0.2))]); }
        iks.push([0, tg, PRo, 1]); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      } else { // lift the supergrenade over the head
        const k = smooth(seg(ts, T_LIFT, 14.75)); ry = lerp(RY_C, 0.35, k); pos = CRAFT.clone().lerp(V3(0.1, FY, -0.85), k); p = { ...STAND, spine: [lerp(0.32, -0.08, k), 0, 0], head: [lerp(0.25, -0.15, k), 0, 0] };
        H.sgFree = true; f = k > 0.5 ? { eyes: 'happy', mouth: 'grin', brow: null } : { eyes: 'open', mouth: 'o', brow: 'up' };
        iks.push([0, null, V3(0, -1, 0.2), smooth(seg(ts, T_SUPER, T_SUPER + 0.25))]); iks.push([1, null, V3(0, -1, 0.2), smooth(seg(ts, T_SUPER, T_SUPER + 0.25))]); blinkOK = k < 0.5;
      }
    } else if (ts < T_STICK + 0.6) { // pin + throw
      const kt = smooth(seg(ts, T_TURN, 16.75)); ry = lerp(0.35, RY_T, kt); pos = V3(0.1, FY, -0.85).lerp(HOOK, kt); f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts < T_WIND) { H.sg = true; p = { ...STAND, armL: [0.4, 0.3, 0], elbowL: 0.8 }; const kh = smooth(seg(ts, T_TURN, 16.75)); iks.push([0, Lc(-0.25, 2.1, 0.2).lerp(Lc(-0.3, 1.75, 0.32), kh), V3(0.3, -1, -0.3), 1]); if (kh < 1) iks.push([1, Lc(0.25, 2.1, 0.2), V3(-0.3, -1, -0.3), 1 - kh]);
        if (ts > T_PIN - 0.15 && ts < T_PINOUT + 0.1) { const kr = smooth(seg(ts, T_PIN - 0.15, T_PIN)); const ringW = Lc(-0.3, 1.75 - 0.42, 0.32); const pull = smooth(seg(ts, T_PIN + 0.02, T_PINOUT)); iks.push([1, ringW.clone().lerp(Lc(0.3, 1.6, 0.5), pull), V3(-0.3, -1, -0.3), kr * (1 - smooth(seg(ts, T_PINOUT, T_PINOUT + 0.15)))]); H.ring = ts > T_PIN; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
        if (ts > T_PINOUT) f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      } else { H.sg = ts < T_REL; const kw = smooth(seg(ts, T_WIND, 17.8)), kr = easeOut(seg(ts, 17.82, T_REL + 0.03)), kf = smooth(seg(ts, T_REL + 0.03, 18.35));
        const WIND = { armR: [2.95, 0.3, 0], elbowR: 2.0, armL: [1.4, 0.3, 0], elbowL: 0.3, spine: [-0.2, 0, 0.06], head: [0.1, 0, 0] }, REL = { armR: [1.5, 0.2, 0], elbowR: 0.15, armL: [0.3, 0.35, 0], elbowL: 0.6, spine: [0.35, 0, -0.06] }, FOL = { armR: [0.75, 0.15, 0], elbowR: 0.4, armL: [0.4, 0.3, 0], elbowL: 0.7, spine: [0.2, 0, 0] };
        p = mixPose(mixPose(mixPose({ ...STAND, armL: [0.4, 0.3, 0], elbowL: 0.8 }, WIND, kw), REL, kr), FOL, kf); iks.push([0, Lc(-0.3, 1.75, 0.32), V3(0.3, -1, -0.3), 1 - kw]);
        f = ts < T_REL + 0.2 ? { eyes: 'squeeze', mouth: 'scream', brow: 'angry' } : { eyes: 'open', mouth: 'grin', brow: 'angry' };
        if (ts > 18.4) { p = { armR: [0.6, 0.35, 0], elbowR: 1.9, armL: [0.6, 0.35, 0], elbowL: 1.9, spine: [0.1, 0, 0] }; }
      }
    } else if (ts < T_CMP) { // celebrate
      pos = HOOK; ry = RY_T; const j = Math.abs(Math.sin(ts * 7)); p = { armR: [2.8, 0.45, 0], elbowR: 0.3, armL: [2.8, 0.45, 0], elbowL: 0.3, hipY: -j * 0.05, kneeR: j * 0.2, kneeL: j * 0.2 }; f = { eyes: 'happy', mouth: 'grin', brow: null }; blinkOK = false;
    } else if (ts < T_SUB) { // comparison: holds a new supergrenade up
      const k = smooth(seg(ts, T_CMP, T_CMP + 0.3)); pos = CMP; ry = 0.3; H.sg = true; p = { ...STAND, armL: [-0.15, 0.55, 0.3], elbowL: 1.7, head: [0, 0.15, 0] }; iks.push([0, Lc(-0.34, 1.78, 0.16), V3(0.5, -1, -0.4), 1]); f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > T_EQ) f = { eyes: 'happy', mouth: 'grin', brow: null };
    } else { // thumbs up
      pos = V3(0.15, FY, -0.85); ry = 0.15; const k = smooth(seg(ts, T_SUB, T_SUB + 0.3)); p = mixPose(STAND, { armR: [1.05, 0.65, 0], elbowR: 1.25, armL: [0.2, 0.15, 0], head: [0.0, 0, 0.12] }, k);
      f = { eyes: ts > 28.6 && ts < 29.1 ? 'happy' : 'open', mouth: 'grin', brow: null };
      if (ts > 29.5) { const k2 = smooth(seg(ts, 29.5, 29.8)); p = mixPose(p, SALUTE, k2); f = { eyes: 'open', mouth: 'smile', brow: 'flat' }; }
    }
    if (blinkOK && f.eyes === 'open' && blink(ts, 0.3)) f = { ...f, eyes: 'closed' };
    place(hero, pos.x, pos.y, pos.z, ry); hero.pose(p); hero.setFace(f); hero.group.updateMatrixWorld(true);
    return { H, iks };
  }
  function comradeUpdate(ts) {
    comrade.group.visible = ts > T_SEP0 - 0.3 && ts < T_SEP1 + 0.05;
    if (!comrade.group.visible) return;
    const k = smooth(seg(ts, T_SEP0 - 0.3, T_SEP0 + 0.2)); place(comrade, lerp(-3.0, -1.15, k), FY, -0.85, lerp(Math.PI / 2, 0.25, smooth(seg(ts, T_SEP0, T_SEP0 + 0.4))));
    let p = k < 1 ? walkPose(ts * 9, 0.45) : { ...STAND }; const ks = smooth(seg(ts, 6.3, 6.55)) * (1 - smooth(seg(ts, 8.15, 8.4))); p = mixPose(p, SALUTE, ks);
    let f = { eyes: 'open', mouth: 'smile', brow: 'flat' }; if (blink(ts, 1.7)) f.eyes = 'closed'; comrade.pose(p); comrade.setFace(f);
  }

  // supergrenade assembly state
  function sgParts(ts) {
    const pk = easeOutBack(seg(ts, T_KNEAD, T_KNEAD + 0.6), 1.6); const full = ts > T_CMP - 0.1; putty.visible = ts > T_KNEAD || full;
    putty.scale.set(1.0, 0.95, 1.0).multiplyScalar(full ? 1 : lerp(0.4, 1, pk) * (1 + (ts > T_KNEAD && ts < 12.0 ? Math.sin(ts * 22) * 0.03 : 0)));
    c2.visible = ts > T_G2 || full; c4.visible = ts > T_G4 || full; c3.visible = ts > T_G3 || full;
    pull.visible = ts < T_PIN + 0.05 || full;
  }

  const ret = {
    render(t) {
      const ts = stateT(t); const sep = sepiaK(ts);
      // ---- tanks ----
      const z1 = tank1Z(ts); const idle = ts > 3.4 && ts < T_BOOM ? Math.sin(ts * 30) * 0.004 : 0;
      tank1.position.set(T1X, idle, z1); const burn1 = smooth(seg(ts, T_BOOM, T_BOOM + 0.6)); tankUpdate(tank1, z1 + 26, burn1);
      { const U = TU; const yaw = ts < 3.7 ? 0 : ts < T_BOOM ? smooth(seg(ts, 3.7, 4.4)) * 0.12 + Math.sin(ts * 0.7) * 0.05 * seg(ts, 4.4, 6) : 0.1;
        const tau = clamp(ts - T_BOOM, 0, 1.5); const fly = ts > T_BOOM; U.turret.position.copy(U.turretHome).add(fly ? V3(-1.1 * tau, 6.5 * tau - 4.9 * tau * tau, -1.3 * tau) : V3(0, 0, 0));
        U.turret.rotation.set(fly ? 1.2 * tau : 0, yaw, fly ? 2.4 * tau : 0); U.gun.rotation.z = ts < T_BOOM ? -0.03 * smooth(seg(ts, 3.7, 4.4)) : -0.25; }
      const z2 = lerp(-20.5, -18.5, smooth(seg(ts, 0, 22))); tank2.position.set(T2P.x, 0, z2); const burn2 = smooth(seg(ts, T_BOOM2, T_BOOM2 + 0.6)); tankUpdate(tank2, z2 + 20.5, burn2);
      { const tau = clamp(ts - T_BOOM2, 0, 0.55); const fly = ts > T_BOOM2; TU2.turret.position.copy(TU2.turretHome).add(fly ? V3(0, 2.4 * tau - 4.9 * tau * tau * (tau > 0.49 ? 1 : 1), 0).max(V3(-9, 0.0, -9)) : V3(0, 0, 0)); TU2.turret.rotation.set(fly ? 0.12 * seg(ts, T_BOOM2, T_BOOM2 + 0.5) : 0, ts < T_HEAVY ? 0 : -0.05, fly ? -0.08 * seg(ts, T_BOOM2, T_BOOM2 + 0.5) : 0); TU2.gun.rotation.z = fly ? -0.2 : 0; }
      cannon.visible = ts > T_CANNON - 0.02; { const k = easeOutBack(seg(ts, T_CANNON, T_CANNON + 0.35), 2.2); cannon.scale.setScalar(Math.max(0.01, k)); const rc = ts > T_FIRE ? Math.exp(-(ts - T_FIRE) * 6) * Math.min(1, (ts - T_FIRE) * 30) : 0; cannon.userData.recoil.position.z = 0.1 - rc * 0.35; }
      // ---- characters ----
      const { H, iks } = heroUpdate(ts); comradeUpdate(ts);
      // supergrenade world transform (before IK targets that read it)
      sgParts(ts); SG.visible = true; SG.rotation.set(0, 0, 0); SG.scale.setScalar(SGS);
      if (ts < T_PICK + 0.25) { SG.position.copy(LY); SG.rotation.set(0, 0.15, Math.PI / 2); } else if (ts > T_PUTTY - 0.02 && ts < T_SUPER) SG.position.copy(W0);
      if (H.sgFree) { // lifted with both hands
        const k = smooth(seg(ts, T_SUPER + 0.15, 14.75)); const top = local(hero, 0, 2.12, 0.25); SG.position.copy(W0).lerp(top, k); SG.position.y += k > 0.99 ? Math.sin(ts * 5) * 0.025 : 0; SG.rotation.y = ts * 1.2 * k;
        const side = V3(Math.cos(hero.group.rotation.y), 0, -Math.sin(hero.group.rotation.y)); for (const [i, s] of [[0, -1], [1, 1]]) { const it = iks.find((q) => q[0] === i); it[1] = SG.position.clone().addScaledVector(side, s * 0.03).add(V3(0, s < 0 ? -0.07 : 0.05, 0)); }
      }
      for (const [i, tg, pole, k] of iks) ik(hero, i, tg, pole, k);
      const gR = grip(hero, 0), gL = grip(hero, 1);
      if (H.sg) { SG.position.copy(gR); if (ts > T_TURN) SG.rotation.set(0, hero.group.rotation.y, 0); else if (ts < T_PUTTY) SG.rotation.set(0, 0.15 * (1 - smooth(seg(ts, 8.8, 9.2))), Math.PI / 2 * (1 - smooth(seg(ts, 8.8, 9.2)))); }
      // thrown supergrenade
      if (!H.sg && ts >= T_REL && ts < T_BOOM + 0.02) {
        if (!ret.fl) { const P0 = ret.relPos || gR.clone(); ret.fl = ballistic(P0, V3(1.18, 1.42, -9.25), T_STICK - T_REL); }
        if (ts < T_STICK) { SG.position.copy(ret.fl(ts - T_REL)); SG.rotation.set(ts * 9, ts * 4, 0); } else { SG.position.set(1.18, 1.46, -9.25); SG.rotation.set(0, 0.6, 1.42); } }
      if ((ts >= T_BOOM && ts < T_CMP - 0.1) || ts > T_SUB) SG.visible = false;
      // second supergrenade (heavy tank)
      { const P1b = V3(T2P.x - 0.1, 1.85, z2 + 1.35); SG2.visible = ts > T_REL2 && ts < T_BOOM2; if (SG2.visible) { const fl = ballistic(V3(-3.5, 2.2, -10.5), P1b, T_STICK2 - T_REL2); if (ts < T_STICK2) { SG2.position.copy(fl(ts - T_REL2)); SG2.rotation.set(ts * 8, ts * 3, 0); } else { SG2.position.copy(P1b); SG2.rotation.set(0, 0.4, 1.42); } } ret.P1b = P1b; }
      // free objects: hook grenade, spare grenades, putty block, ring
      g0.visible = ts < T_EXP0 + 0.02;
      if (H.g0) { g0.position.copy(gR); g0.rotation.set(0, 0, 0); }
      else { const P0 = ret.rel0 || gR.clone(); const PH = V3(T1X + 0.05, 1.0, tank1Z(T_HIT0) + 2.12); if (ts < T_HIT0) { g0.position.copy(ballistic(P0, PH, T_HIT0 - T_REL0)(ts - T_REL0)); g0.rotation.set(ts * 10, 0, ts * 6); }
        else if (ts < T_LAND0) { g0.position.copy(ballistic(PH, V3(T1X + 0.45, 0.08, PH.z + 1.3), T_LAND0 - T_HIT0)(ts - T_HIT0)); g0.rotation.set(-ts * 14, 0, ts * 5); }
        else { const u = seg(ts, T_LAND0, T_EXP0); g0.position.set(T1X + 0.45 + u * 0.12, 0.08, PH.z + 1.3 + u * 0.15); g0.rotation.set(-u * 3, 0, Math.PI / 2); } }
      g2.visible = ts < T_G2; g3.visible = ts < T_G3; g4.visible = ts < T_G4;
      if (H.g4) { g4.position.copy(gR); g4.rotation.set(0, ATT[1].ry, 0); } else { g4.position.copy(G4R); g4.rotation.set(0.0, 1.2, Math.PI / 2); }
      if (H.g2) { g2.position.copy(gR); g2.rotation.set(0, ATT[0].ry, 0); } else { g2.position.copy(G2R); g2.rotation.set(0.0, 0.4, Math.PI / 2); }
      if (H.g3) { g3.position.copy(gR); g3.rotation.set(0, ATT[2].ry, 0); } else { g3.position.copy(G3R); g3.rotation.set(0.0, -0.3, Math.PI / 2); }
      pblock.visible = ts < T_KNEAD; if (H.pb) { pblock.position.copy(gR).add(V3(0, -0.01, 0)); pblock.rotation.set(0, hero.group.rotation.y, 0.3); } else { pblock.position.copy(PBR); pblock.rotation.set(0, 0.5, 0); }
      ringFree.visible = ts > T_PIN + 0.05 && ts < T_CMP - 0.1;
      if (ringFree.visible) { if (ts < T_PINOUT + 0.1) { ringFree.position.copy(gL).add(V3(0, 0.045, 0)); ringFree.rotation.set(0, hero.group.rotation.y, 0); } else { const fl = ballistic(ret.ring0, V3(-0.4, TFL + 0.03, -0.45), 0.55); const tau = ts - T_PINOUT - 0.1; ringFree.position.copy(tau < 0.55 ? fl(tau) : V3(-0.4, TFL + 0.03, -0.45)); ringFree.rotation.set(Math.min(tau, 0.55) * 14, 0, tau < 0.55 ? tau * 9 : Math.PI / 2); } }
      spareG.forEach((g) => (g.visible = false));

      // ---- particles ----
      { let ns = 0, nf = 0; const S = (pos, sc, col, op) => { if (ns >= smoke.length) return; const s = smoke[ns++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; s.material.rotation = hash(ns) * 6; };
        const F = (pos, sc, op, col = 0xffffff) => { if (nf >= fire.length) return; const s = fire[nf++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.opacity = op; s.material.color.setHex(col); };
        const explode = (c, t0, size, n, dusty) => { const tau = ts - t0; if (tau < 0 || tau > 3.2) return;
          if (tau < 0.35) F(c, size * (2.5 + tau * 8), 1 - tau / 0.35);
          for (let i = 0; i < n; i++) { const a = hash(i) * 6.283, e = hash(i + 7) * 1.2 + 0.15; const dir = V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); const r = size * (0.25 + 1.1 * easeOut(clamp(tau / 0.55)) + tau * 0.25) * (0.7 + hash(i + 3) * 0.5);
            const p = c.clone().addScaledVector(dir, r); p.y += tau * tau * size * 0.35 + tau * size * 0.3; const fireK = 1 - smooth(seg(tau, 0.08, 0.45));
            const col = new THREE.Color(dusty ? 0x9a8a72 : 0x3a3634).lerp(new THREE.Color(dusty ? 0xd8c8a8 : 0x6a6560), clamp(tau / 2.5));
            S(p, size * (0.6 + tau * 0.8) * (0.8 + hash(i + 11) * 0.5), col.getHex(), clamp(1.2 - tau / 3.0) * 0.95);
            if (fireK > 0.02 && i % 2 === 0) F(p, size * (0.7 + hash(i) * 0.4), fireK * 0.9, 0xffc070); } };
        explode(V3(T1X + 0.6, 0.2, tank1Z(T_HIT0) + 2.45), T_EXP0, 0.55, 14, true);
        explode(V3(1.1, 1.6, -9.6), T_BOOM, 1.6, 24, false);
        explode(ret.P1b.clone().add(V3(0, 0.2, 0)), T_BOOM2, 1.8, 24, false);
        // cannon muzzle
        if (ts > T_FIRE && ts < T_FIRE + 2.2) { cannon.updateMatrixWorld(true); const mz = cannon.userData.recoil.localToWorld(cannon.userData.muzzle.clone()); const tau = ts - T_FIRE; const fwd = V3(Math.sin(cannon.rotation.y), 0, Math.cos(cannon.rotation.y));
          if (tau < 0.18) { F(mz.clone().addScaledVector(fwd, 0.3), 1.6 - tau * 4, 1 - tau / 0.18); F(mz.clone().addScaledVector(fwd, 0.7), 1.0, 1 - tau / 0.18); }
          for (let i = 0; i < 10; i++) { const u = tau; const sp = mz.clone().addScaledVector(fwd, 0.4 + easeOut(clamp(u / 0.6)) * (0.6 + hash(i) * 1.6)).add(V3((hash(i + 3) - 0.5) * u * 1.2, u * 0.5 + hash(i + 5) * 0.3 * u, 0)); S(sp, 0.35 + u * 0.9, 0xd8d4cc, clamp(1 - u / 2.2) * 0.85); } }
        // wreck smoke columns + fire
        const wreck = (c, t0, sz) => { const k = clamp((ts - t0 - 0.6) / 0.8); if (k <= 0) return; for (let i = 0; i < 9; i++) { const u = ((ts - t0) * 0.28 + i / 9) % 1; S(c.clone().add(V3(Math.sin(u * 5 + i) * 0.3 + u * 1.2, u * 6 * sz, -u * 0.8)), (0.6 + u * 2.4) * sz, new THREE.Color(0x2e2c2a).lerp(new THREE.Color(0x8a8682), u).getHex(), k * 0.8 * (1 - u)); }
          for (let i = 0; i < 6; i++) { const fl = 0.75 + 0.25 * Math.sin(ts * 23 + i * 2.1); F(c.clone().add(V3((hash(i) - 0.5) * 1.2 * sz, 0.1 + hash(i + 1) * 0.3, (hash(i + 2) - 0.5) * 1.6 * sz)), (0.45 + hash(i) * 0.35) * sz * fl, k * 0.85, 0xffa040); } };
        wreck(V3(T1X, 1.4, -10.4), T_BOOM, 1); wreck(V3(T2P.x, 1.7, z2), T_BOOM2, 1.15);
        // putty squish crumbs / sparkle stars when the supergrenade is done
        for (let i = ns; i < smoke.length; i++) smoke[i].visible = false; for (let i = nf; i < fire.length; i++) fire[i].visible = false; }
      // debris
      { let n = 0; const burst = (c, t0, cnt, sp) => { const tau = ts - t0; if (tau < 0 || tau > 2.2) return; for (let i = 0; i < cnt; i++) { const a = hash(i * 3) * 6.283, v = sp * (0.5 + hash(i * 5)), vy = sp * (0.8 + hash(i * 7) * 1.4); const y = Math.max(0.04, c.y + vy * tau - 4.9 * tau * tau); const tt2 = y <= 0.041 ? 0 : 1; m4.compose(V3(c.x + Math.cos(a) * v * tau, y, c.z + Math.sin(a) * v * tau), qq.setFromEuler(new THREE.Euler(tau * 9 * tt2 + i, tau * 6 * tt2, 0)), V3(1, 1, 1).multiplyScalar(0.6 + hash(i) * 1.2)); if (n < 90) debris.setMatrixAt(n++, m4); } };
        burst(V3(T1X + 0.6, 0.2, tank1Z(T_HIT0) + 2.45), T_EXP0, 14, 2.0); burst(V3(1.1, 1.5, -9.6), T_BOOM, 40, 4.5); burst(ret.P1b, T_BOOM2, 36, 4.5);
        debris.count = n; debris.instanceMatrix.needsUpdate = true; debris.visible = n > 0; }
      // sparks: bounce + fuse
      { let n = 0; if (ts > T_HIT0 && ts < T_HIT0 + 0.35) { const u = seg(ts, T_HIT0, T_HIT0 + 0.35); const c = V3(T1X + 0.05, 1.0, tank1Z(T_HIT0) + 2.15); for (let i = 0; i < 24; i++) { const a = i * 2.39; m4.compose(c.clone().add(V3(Math.cos(a) * u * 0.8, Math.sin(a) * u * 0.6 + 0.2 * u, Math.abs(Math.sin(a * 1.3)) * u * 0.6)), qq.identity(), V3(1, 1, 1).multiplyScalar(1.4 * (1 - u))); sparks.setMatrixAt(n++, m4); } }
        if (ts > T_STICK - 0.4 && ts < T_BOOM) { SG.updateMatrixWorld(true); const c = SG.localToWorld(V3(0, -STICK.half - 0.03, 0)); for (let i = 0; i < 16; i++) { const u = ((ts * 3 + hash(i)) % 1); m4.compose(c.clone().add(V3((hash(i) - 0.5) * u * 0.4, u * 0.25, (hash(i + 4) - 0.5) * u * 0.4)), qq.identity(), V3(1, 1, 1).multiplyScalar(1.2 * (1 - u))); if (n < 40) sparks.setMatrixAt(n++, m4); } }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      // shock ring + scorch + boom light
      { const sh = (c, t0, R) => { const u = seg(ts, t0, t0 + 0.5); if (u <= 0 || u >= 1) return false; shock.position.set(c.x, 0.05, c.z); shock.scale.setScalar(0.3 + u * R); shock.material.opacity = 0.7 * (1 - u); return true; };
        shock.visible = sh(V3(1.1, 0, -9.6), T_BOOM, 9) || sh(V3(T2P.x, 0, z2), T_BOOM2, 10);
        scorch[0].visible = ts > T_BOOM + 0.1; scorch[0].position.set(T1X + 0.6, 0.02, -8.4); scorch[0].scale.setScalar(1.6); scorch[1].visible = ts > T_BOOM2 + 0.1; scorch[1].position.set(T2P.x, 0.02, z2 + 2.4); scorch[1].scale.setScalar(1.8);
        const bl = (t0, a) => (ts > t0 && ts < t0 + 0.8 ? Math.exp(-(ts - t0) * 6) * a : 0); boomL.intensity = bl(T_BOOM, 260) + bl(T_BOOM2, 260) + bl(T_EXP0, 40) + bl(T_FIRE, 60);
        boomL.position.copy(ts > T_FIRE ? V3(-1.6, 1.0, -4.5) : ts > T_BOOM2 ? V3(T2P.x, 2.5, z2 + 1) : ts > T_BOOM ? V3(1.1, 2.0, -9.0) : V3(T1X + 0.6, 0.6, -7.5));
        // wreck fire light flicker
        if (ts > T_BOOM + 0.5 && boomL.intensity < 3) { boomL.intensity = 3 + Math.sin(ts * 21) * 1.2; boomL.position.set(T1X, 1.6, -9.5); } }
      // ---- grade ----
      grade.uniforms.time.value = t; grade.uniforms.sepia.value = sep;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_BOOM + 0.02, 0.12, 0.55) + fl(T_BOOM2 + 0.02, 0.12, 0.45) + fl(T_EXP0 + 0.02, 0.08, 0.2) + fl(T_HIT0, 0.06, 0.15) + fl(T_FIRE + 0.02, 0.08, 0.25) + fl(15.48, 0.12, 0.25);
      grade.uniforms.flashCol.value.set(1, 0.97, 0.86);
      bloom.strength = 0.35 + (ts > T_BOOM && ts < T_BOOM + 1.2 ? 0.25 : 0);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.06 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t < 1.0 ? Math.sin(t * 11) * 0.012 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shk = (t0, amp, dec = 7) => (ts > t0 && ts < t0 + 0.9 ? wobble(ts, t0, 9, dec) * amp : 0);
      const shake = shk(T_BOOM, 0.12, 5) + shk(T_BOOM2, 0.1, 5) + shk(T_EXP0, 0.025) + shk(T_FIRE, 0.04) + (ts < 1.0 ? Math.sin(ts * 37) * 0.01 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      SG.updateMatrixWorld(true); const ballW = SG.localToWorld(V3(0, STICK.ballY, 0)), pullW = SG.localToWorld(V3(0, -STICK.half - 0.07, 0));
      hud.draw(t, cam, { ballW, pullW, ts, hero, comrade, tank1, tank2, SG, cannon, z2, sep, P1b: ret.P1b });
    },
  };
  // release points (pose the hero at the release frames once)
  { heroUpdate(T_REL0 - 0.001); ret.rel0 = grip(hero, 0).clone(); const r = heroUpdate(T_REL - 0.001); for (const [i, tg, pole, k] of r.iks) ik(hero, i, tg, pole, k); ret.relPos = grip(hero, 0).clone().add(V3(0, 0.02, 0)); const r2 = heroUpdate(T_PINOUT + 0.099); for (const [i, tg, pole, k] of r2.iks) ik(hero, i, tg, pole, k); ret.ring0 = grip(hero, 1).clone(); }
  return ret;
}
