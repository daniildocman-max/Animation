// «Как работает мина» — cutaway / x-ray explainer, smooth 3D characters, 9:16, 30 fps.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, canvasTex, rng } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const RoundedBoxGeom = (w, h, d) => new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.3);
import { MineHUD } from './mine_hud.js';

export const DURATION = 34.6;
const DBG = new URLSearchParams(location.search).get('cam')?.split(',').map(Number); // debug close-up camera
// new voice-over (v2): voice time -> animation time, piecewise-linear through matching words
const TMAP = [[0, 0], [1.26, 1.26], [2.56, 2.76], [4.92, 4.9], [5.4, 5.44], [6.36, 6.24], [7.4, 7.06], [8.3, 7.74], [8.86, 8.38], [9.96, 9.32], [11.2, 10.52], [12.02, 11.3], [13.28, 12.32], [13.84, 13.02], [15.96, 15.08], [18.1, 16.94], [18.78, 17.8], [19.52, 18.56], [20.8, 19.64], [21.96, 20.96], [23.52, 22.78], [24.02, 23.18], [26.42, 25.94], [27.94, 27.4], [29.2, 28.58], [30.04, 29.32], [31.78, 30.78], [34.6, 33.6]];
const warp = (tv) => { if (tv <= 0) return tv; for (let i = 1; i < TMAP.length; i++) if (tv <= TMAP[i][0]) { const [a0, b0] = TMAP[i - 1], [a1, b1] = TMAP[i]; return b0 + (tv - a0) * (b1 - b0) / (a1 - a0); } return TMAP[TMAP.length - 1][1] + tv - TMAP[TMAP.length - 1][0]; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const MA = 0.0;   // pressure mine (x)
const MS = 16.0;  // bouncing mine (x)
const HZ = -0.26; // hero depth
const STEP_T = 4.55;   // foot lands on the pressure mine
const BOOM_A = 8.22;   // x-ray ends with a flash
const BOOM_B = 12.3;   // "reality" detonation
const LAUNCH = 23.25;  // propelling charge fires
const BURST = 28.62;   // main charge in the air
const JUMP_H = 1.5;
const RING_R = 7.0;

const sm = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...extra });
const metal = (color, r = 0.35) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0.7 });

// ---------- cutaway primitives (back half + flat section face on z = 0) ----------
const SEG = 40;
function halfSolid(r0, r1, h, mat, secCol) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, SEG, 1, false, Math.PI / 2, Math.PI), mat); c.castShadow = true; c.receiveShadow = true; g.add(c);
  const sh = new THREE.Shape([new THREE.Vector2(-r1, -h / 2), new THREE.Vector2(r1, -h / 2), new THREE.Vector2(r0, h / 2), new THREE.Vector2(-r0, h / 2)]);
  const f = new THREE.Mesh(new THREE.ShapeGeometry(sh), sm(secCol, { side: THREE.DoubleSide })); f.receiveShadow = true; g.add(f);
  return g;
}
function halfTube(rO, rI, h, mat, secCol, { top = true, bottom = true } = {}) {
  const g = new THREE.Group();
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rO, rO, h, SEG, 1, true, Math.PI / 2, Math.PI), mat); o.castShadow = true; g.add(o);
  const inMat = mat.clone(); inMat.side = THREE.BackSide; inMat.color = mat.color.clone().multiplyScalar(0.7);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(rI, rI, h, SEG, 1, true, Math.PI / 2, Math.PI), inMat));
  const secM = sm(secCol, { side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(rO - rI, h), secM); f.position.x = s * (rO + rI) / 2; g.add(f); }
  const ringG = new THREE.RingGeometry(rI, rO, SEG, 1, Math.PI, Math.PI); ringG.rotateX(Math.PI / 2);
  if (top) { const r = new THREE.Mesh(ringG, mat); r.position.y = h / 2; r.material = mat.clone(); r.material.side = THREE.DoubleSide; g.add(r); }
  if (bottom) { const b = halfSolid(rO, rO, 0.012, mat, secCol); b.position.y = -h / 2 + 0.006; g.add(b); }
  return g;
}
function helix(r, h, turns, tube, mat) {
  const pts = []; for (let i = 0; i <= turns * 24; i++) { const a = i / 24 * Math.PI * 2; pts.push(V3(Math.cos(a) * r, -h / 2 + h * i / (turns * 24), Math.sin(a) * r)); }
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, tube, 6), mat);
}

// ---------- pressure mine (generic, simplified) ----------
function makePressureMine() {
  const R = 0.22, H = 0.15;
  const g = new THREE.Group();
  const body = halfTube(R, R - 0.018, H, sm(0x56653a, { roughness: 0.75 }), 0x8a9a5a); body.position.y = H / 2; g.add(body);
  const charge = halfSolid(R - 0.02, R - 0.02, 0.07, sm(0xe8b83a, { emissive: 0xff5a00, emissiveIntensity: 0 }), 0xf2c94c); charge.position.y = 0.047; g.add(charge);
  // detonator capsule
  const det = halfSolid(0.022, 0.022, 0.05, metal(0xb5652e, 0.4), 0xd9853a); det.position.y = 0.095; g.add(det);
  const detGlow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0, toneMapped: false })); detGlow.position.set(0, 0.12, 0.0); g.add(detGlow);
  // striker (moves) + spring
  const strikerG = new THREE.Group(); strikerG.position.y = 0.152; g.add(strikerG);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.06, 12), metal(0xc8ccd0)); rod.position.y = 0.0; strikerG.add(rod);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.022, 12), metal(0xd8dce0)); tip.rotation.x = Math.PI; tip.position.y = -0.04; strikerG.add(tip);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16), metal(0xc8ccd0)); head.position.y = 0.03; strikerG.add(head);
  const spring = helix(0.04, 0.05, 5, 0.004, metal(0xe0e0e0, 0.3)); spring.position.y = 0.155; g.add(spring);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.02), metal(0x9a9a9a)); latch.position.set(0.03, 0.115, -0.01); g.add(latch);
  // pressure cap (rubber), moves down
  const cap = halfSolid(R - 0.03, R - 0.01, 0.02, sm(0x2a2a26, { roughness: 0.9 }), 0x45453f); cap.position.y = H + 0.012; g.add(cap);
  return { group: g, cap, strikerG, spring, charge, det, detGlow, latch, R, H };
}

// ---------- bouncing mine (WWII "S-mine" style, simplified) ----------
function makeBouncingMine() {
  const g = new THREE.Group();
  const RO = 0.19, H = 0.42;
  const housing = halfTube(RO, RO - 0.014, H, sm(0x4f5a33, { roughness: 0.7 }), 0x8a9a5a, { top: false }); housing.position.y = -H / 2; g.add(housing);
  const prop = halfSolid(RO - 0.016, RO - 0.016, 0.035, sm(0x3a3a3a, { emissive: 0xff7a20, emissiveIntensity: 0, roughness: 0.9 }), 0x5a5a56); prop.position.y = -H + 0.03; g.add(prop);
  // delay channel (between housing and inner canister)
  const chM = sm(0x9a9a92, { emissive: 0xff8a20, emissiveIntensity: 0 });
  const channel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, H - 0.06, 8), chM); channel.position.set(RO - 0.025, -H / 2 + 0.02, -0.005); g.add(channel);
  // inner canister (jumps)
  const inner = new THREE.Group(); g.add(inner);
  const can = halfTube(0.15, 0.138, 0.31, metal(0x6f7568, 0.5), 0xa8ae9e); can.position.y = -0.2; inner.add(can);
  const core = halfSolid(0.06, 0.06, 0.24, sm(0xe8b83a, { emissive: 0xff5a00, emissiveIntensity: 0 }), 0xf2c94c); core.position.y = -0.2; inner.add(core);
  const det = halfSolid(0.016, 0.016, 0.05, metal(0xb5652e, 0.4), 0xd9853a); det.position.y = -0.06; inner.add(det);
  // steel balls (fragments) in the back half
  const ballGeo = new THREE.SphereGeometry(0.0115, 10, 8);
  const balls = new THREE.InstancedMesh(ballGeo, metal(0xb8bcc0, 0.25), 240); const m4 = new THREE.Matrix4(); let n = 0;
  for (let y = -0.33; y < -0.08 && n < 240; y += 0.024) for (let r = 0.075; r < 0.13 && n < 240; r += 0.024) for (let a = Math.PI; a <= Math.PI * 2 + 0.01 && n < 240; a += 0.024 / r) { m4.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r); balls.setMatrixAt(n++, m4); }
  balls.count = n; balls.castShadow = true; inner.add(balls);
  // fuze + prongs (stay with the inner canister top: they are pushed up with it)
  const fuze = halfSolid(0.03, 0.03, 0.09, metal(0x8a8f86, 0.45), 0xb8bcb0); fuze.position.y = 0.0; g.add(fuze);
  const igniter = halfSolid(0.013, 0.013, 0.025, sm(0xc0392b, { emissive: 0xff4010, emissiveIntensity: 0 }), 0xe0503a); igniter.position.y = -0.005; g.add(igniter);
  const prongs = new THREE.Group(); prongs.position.y = 0.045; g.add(prongs);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.4; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 8), metal(0x9a9e96)); p.position.set(Math.cos(a) * 0.012, 0.045, Math.sin(a) * 0.012 - 0.006); p.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18); prongs.add(p); const t = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), metal(0x9a9e96)); t.position.set(Math.cos(a) * 0.02, 0.09, Math.sin(a) * 0.02 - 0.006); prongs.add(t); }
  return { group: g, inner, prop, channel, chM, core, det, balls, igniter, prongs, fuze, RO, H };
}

// ---------- environment helpers ----------
function worldBox(x0, x1, y0, y1, z0, z1, mat, scale = 2.0, colorFn = null) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv; const cols = colorFn ? new Float32Array(p.count * 3) : null;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i));
    if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
    if (cols) { const c = colorFn(x, y, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; } }
  if (cols) g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m;
}
function soilTex(base, seed) {
  return canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed);
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? '#4a3020' : '#b08058'; g.globalAlpha = 0.06 + r() * 0.12; const s = 2 + r() * 7; g.fillRect(r() * w, r() * h, s, s * (0.5 + r())); }
    for (let i = 0; i < 24; i++) { const x = r() * w, y = r() * h, rr = 5 + r() * 11; g.globalAlpha = 1; g.fillStyle = ['#8d7a66', '#6f6252', '#a39280'][i % 3]; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 0.45; g.strokeStyle = '#3b2616'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 50; y += 10 + r() * 25; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1; });
}
function makeSky() {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xe8eedc) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.7)),1.0); }' });
  return new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
}
function makeTree(seed, h = 4, col = 0x4f8a3a) {
  const g = new THREE.Group(); const r = rng(seed);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * h / 4, 0.2 * h / 4, h * 0.6, 10), sm(0x5b3b24)); tr.position.y = h * 0.3; tr.castShadow = true; g.add(tr);
  for (let i = 0; i < 4; i++) { const s = h * (0.25 + r() * 0.12); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), sm(new THREE.Color(col).offsetHSL(0, 0, (r() - 0.5) * 0.08), { flatShading: true })); b.position.set((r() - 0.5) * h * 0.3, h * (0.62 + r() * 0.25), (r() - 0.5) * h * 0.2); b.castShadow = true; g.add(b); }
  return g;
}

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.26 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 },
    flash: { value: 0 }, xray: { value: 0 }, sepia: { value: 0 }, scan: { value: -1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, xray, sepia, scan; uniform vec2 res; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5;
      // x-ray: luminance -> cyan/blue film
      vec3 xr = vec3(0.02,0.1,0.22) + vec3(0.55,0.85,1.0)*pow(clamp(l*1.25,0.0,1.0),1.3)*1.25; xr += 0.03*sin(vUv.y*res.y*0.8);
      c = mix(c, xr, xray);
      vec3 sp = vec3(l*1.08, l*0.92, l*0.7); c = mix(c, sp, sepia); c += (h(vUv*res)-0.5)*(grain + sepia*0.08);
      if (scan >= 0.0) { float d = abs(vUv.y - scan); c += vec3(0.3,0.8,1.0) * exp(-d*90.0) * 0.9; }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette-sepia*0.25, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0))));
      c = mix(c, vec3(1.0,0.97,0.9), flash); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera ----------
const CK = [
  [0.0, [MA - 0.55, 0.12, 1.45], [MA, -0.05, -0.05], 40],
  [1.55, [MA + 0.3, 0.1, 1.35], [MA, -0.06, -0.05], 40],
  [2.35, [MA - 1.4, 1.3, 8.9], [MA - 1.4, 0.85, HZ], 40, 'whip'],
  [4.35, [MA - 0.6, 1.1, 6.6], [MA - 0.6, 0.8, HZ], 40],
  [4.55, [MA - 0.5, 1.0, 6.0], [MA - 0.5, 0.75, HZ], 40],
  [5.25, [MA, 0.02, 1.25], [MA, -0.07, -0.05], 40],
  [6.7, [MA + 0.04, 0.0, 1.1], [MA, -0.07, -0.05], 40],
  [7.3, [MA - 0.1, 0.42, 2.9], [MA - 0.08, 0.32, -0.1], 40],
  [8.25, [MA - 0.08, 0.42, 2.7], [MA - 0.08, 0.32, -0.1], 40],
  [8.7, [MA - 0.35, 1.25, 5.6], [MA - 0.35, 0.85, HZ], 40, 'whip'],
  [10.4, [MA - 0.35, 1.15, 4.9], [MA - 0.35, 0.8, HZ], 40],
  [11.2, [MA - 0.35, 1.15, 4.9], [MA - 0.35, 0.8, HZ], 40],
  [11.6, [MA - 0.3, 1.2, 5.6], [MA - 0.3, 0.85, HZ], 40],
  [12.55, [MA - 0.3, 1.25, 6.2], [MA - 0.3, 0.85, HZ], 40],
  [13.3, [MS - 0.4, 0.75, 4.4], [MS, 0.0, -0.1], 40, 'whip'],
  [15.0, [MS - 0.25, 0.45, 3.5], [MS, -0.12, -0.08], 40],
  [16.9, [MS + 0.3, 0.35, 3.0], [MS, -0.14, -0.06], 40],
  [17.8, [MS + 0.05, 0.0, 1.55], [MS, -0.16, -0.04], 40],
  [20.9, [MS, -0.02, 1.45], [MS, -0.17, -0.04], 40],
  [22.6, [MS + 0.02, -0.38, 1.35], [MS + 0.02, -0.46, -0.04], 40],
  [23.25, [MS + 0.02, -0.36, 1.4], [MS + 0.02, -0.44, -0.04], 40],
  [24.3, [MS + 0.1, 0.95, 4.4], [MS + 0.1, 0.85, -0.1], 40],
  [25.9, [MS + 0.25, 1.0, 4.0], [MS + 0.1, 0.9, -0.1], 40],
  [27.0, [MS, 1.62, 1.9], [MS, 1.56, -0.05], 40],
  [28.55, [MS, 1.6, 1.75], [MS, 1.56, -0.05], 40],
  [30.0, [MS, 9.0, 15.5], [MS, 0.4, -5.6], 42],
  [33.6, [MS, 9.6, 16.4], [MS, 0.4, -5.6], 42],
];
function camAt(t) {
  if (t <= CK[0][0]) return CK[0];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}

export async function init(renderer, W, H, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xe8eedc, 40, 160);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.02, 2000); const camPrev = cam.clone(); scene.add(cam);
  scene.add(makeSky());
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.3); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.7); sun.position.set(-8, 14, 13); sun.target.position.set(4, -1, -3); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 26, top: 14, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.6); fill.position.set(10, 4, 20); scene.add(fill);
  const closeLight = new THREE.PointLight(0xfff4e0, 0, 3, 1.5); scene.add(closeLight); // soft fill for close-ups of the cutaways
  const boomLight = new THREE.PointLight(0xffb050, 0, 25, 1.4); scene.add(boomLight);

  // ---------- ground slab with notches for the mines ----------
  const soilM = new THREE.MeshStandardMaterial({ map: soilTex('#b98250', 3), vertexColors: true, roughness: 0.95 });
  const depthCol = (x, y) => { const k = clamp(-y / 6); const c = new THREE.Color().lerpColors(new THREE.Color(0xffd6ae), new THREE.Color(0xa86a44), k); if (y > -0.3) c.lerp(new THREE.Color(0x8a5a3a), clamp((y + 0.3) / 0.3) * 0.5); return c; };
  const X0 = -14, X1 = 34, Y0 = -16, ZB = -0.5;
  const H2 = [{ x0: MA - 0.255, x1: MA + 0.255, y0: -0.2, y1: 0.01 }, { x0: MS - 0.215, x1: MS + 0.215, y0: -0.45, y1: 0.01 }];
  const xs = [X0, X1, ...H2.flatMap((h) => [h.x0, h.x1])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1]; if (b - a < 1e-4) continue; const mx = (a + b) / 2;
    const hs = H2.filter((h) => h.x0 <= mx && h.x1 >= mx); let y = Y0;
    const LV = [-12, -8, -5, -3, -1.5, -0.8, -0.45];
    const col = (y0, y1) => { let yy = y0; for (const l of LV.filter((l) => l > y0 && l < y1).concat([y1])) { scene.add(worldBox(a, b, yy, l, ZB, 0, soilM, 2.2, depthCol)); yy = l; } };
    for (const h of hs) { if (h.y0 > y) col(y, h.y0); y = h.y1; }
    if (y < 0) col(y, 0); }
  scene.add(worldBox(X0, X1, Y0, 0, -45, ZB, soilM, 2.2, (x, y) => depthCol(x, y).multiplyScalar(0.7)));
  // pressure mine is buried 0.17 deep in its own pocket below the shallow notch
  const dark = (x, y) => depthCol(x, y).multiplyScalar(0.72);
  scene.add(worldBox(MA - 0.255, MA + 0.255, -0.2, -0.08, ZB, -0.235, soilM, 2.2, dark));
  scene.add(worldBox(MS - 0.215, MS + 0.215, -0.45, -0.08, ZB, -0.2, soilM, 2.2, dark));
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7a9a48'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? '#8aae55' : '#5f8236'; g.fillRect(r() * w, r() * h, 3, 6); } });
  const grassM = new THREE.MeshStandardMaterial({ map: grassT, roughness: 0.95 });
  const skin = (x0, x1, z0, z1) => { const b = worldBox(x0, x1, -0.08, 0.012, z0, z1, grassM, 2.5); b.castShadow = false; scene.add(b); };
  skin(X0, MA - 0.255, ZB, 0.02); skin(MA + 0.255, MS - 0.215, ZB, 0.02); skin(MS + 0.215, X1, ZB, 0.02); skin(X0, X1, -45, ZB); skin(MA - 0.255, MA + 0.255, ZB, -0.235); skin(MS - 0.215, MS + 0.215, ZB, -0.2);
  // thin earth layer over the pressure mine (camouflage) – a cutaway lip
  const lipM = new THREE.MeshStandardMaterial({ color: 0x8a6a46, roughness: 1 });
  // tufts & stones
  { const tuftM = sm(0x7aa04a, { flatShading: true }); for (let i = 0; i < 160; i++) { const x = X0 + hash(i) * (X1 - X0); if (Math.abs(x - MA) < 0.5 || Math.abs(x - MS) < 0.5) continue; const c = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14 + hash(i * 3) * 0.12, 4), tuftM); c.position.set(x, 0.07, -0.03 - hash(i * 7) * 6); scene.add(c); } }
  // far hills, forest, ruined barn
  for (let i = 0; i < 8; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(30 + hash(i) * 20, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), sm(new THREE.Color(0x8aaa60).offsetHSL(0, -0.1, (hash(i * 3) - 0.5) * 0.08))); hl.position.set(-90 + i * 30, -6, -120 - hash(i * 5) * 40); hl.scale.y = 0.35; scene.add(hl); }
  [[-9, -9, 5], [-4, -12, 6], [5, -10, 5.5], [9, -14, 6], [21, -12, 6], [26, -9, 5], [30, -15, 7]].forEach(([x, z, h], i) => { const t = makeTree(10 + i, h); t.position.set(x, 0, z); scene.add(t); });
  { const barn = new THREE.Group(); const w = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 4), sm(0x8a5038)); w.position.y = 1.5; barn.add(w); const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 3.1, 5.2, 4), sm(0x4a3a30)); roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.x = Math.PI / 4; roof.scale.set(1, 1, 0.55); roof.position.y = 3.9; barn.add(roof); const hole = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.1), sm(0x1a1410)); hole.position.set(0.8, 2.2, 2.0); barn.add(hole); barn.traverse((o) => { if (o.isMesh) o.castShadow = true; }); barn.position.set(-6, 0, -16); barn.rotation.y = 0.3; scene.add(barn); }
  // barbed wire fence + warning signs
  const postM = sm(0x6a4a2e, { flatShading: true }), wireM = metal(0x4a4a4a, 0.5);
  for (let x = -10; x <= 30; x += 2.2) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 8), postM); p.position.set(x, 0.6, -3.2); p.rotation.z = (hash(x) - 0.5) * 0.1; p.castShadow = true; scene.add(p); }
  for (const y of [0.4, 0.75, 1.05]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 40, 4), wireM); w.rotation.z = Math.PI / 2; w.position.set(10, y, -3.2); scene.add(w);
    for (let x = -10; x < 30; x += 0.5) { const b = new THREE.Mesh(new THREE.TetrahedronGeometry(0.025), wireM); b.position.set(x + hash(x * y) * 0.3, y, -3.2); scene.add(b); } }
  const sign = (txt, sub, x, z, col = '#d8382a') => { const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f2efe4'; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 18; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = col; g.textAlign = 'center'; g.font = '800 54px Mont'; g.fillText(txt, w / 2, 120); g.font = '800 30px Mont'; g.fillStyle = '#222'; g.fillText(sub, w / 2, 180); });
    const s = new THREE.Group(); const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.4, 0.07), postM); p.position.y = 0.7; s.add(p); const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.03), [postM, postM, postM, postM, new THREE.MeshStandardMaterial({ map: t }), postM]); b.position.y = 1.3; b.rotation.z = 0.06; s.add(b); s.traverse((o) => { if (o.isMesh) o.castShadow = true; }); s.position.set(x, 0, z); scene.add(s); };
  sign('МИНЫ!', 'НЕ ВХОДИТЬ', MA - 2.6, -2.6); sign('МИНЫ!', 'ОПАСНО', MS + 2.4, -2.5);

  // ---------- extra detail: grass, flowers, bushes, clouds, stones & roots in the section ----------
  {
    const inHole = (x, z) => (Math.abs(x - MA) < 0.3 && z > -0.3) || (Math.abs(x - MS) < 0.26 && z > -0.26);
    // grass blades (instanced): denser near the cut edge and around both mines
    const bladeG = new THREE.BufferGeometry();
    bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3));
    bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
    const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
    const N = 26000; const grass = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const col = new THREE.Color(); const r = rng(77); let n = 0;
    const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44, 0xa2b860];
    const CR = [[MS - 0.2, -2.3], [MA - 1.25, -1.9]];
    const place = (x, z, hMul = 1) => { if (n >= N || inHole(x, z) || z > -0.005) return; if (CR.some(([cx, cz]) => Math.abs(x - cx) < 0.62 && z > cz - 0.35 && z < cz + 1.6)) hMul *= 0.3; const h = (0.12 + r() * 0.2) * hMul; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * Math.PI * 2, (r() - 0.5) * 0.5)); m4.compose(V3(x, 0.0, z), q, V3(1, h, 1)); grass.setMatrixAt(n, m4); grass.setColorAt(n, col.setHex(greens[Math.floor(r() * greens.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; };
    for (let i = 0; i < 9000; i++) place(-12 + r() * 44, -r() * 1.2, 1.1);                 // front strip
    for (let i = 0; i < 5000; i++) place(MA - 4 + r() * 6, -r() * 4, 1.2);                 // walk area
    for (let i = 0; i < 4500; i++) place(MS - 3 + r() * 6, -r() * 4, 1.2);                 // S-mine area
    for (let i = 0; i < 7500; i++) place(-12 + r() * 44, -1 - r() * 14, 1.4);              // back field
    grass.count = n; grass.receiveShadow = true; grass.instanceMatrix.needsUpdate = true; scene.add(grass);
    // flowers
    const stemM = sm(0x5a8434); const fcols = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.03, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 700); let nf = 0;
    for (let i = 0; i < 700; i++) { const x = -10 + r() * 40, z = -0.15 - r() * (i < 300 ? 3 : 12); if (inHole(x, z)) continue; const h = 0.18 + r() * 0.2; m4.makeTranslation(x, h, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fcols[i % 5])); nf++; }
    fl.count = nf; scene.add(fl);
    // bushes along the fence
    for (let i = 0; i < 16; i++) { const x = -9 + i * 2.6 + r(); if (Math.abs(x - MS) < 1.5) continue; const b = new THREE.Group(); for (let k = 0; k < 4; k++) { const s2 = 0.25 + r() * 0.25; const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(s2, 1), sm(new THREE.Color(0x4f7d32).offsetHSL(0, 0, (r() - 0.5) * 0.1), { flatShading: true })); bl.position.set((r() - 0.5) * 0.6, s2 * 0.8, (r() - 0.5) * 0.4); bl.castShadow = true; b.add(bl); } b.position.set(x, 0, -3.6 - r() * 0.8); scene.add(b); }
    // clouds
    for (let i = 0; i < 9; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-80 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); }
    // stones embedded in the cut face + roots near the top
    const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const H2r = [[MA - 0.3, MA + 0.3, -0.25], [MS - 0.26, MS + 0.26, -0.5]];
    for (let i = 0; i < 260; i++) { const x = -12 + r() * 44, y = -0.12 - Math.pow(r(), 1.6) * 6; if (H2r.some(([a, b, yb]) => x > a - 0.08 && x < b + 0.08 && y > yb - 0.08)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.025 + r() * 0.07, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.6; scene.add(st); }
    const rootM = sm(0x6a4428, { roughness: 1 });
    for (let i = 0; i < 70; i++) { let x = -12 + r() * 44, y = -0.06; if (H2r.some(([a, b]) => x > a - 0.4 && x < b + 0.4)) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.25; y -= 0.06 + r() * 0.12; pts.push(V3(x, y, 0.004)); }
      const rt2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.008 + r() * 0.008, 5), rootM); rt2.scale.z = 0.4; scene.add(rt2); }
  }
  // ---------- ammo crates with a stencilled «ПОДПИШИСЬ» (easter egg that fits the scene) ----------
  const crateT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#5c6a3a'; g.fillRect(0, 0, w, h); const r = rng(31);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#56643a' : '#606e3e'; g.fillRect(0, i * h / 6, w, h / 6 - 3); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, (i + 1) * h / 6 - 3, w, 3); }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(30,30,10,${r() * 0.15})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 2); }
    g.font = '800 74px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(236,226,190,0.9)'; g.fillText('ПОДПИШИСЬ', w / 2, h * 0.42);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 380; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.35})`; g.fillRect(r() * w, h * 0.25 + r() * h * 0.35, 2 + r() * 4, 2 + r() * 4); } // worn paint
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(236,226,190,0.7)'; g.font = '800 30px Mont'; g.fillText('7,62 · 440 ШТ', w / 2, h - 34); });
  const crateSide = sm(0x5c6a3a, { roughness: 0.85 });
  const makeCrate = (x, z, ry) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.46, 0.5), [crateSide, crateSide, crateSide, crateSide, new THREE.MeshStandardMaterial({ map: crateT, roughness: 0.85 }), crateSide]); b.position.y = 0.23; b.castShadow = true; b.receiveShadow = true; g.add(b);
    for (const sx of [-0.4, 0.4]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.47, 0.51), sm(0x3a4224)); band.position.set(sx, 0.23, 0); g.add(band); }
    for (const sx of [-1, 1]) { const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), metal(0x3a3a3a)); hnd.position.set(sx * 0.49, 0.3, 0); hnd.rotation.y = Math.PI / 2; g.add(hnd); }
    const pal = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.56), sm(0x8a6a44, { roughness: 0.9 })); pal.position.y = -0.05; g.add(pal); g.children.forEach((o) => { if (o !== pal) o.position.y += 0.1; }); pal.position.y = 0.05;
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g; };
  { const c = makeCrate(MS - 0.2, -2.3, 0.08); c.scale.setScalar(0.85); }   // behind the S-mine: in frame through the whole second half
  makeCrate(MA - 1.25, -1.9, 0.12);    // behind the soldier's path
  { const c2 = makeCrate(MA - 1.2, -1.9, 0.12); c2.position.y = 0.56; c2.rotation.y = 0.02; c2.scale.setScalar(0.85); }
  // sandbag wall far away (hero hides there at the end)
  const bagM = sm(0xb9a77a, { roughness: 0.95 });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.36, 4, 10), bagM); b.rotation.z = Math.PI / 2; b.position.set(MS + 1.6 + i * 0.52 + (r % 2) * 0.26, 0.16 + r * 0.28, -10.4); b.castShadow = true; scene.add(b); }
  // shooting targets around the bouncing mine (back half of the circle)
  const targets = [];
  const tgtT = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#d9c49a'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(64, 60, 32, 0, 7); g.fill(); g.beginPath(); g.moveTo(14, 250); g.lineTo(24, 110); g.quadraticCurveTo(64, 90, 104, 110); g.lineTo(114, 250); g.fill(); g.strokeStyle = '#c0392b'; g.lineWidth = 6; g.beginPath(); g.arc(64, 160, 26, 0, 7); g.stroke(); });
  for (let i = 0; i < 7; i++) { const a = Math.PI * (1.08 + i * 0.14); const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.2, 0.05), [postM, postM, postM, postM, new THREE.MeshStandardMaterial({ map: tgtT }), postM]); b.position.y = 0.6; b.castShadow = true; g.add(b);
    const holesG = new THREE.Group(); b.add(holesG); for (let k = 0; k < 9; k++) { const hh = new THREE.Mesh(new THREE.CircleGeometry(0.025, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); hh.position.set((hash(i * 9 + k) - 0.5) * 0.45, (hash(i * 7 + k) - 0.5) * 0.9, 0.027); holesG.add(hh); } holesG.visible = false;
    g.position.set(MS + Math.cos(a) * RING_R, 0, Math.sin(a) * RING_R * 0.85 - 0.4); g.lookAt(MS, 0, 0); targets.push({ g, b, holesG, a }); scene.add(g); }

  // ---------- mines ----------
  const pm = makePressureMine(); pm.group.position.set(MA, -0.19, 0); scene.add(pm.group);
  const earthLid = halfSolid(0.25, 0.25, 0.02, lipM, 0x9a7650); earthLid.position.set(MA, -0.005, 0); scene.add(earthLid);
  // shaft between surface and mine top filled with loose soil (back half only so the cap is visible in section)
  const sb = makeBouncingMine(); sb.group.position.set(MS, -0.02, 0); scene.add(sb.group);
  // dirt burst when the S-mine jumps
  const clods = Array.from({ length: 22 }, (_, i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02 + hash(i) * 0.03, 0), sm(0x8a5a36, { flatShading: true })); m.visible = false; scene.add(m); return m; });
  // fragments burst
  const NF = 220; const fragGeo = new THREE.SphereGeometry(0.03, 8, 6); fragGeo.scale(1, 1, 6); fragGeo.translate(0, 0, -0.08);
  const frags = new THREE.InstancedMesh(fragGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }), NF); frags.visible = false; scene.add(frags);
  const fragDir = Array.from({ length: NF }, (_, i) => { const a = hash(i * 1.7) * Math.PI * 2, e = (hash(i * 3.1) - 0.45) * 0.7; return V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); });
  const flashM = new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const flashBall = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), flashM); scene.add(flashBall);
  const smokeT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const smokes = Array.from({ length: 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, color: 0x8a8580, transparent: true, opacity: 0, depthWrite: false })); scene.add(s); return s; });
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false, depthWrite: false });
  const ringG = new THREE.RingGeometry(0.96, 1, 96, 1, Math.PI, Math.PI); ringG.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringG, ringM); ring.position.set(MS, 0.05, 0); scene.add(ring);
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 1), sm(0x8a8a84, { flatShading: true, roughness: 0.95 })); rock.scale.set(1.2, 0.85, 1); rock.castShadow = true; scene.add(rock);

  // ---------- hero ----------
  const hero = new Char3D({ smooth: true, coat: '#5d6b3a', pants: '#4f5a33', shoes: '#3a2a1c', sole: '#1e1610', hat: 'helmet', hatColor: '#55603a', buttons: '#2a2a1a', coatLen: 0.18, cuff: '#4d5a30' });
  scene.add(hero.group);

  // ---------- soldier gear ----------
  {
    const leather = sm(0x4a3020, { roughness: 0.7 }), web = sm(0x8a7a52, { roughness: 0.8 }), brass = metal(0xc9a13a, 0.35);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.032, 10, 40), leather); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.74, 1); belt.position.y = 0.07; hero.hips.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.02), brass); buckle.position.set(0, 0.07, 0.176); hero.hips.add(buckle);
    for (const sx of [-1, 1]) { const pch = new THREE.Mesh(RoundedBoxGeom(0.085, 0.09, 0.05), web); pch.position.set(sx * 0.12, 0.05, 0.165); pch.rotation.y = sx * 0.35; hero.hips.add(pch); const flap = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.03, 0.054), sm(0x7a6a44)); flap.position.set(sx * 0.12, 0.09, 0.166); flap.rotation.y = sx * 0.35; hero.hips.add(flap); }
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 20), sm(0x5a6440)); can.position.set(-0.235, -0.02, -0.04); hero.hips.add(can); const capC = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12), metal(0x777777)); capC.position.set(-0.235, 0.07, -0.04); hero.hips.add(capC);
    const pack = new THREE.Mesh(RoundedBoxGeom(0.34, 0.36, 0.16), web); pack.position.set(0, 0.4, -0.25); pack.castShadow = true; hero.spine.add(pack);
    const packFlap = new THREE.Mesh(RoundedBoxGeom(0.35, 0.14, 0.17), sm(0x7a6a44)); packFlap.position.set(0, 0.52, -0.255); hero.spine.add(packFlap);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.46, 20), sm(0x6a5a4a)); roll.rotation.z = Math.PI / 2; roll.position.set(0, 0.64, -0.25); roll.castShadow = true; hero.spine.add(roll);
    for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.012), web); st.position.set(sx * 0.105, 0.38, 0.163); st.rotation.z = sx * 0.06; hero.spine.add(st); const stB = st.clone(); stB.position.z = -0.163; hero.spine.add(stB); const over = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.34), web); over.position.set(sx * 0.13, 0.665, 0); hero.spine.add(over); }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 10, 24), sm(0x4f5c32)); collar.rotation.x = Math.PI / 2; collar.position.y = 0.66; hero.spine.add(collar);
    for (const kn of hero.knees) { const gt = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.106, 0.2, 20), sm(0x8a7d5a)); gt.position.y = -0.33; kn.add(gt); for (let k = 0; k < 3; k++) { const ln = new THREE.Mesh(new THREE.TorusGeometry(0.103, 0.006, 4, 20), sm(0x6a5f44)); ln.rotation.x = Math.PI / 2 + 0.25; ln.position.y = -0.27 - k * 0.06; kn.add(ln); } }
    const pocketM = sm(0x56633a); for (const sx of [-1, 1]) { const pk = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.015), pocketM); pk.position.set(sx * 0.1, 0.5, 0.165); hero.spine.add(pk); }
    const net = new THREE.Mesh(new THREE.SphereGeometry(0.375, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x3a4424, wireframe: true, transparent: true, opacity: 0.55 })); net.material.userData.op = 0.55; net.position.set(0, 0.42, -0.01); net.scale.set(1.01, 0.86, 1.03); net.rotation.x = -0.12; hero.head.add(net);
    hero.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    // plasticine look: fingerprint/thumb-press bump map + subtle tonal variation, soft waxy surface
    const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } // thumb presses
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); // fingerprint whorl
        for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } // tool smears
    }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set();
    hero.group.traverse((o) => { if (!o.isMesh || o === hero.faceMesh || o.material.wireframe || done.has(o.material)) return; const m = o.material; done.add(m);
      if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
  }
  {
  }
  // x-ray bones in the right leg
  const boneM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const bones = new THREE.Group();
  const addBone = (parent, len, r, y0 = 0) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), boneM); b.position.y = y0 - len / 2; parent.add(b); [y0, y0 - len].forEach((y) => { const k = new THREE.Mesh(new THREE.SphereGeometry(r * 1.6, 12, 8), boneM); k.position.y = y; parent.add(k); }); return b; };
  const bonesR = [addBone(hero.legs[0], 0.42, 0.025, -0.02), addBone(hero.knees[0], 0.4, 0.022, -0.01)];
  const footBones = new THREE.Group(); hero.feet[0].add(footBones);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.2), boneM); b.position.set(-0.06 + i * 0.03, -0.04, 0.08); footBones.add(b); }
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), boneM); heel.position.set(0, -0.04, -0.05); footBones.add(heel);
  const boneMeshes = []; [hero.legs[0], hero.knees[0], footBones].forEach((o) => o.traverse((m) => { if (m.isMesh && m.material === boneM) { m.visible = false; boneMeshes.push(m); } }));
  const heroMats = new Set(); hero.group.traverse((m) => { if (m.isMesh && m.material !== boneM && m.material !== hero.faceMat) heroMats.add(m.material); });
  const setXrayHero = (on) => { heroMats.forEach((m) => { const op = m.userData.op ?? 1; m.transparent = on || op < 1; m.opacity = on ? 0.22 * op : op; m.depthWrite = !on && op === 1; }); boneMeshes.forEach((b) => (b.visible = on)); hero.faceMesh.visible = !on; };

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, H); composer.addPass(grade);
  const hud = new MineHUD(renderer, W, H);
  const tmp = new THREE.Vector3();

  // ---------- hero animation ----------
  const FACE_CAM = 0.75; // body yaw while walking (+x with a 3/4 view)
  function heroUpdate(t) {
    let p = {}, f = { eyes: 'open', mouth: 'smile' }, yaw = FACE_CAM, root = V3(MA - 3.6, 0, HZ), lock = null, anchor = null, walkOff = 0;
    hero.group.visible = true;
    rock.visible = false;
    if (t < 1.6) { hero.group.visible = false; }
    else if (t < STEP_T) { // walk toward the mine
      const u = seg(t, 1.6, STEP_T); const d = 3.3 * u; root = V3(MA - 3.6 + d, 0, HZ);
      p = walkPose(d / 0.46 * Math.PI, 0.42); f = { eyes: 'open', mouth: 'smile' };
      const k = smooth(seg(t, STEP_T - 0.3, STEP_T));
      p = mixPose(p, { legR: [0.42, 0.03], legL: [-0.28, 0.03], kneeR: 0.05, kneeL: 0.12, armR: [-0.3, 0.1, 0], armL: [0.3, 0.1, 0], elbowR: 0.3, elbowL: 0.3, hipY: -0.05 }, k);
      if (t > STEP_T - 0.3) lock = k;
    } else if (t < BOOM_A) { // frozen with the foot on the plate
      p = { legR: [0.42, 0.03], legL: [-0.28, 0.03], kneeR: 0.05, kneeL: 0.12, armR: [-0.3, 0.1, 0], armL: [0.3, 0.1, 0], elbowR: 0.3, elbowL: 0.3, hipY: -0.05, head: [0.25, 0, 0] };
      f = t < STEP_T + 0.15 ? { eyes: 'open', mouth: 'smile' } : { eyes: 'wide', mouth: 'o', brow: 'up' };
      lock = 1;
    } else if (t < 11.22) { // "movie": swaps the foot for a rock
      yaw = 0.55;
      const sq = smooth(seg(t, 9.05, 9.6)) * (1 - smooth(seg(t, 10.15, 10.45)));
      p = { legR: [0.42, 0.03], legL: [-0.28, 0.03], kneeR: 0.05 + sq * 0.5, kneeL: 0.12 + sq * 1.1, armR: [1.0 + sq * 0.2, 0.15, 0], armL: [1.0 + sq * 0.2, 0.15, 0], elbowR: 0.9 - sq * 0.4, elbowL: 0.9 - sq * 0.4, spine: [0.1 + sq * 0.45, 0, 0], hipY: -0.05 - sq * 0.28, head: [0.2, 0, 0] };
      const off = smooth(seg(t, 9.75, 10.15));
      if (off > 0) { p.legR = [0.42 - off * 0.25, 0.03 + off * 0.25]; p.kneeR = 0.05 + sq * 0.5 + Math.sin(off * Math.PI) * 0.6; p.armR = [lerp(1.2, 0.2, off), 0.15, 0]; p.armL = [lerp(1.2, 0.2, off), 0.15, 0]; p.elbowR = 0.4; p.elbowL = 0.4; }
      f = t < 9.75 ? { eyes: 'wide', mouth: 'wavy', brow: 'worried' } : t < 10.5 ? { eyes: 'squeeze', mouth: 'flat', brow: 'worried' } : { eyes: 'half', mouth: 'smile', brow: null };
      anchor = { legR: [0.42, 0.03], legL: [-0.28, 0.03], kneeR: 0.05 + sq * 0.5, kneeL: 0.12 + sq * 1.1, hipY: -0.05 - sq * 0.28, spine: [0.1 + sq * 0.45, 0, 0] }; lock = 1;
      // rock: in hands, then onto the plate
      rock.visible = true;
    } else if (t < BOOM_B + 0.05) { // reality: foot comes down -> instant
      const u = smooth(seg(t, 11.55, BOOM_B - 0.03));
      p = { legR: [0.42 + (1 - u) * 0.5, 0.03], legL: [-0.28, 0.03], kneeR: 0.05 + (1 - u) * 0.9, kneeL: 0.12, armR: [-0.3, 0.1, 0], armL: [0.3, 0.1, 0], elbowR: 0.3, elbowL: 0.3, hipY: -0.05 };
      f = { eyes: 'open', mouth: 'smile' }; lock = 1; yaw = FACE_CAM;
    } else if (t > 17.5 && t < 21.5) { // S-mine: boot presses the prongs, then walks away
      yaw = FACE_CAM; root = V3(MS - 0.5, 0, HZ);
      const press = smooth(seg(t, 17.75, 18.15)); const away = seg(t, 20.25, 21.5);
      p = { legR: [0.42 + (1 - press) * 0.4, 0.03], legL: [-0.28, 0.03], kneeR: 0.05 + (1 - press) * 0.8, kneeL: 0.12, hipY: -0.05 };
      lock = 1;
      if (away > 0) { const d = -2.5 * away; anchor = { ...p }; walkOff = d; p = walkPose(-d / 0.46 * Math.PI, 0.42); }
    } else if (t > 30.6) { // peeks from the sandbags and waves
      yaw = -0.2; root = V3(MS + 2.9, -0.6 + smooth(seg(t, 30.6, 31.3)) * 0.6, -11.0);
      const w = Math.sin((t - 31.3) * 10) * smooth(seg(t, 31.3, 31.5));
      p = { armR: [0.3, 2.6, 0], elbowR: 0.4 + w * 0.3, armL: [0.2, 0.1, 0] }; f = { eyes: 'happy', mouth: 'grin' };
    } else hero.group.visible = false;
    hero.group.rotation.set(0, yaw, 0);
    if (root) hero.group.position.copy(root);
    hero.pose(anchor || p); hero.setFace(f);
    if (lock !== null) { // keep the right foot on the target (stateless: solved from the anchor pose every frame)
      const tS = t > 17;
      const target = tS ? V3(MS, 0.2 - smooth(seg(t, 17.75, 18.15)) * 0.08, -0.06) : V3(MA - 0.01, 0.115, -0.1);
      hero.group.updateMatrixWorld(true); hero.feet[0].getWorldPosition(tmp);
      hero.group.position.x += (target.x - tmp.x) * lock; hero.group.position.z += (target.z - tmp.z) * lock; hero.group.position.y += (target.y - tmp.y) * lock;
    }
    if (walkOff) { hero.group.position.x += walkOff; hero.group.rotation.y = -FACE_CAM - 0.5; hero.group.position.y = 0; }
    if (anchor) hero.pose(p);
    if (rock.visible) {
      hero.group.updateMatrixWorld(true);
      const hR = hero.hands[0].getWorldPosition(new THREE.Vector3()), hL = hero.hands[1].getWorldPosition(new THREE.Vector3());
      const inHands = hR.add(hL).multiplyScalar(0.5); inHands.y -= 0.05;
      const onPlate = V3(MA, 0.17, -0.12);
      const k = smooth(seg(t, 9.6, 9.95));
      rock.position.lerpVectors(inHands, onPlate, k); rock.rotation.set(0.3, t * 0.0 + 0.5, 0.2);
    }
  }

  return {
    render(tv) {
      const t = warp(tv);
      // ---- pressure mine mechanics ----
      const press = t < STEP_T ? 0 : t < 8.3 ? smooth(seg(t, STEP_T, 5.1)) : t < 11.2 ? (t < 10.05 ? 1 : 1) : t < BOOM_B ? 0 : 1;
      pm.cap.position.y = pm.H + 0.012 - press * 0.03; earthLid.position.y = -0.005 - press * 0.03;
      const strike = t < 5.45 ? 0 : t < 8.3 ? easeIn(seg(t, 5.45, 5.75)) : 0;
      pm.strikerG.position.y = 0.152 - strike * 0.035 - press * 0.012; pm.spring.scale.y = 1 - press * 0.3; pm.spring.position.y = 0.155 - press * 0.01;
      pm.latch.position.x = 0.03 + (t > 5.4 && t < 8.3 ? smooth(seg(t, 5.4, 5.5)) * 0.04 : 0);
      const det = t > 5.75 && t < 8.3 ? Math.exp(-(t - 5.75) * 4) : 0;
      pm.detGlow.material.opacity = det; pm.detGlow.scale.setScalar(1 + (1 - det) * 2);
      pm.charge.children[0].material.emissiveIntensity = t > 6.25 && t < 8.3 ? smooth(seg(t, 6.25, 6.75)) * 1.6 * (0.8 + 0.2 * Math.sin(t * 40)) : 0;
      // ---- bouncing mine ----
      const prongPress = smooth(seg(t, 17.85, 18.15)) * (1 - smooth(seg(t, 20.3, 20.5)));
      sb.prongs.position.y = 0.045 - prongPress * 0.03;
      sb.igniter.children[0].material.emissiveIntensity = t > 19.6 && t < LAUNCH ? 2 * smooth(seg(t, 19.6, 19.9)) * (0.8 + 0.2 * Math.sin(t * 30)) : 0;
      const spark = seg(t, 21.2, 22.75);
      sb.chM.emissiveIntensity = t > 21.2 && t < LAUNCH + 0.3 ? 2.5 : 0;
      sb.channel.scale.y = 1; // glow drawn by HUD spark + emissive
      sb.prop.children[0].material.emissiveIntensity = t > 22.75 && t < LAUNCH + 0.4 ? smooth(seg(t, 22.75, 23.1)) * 3 : 0;
      const up = t < LAUNCH ? 0 : easeOut(seg(t, LAUNCH, LAUNCH + 0.75));
      const hover = t > LAUNCH + 0.75 ? Math.sin((t - LAUNCH - 0.75) * 1.5) * 0.03 : 0;
      sb.inner.position.y = up * (JUMP_H + 0.2) + hover; sb.inner.rotation.y = 0;
      sb.inner.visible = t < BURST;
      sb.core.children[0].material.emissiveIntensity = t > 27.5 && t < BURST ? smooth(seg(t, 27.5, 28.2)) * 2.2 * (0.8 + 0.2 * Math.sin(t * 45)) : 0;
      // clods at launch
      clods.forEach((c, i) => { const u = t - LAUNCH; c.visible = u > 0 && u < 1.3; if (!c.visible) return; const a = hash(i * 2.3) * Math.PI * 2; const v = 1.2 + hash(i) * 1.6; c.position.set(MS + Math.cos(a) * v * u * 0.6, Math.max(0, 0.02 + (2.5 + hash(i * 5) * 2) * u - 4.9 * u * u), Math.sin(a) * v * u * 0.5 - 0.05); });
      // burst
      const bu = t - BURST;
      frags.visible = bu > 0 && bu < 2.0;
      if (frags.visible) { const c0 = V3(MS, JUMP_H + 0.2 - 0.2, 0); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
        for (let i = 0; i < NF; i++) { const d = fragDir[i]; const dist = Math.min(RING_R * 1.05, (RING_R * 1.05) * easeOut(clamp(bu / 0.9))); const p = c0.clone().addScaledVector(d, dist); p.y = Math.max(0.03, p.y - bu * bu * 0.8); q.setFromUnitVectors(V3(0, 0, 1), d); m4.compose(p, q, V3(1, 1, bu < 0.9 ? 1 : 0.4)); frags.setMatrixAt(i, m4); }
        frags.instanceMatrix.needsUpdate = true; }
      flashBall.position.set(MS, JUMP_H, 0); flashM.opacity = bu > 0 ? Math.max(0, 1 - bu / 0.35) : 0; flashBall.scale.setScalar(0.3 + clamp(bu / 0.3) * 2.2);
      ringM.opacity = bu > 0 && bu < 2.4 ? (1 - seg(bu, 1.4, 2.4)) * 0.9 : 0; ring.scale.setScalar(Math.max(0.01, RING_R * easeOut(clamp(bu / 0.9))));
      // pressure mine detonations (A: end of x-ray, B: reality)
      const ba = t - BOOM_A, bb = t - BOOM_B;
      const boomAge = bb > -0.01 && bb < 1.0 ? bb : ba > 0 && ba < 0.2 ? ba : -1;
      boomLight.position.set(bu > 0 ? MS : MA, bu > 0 ? JUMP_H : 0.4, 1.2);
      boomLight.intensity = (bu > 0 && bu < 0.6 ? (1 - bu / 0.6) * 30 : 0) + (boomAge >= 0 ? Math.max(0, 1 - boomAge / 0.5) * 30 : 0);
      smokes.forEach((s, i) => { let a = -1, c = V3(MA, 0.3, -0.1), sp = 1.6;
        if (bb > 0 && bb < 3) { a = bb; } if (bu > 0 && bu < 4 && i >= 0) { a = bu; c = V3(MS, JUMP_H, 0); sp = 2.6; }
        if (a < 0) { s.material.opacity = 0; return; }
        const dir = V3(Math.cos(i * 2.4), 0.3 + hash(i) * 0.9, Math.sin(i * 2.4) * 0.6); s.position.copy(c).addScaledVector(dir, sp * easeOut(clamp(a / 1.2)) * (0.4 + hash(i * 3) * 0.6)); s.position.y += a * 0.3;
        const sc = (0.6 + hash(i * 7) * 0.9) * (0.4 + easeOut(clamp(a / 0.8))) * (bu > 0 ? 1.6 : 1.3); s.scale.set(sc, sc, sc); s.material.opacity = Math.max(0, 0.85 - a / (bu > 0 ? 4 : 3)); s.material.color.setHex(a < 0.15 ? 0xffb060 : 0x8a8580); });
      // targets get hit
      targets.forEach((tg) => { const hit = bu > 0.55 + (tg.a - Math.PI) * 0.05; tg.holesG.visible = hit; tg.b.rotation.x = hit ? -Math.min(1, (bu - 0.55) * 4) * 0.25 + wobble(bu, 0.6, 3, 4) * 0.1 : 0; });

      heroUpdate(t);
      const xray = clamp(Math.max(seg(t, 6.76, 6.95) * (1 - seg(t, BOOM_A - 0.02, BOOM_A)), seg(t, 26.3, 26.5) * (1 - seg(t, BURST - 0.05, BURST))));
      setXrayHero(t > 6.85 && t < BOOM_A);
      grade.uniforms.xray.value = xray;
      grade.uniforms.sepia.value = smooth(seg(t, 8.38, 8.6)) * (1 - smooth(seg(t, 11.2, 11.45)));
      grade.uniforms.scan.value = t < 1.6 ? 1 - ((t * 0.9) % 1) : -1;
      grade.uniforms.time.value = t;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - BOOM_A - 0.05) / 0.12) + Math.max(0, 1 - Math.abs(t - BOOM_B - 0.03) / 0.15) * 0.9 + Math.max(0, 1 - Math.abs(t - BURST - 0.03) / 0.15) * 0.8 + Math.max(0, 1 - Math.abs(t - LAUNCH) / 0.08) * 0.25;
      // close-up fill light so the cutaways read clearly
      const [, cp1, ct1, fov] = camAt(t);
      const near = V3(...ct1).distanceTo(V3(...cp1)) < 2.4;
      closeLight.position.set(ct1[0], ct1[1] + 0.25, 0.9); closeLight.intensity = near ? 2.2 : 0;

      // ---- camera ----
      const [, cp0, ct0, fov0] = camAt(warp(tv - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov; if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 30; } cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix();
      cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1); const a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (bb > 0 && bb < 0.5 ? wobble(bb, 0, 11, 7) * 0.08 : 0) + (bu > 0 && bu < 0.8 ? wobble(bu, 0, 9, 5) * 0.25 : 0) + (t > LAUNCH && t < LAUNCH + 0.4 ? wobble(t, LAUNCH, 12, 9) * 0.04 : 0);
      cam.position.y += shake; cam.position.x += shake * 0.6;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);

      composer.render();
      hud.draw(t, cam, { tv, hero, pm, sb, MA, MS, JUMP_H, RING_R, STEP_T, BOOM_A, BOOM_B, LAUNCH, BURST, spark });
    },
  };
}
