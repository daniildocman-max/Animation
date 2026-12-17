// «Куда спрятать ключ» — 10-секундный тест стиля 1 (пластилин): дом, коврик, горшок с двойным дном в разрезе, вор в кустах.
// Времена = озвучка audio/keytest_voice.mp3 (frames/keytest_words.json). Отладка: ?cam=x,y,z,tx,ty,tz,fov
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, seg, smooth, smoother, easeOut, easeOutBack, wobble, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { makeSoftHighlights, setSoftHighlights, STYLE1_BLOOM, STYLE1_BLOOM_INSERT } from '../style1.js';
import { KeyHUD } from './keytest_hud.js';

export const DURATION = 10;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

// ---------- ключевые времена (по словам озвучки) ----------
export const T = { Q: 0.3, KEY: 1.78, MAT: 3.04, FIRST: 3.56, THIEF: 4.38, NO: 5.1, BETTER: 5.96, POT: 6.8, DOUBLE: 7.3, END: 8.45 };

// ---------- раскладка ----------
const WALLZ = -1.2, DOORW = 1.0, DOORH = 2.1;
const MAT = V3(0, 0, -0.3), MAT_W = 0.95, MAT_D = 0.58;
const POT = V3(-1.3, 0, -0.62);
const BUSH = V3(1.95, 0, -0.55);
const HERO = V3(1.0, 0, 0.05), HERO_END = V3(-0.82, 0, -0.1), CS = 0.85;
const SECZ = 2.2; // передний срез земли

// ---------- камера: [t, pos, target, fov, mode] ----------
const CK = [
  [0.0, [0.3, 1.5, 3.3], [0.75, 1.15, 0.0], 40],
  [1.55, [0.35, 1.45, 2.8], [0.8, 1.2, 0.0], 39],
  [1.85, 'KEY0', 'KEYT', 34, 'whip'],
  [2.65, 'KEY1', 'KEYT', 34],
  [2.95, [-1.05, 0.95, 0.55], [0.05, 0.12, -0.32], 42, 'whip'],
  [4.15, [-0.95, 0.88, 0.48], [0.05, 0.12, -0.32], 42],
  [4.4, [0.75, 1.2, 2.5], [2.0, 0.95, -0.8], 40, 'whip'],
  [4.95, [0.78, 1.18, 2.35], [2.0, 0.95, -0.8], 40],
  [5.2, [-0.25, 1.8, 3.3], [0.35, 0.55, -0.5], 46, 'whip'],
  [5.85, [-0.22, 1.75, 3.15], [0.35, 0.55, -0.5], 46],
  [6.15, [-1.3, 0.85, 1.05], [-1.3, 0.3, -0.62], 38, 'whip'],
  [7.2, [-1.3, 0.64, 0.7], [-1.3, 0.22, -0.62], 36],
  [8.3, [-1.3, 0.6, 0.64], [-1.3, 0.22, -0.62], 36],
  [8.6, [0.1, 1.75, 4.2], [0.0, 0.75, -0.4], 44, 'whip'],
  [10.0, [0.1, 1.9, 4.8], [0.0, 0.8, -0.4], 44],
];
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  const L = CK[CK.length - 1]; return [L[1], L[2], L[3]];
}
const BEATS = [T.KEY, T.MAT, T.THIEF, T.NO, T.POT, T.END];

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.018 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, flash: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash; uniform vec2 res; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, vec3(1.0), flash); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };
const ClampShader = { uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
    bool ok(vec4 c) { return c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; }
    void main() { vec4 c = texture2D(tDiffuse, vUv);
      if (!ok(c)) { vec4 s = vec4(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * px; vec4 q = texture2D(tDiffuse, vUv + o); if (ok(q)) { s += q; n += 1.0; } } c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0); }
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }` };

// ---------- пластилин (как в mine.js / clip.js) ----------
function clayMaps() {
  const bump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7; g.save(); g.translate(x, y); g.rotate(r() * 3); g.scale(sc, sc * 0.75);
      for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(q, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const tone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7);
    for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } });
  return { bump, tone };
}
function applyClay(people, maps) {
  const done = new Set();
  for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.metalness > 0.5) return;
    const m = o.material; done.add(m); if (!m.map) m.map = maps.tone; m.bumpMap = maps.bump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
}

// ---------- мягкий «пластилиновый» кирпич: крупные скруглённые кирпичи, спокойный цвет, без фото-шума ----------
function clayBrick() {
  const r = rng(11), W = 1024, ROWS = 7, BH = W / ROWS, BW = BH * 2.1, M = 14;
  const cols = ['#c8704e', '#bf6648', '#cf7a56', '#c46c4c', '#d08060'];
  const map = canvasTex(W, W, (g) => { g.fillStyle = '#e8d8c4'; g.fillRect(0, 0, W, W);
    for (let row = 0; row < ROWS; row++) for (let col = -1; col * BW < W + BW; col++) { const x = col * BW + (row % 2) * BW / 2, y = row * BH;
      g.fillStyle = cols[(r() * cols.length) | 0]; g.beginPath(); g.roundRect(x + M / 2, y + M / 2, BW - M, BH - M, 22); g.fill();
      const gr = g.createLinearGradient(0, y, 0, y + BH); gr.addColorStop(0, 'rgba(255,230,200,0.18)'); gr.addColorStop(1, 'rgba(90,40,20,0.14)'); g.fillStyle = gr; g.beginPath(); g.roundRect(x + M / 2, y + M / 2, BW - M, BH - M, 22); g.fill(); } });
  const bump = canvasTex(W, W, (g) => { g.fillStyle = '#303030'; g.fillRect(0, 0, W, W); g.filter = 'blur(6px)';
    for (let row = 0; row < ROWS; row++) for (let col = -1; col * BW < W + BW; col++) { const x = col * BW + (row % 2) * BW / 2, y = row * BH; g.fillStyle = '#c8c8c8'; g.beginPath(); g.roundRect(x + M / 2 + 4, y + M / 2 + 4, BW - M - 8, BH - M - 8, 26); g.fill(); } }, [1, 1], false);
  return { map, bump };
}

// ---------- ключ ----------
function makeKey(s = 1) {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xe0b040, roughness: 0.32, metalness: 0.75 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.009, 10, 28), m); g.add(ring);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.007), m); shaft.position.x = 0.062; g.add(shaft);
  for (const [x, h] of [[0.08, 0.02], [0.093, 0.014], [0.088, 0.017]].slice(0, 2)) { const tb = new THREE.Mesh(new THREE.BoxGeometry(0.009, h, 0.007), m); tb.position.set(x, -0.006 - h / 2, 0); g.add(tb); }
  { const tb = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.007), m); tb.position.set(0.096, -0.014, 0); g.add(tb); }
  g.scale.setScalar(s); shadowAll(g); return g;
}

// ---------- горшок в разрезе: профиль стенки (r, y) ----------
const PROF = [[0, 0], [0.15, 0], [0.205, 0.36], [0.228, 0.372], [0.226, 0.4], [0.188, 0.4], [0.18, 0.37], [0.128, 0.03], [0, 0.03]];
const rIn = (y) => 0.128 + (y - 0.03) / 0.34 * 0.052;
function profShape(sx) { const s = new THREE.Shape(); PROF.forEach(([r, y], i) => (i ? s.lineTo(sx * r, y) : s.moveTo(sx * r, y))); return s; }
function makePot(soilM) {
  const clayM = sm(0xc8643a, { roughness: 0.7 }), cutM = sm(0xe09868, { roughness: 0.85, side: THREE.DoubleSide });
  const pts = PROF.map(([r, y]) => new THREE.Vector2(r, y));
  const back = new THREE.Group(), front = new THREE.Group();
  // задняя половина (z < 0) остаётся, передняя (z > 0) уезжает
  const lb = new THREE.Mesh(new THREE.LatheGeometry(pts, 48, Math.PI / 2, Math.PI), sm(0xc8643a, { roughness: 0.7, side: THREE.DoubleSide })); back.add(lb);
  const lf = new THREE.Mesh(new THREE.LatheGeometry(pts, 48, -Math.PI / 2, Math.PI), clayM); front.add(lf);
  for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.ShapeGeometry(profShape(sx)), cutM); c.position.z = 0.0005; back.add(c); const c2 = c.clone(); c2.position.z = -0.0005; front.add(c2); }
  // двойное дно: перегородка y 0.13..0.155, под ней тайник
  const FB0 = 0.13, FB1 = 0.155; const fbM = sm(0x9a7048, { roughness: 0.8 });
  { const r = rIn(FB1); const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, rIn(FB0), FB1 - FB0, 40, 1, false, Math.PI / 2, Math.PI), fbM); cyl.position.y = (FB0 + FB1) / 2; back.add(cyl);
    const cyl2 = new THREE.Mesh(new THREE.CylinderGeometry(r, rIn(FB0), FB1 - FB0, 40, 1, false, -Math.PI / 2, Math.PI), fbM); cyl2.position.y = (FB0 + FB1) / 2; front.add(cyl2);
    const sh = new THREE.Shape(); sh.moveTo(-rIn(FB0), FB0); sh.lineTo(rIn(FB0), FB0); sh.lineTo(r, FB1); sh.lineTo(-r, FB1); const cap = new THREE.Mesh(new THREE.ShapeGeometry(sh), sm(0xb88a5a, { side: THREE.DoubleSide })); cap.position.z = 0.001; back.add(cap); }
  // земля над перегородкой
  const SY = 0.33;
  { const sh = new THREE.Shape(); sh.moveTo(-rIn(FB1), FB1); sh.lineTo(rIn(FB1), FB1); sh.lineTo(rIn(SY), SY); for (let i = 1; i < 8; i++) { const x = lerp(rIn(SY), -rIn(SY), i / 8); sh.lineTo(x, SY + Math.sin(i * 2.1) * 0.008); } sh.lineTo(-rIn(SY), SY);
    const cut = new THREE.Mesh(new THREE.ShapeGeometry(sh), soilM); cut.position.z = 0.0015; back.add(cut);
    const topB = new THREE.Mesh(new THREE.CircleGeometry(rIn(SY), 40, Math.PI, Math.PI), soilM); topB.rotation.x = -Math.PI / 2; topB.position.y = SY; back.add(topB);
    const topF = new THREE.Mesh(new THREE.CircleGeometry(rIn(SY), 40, 0, Math.PI), soilM); topF.rotation.x = -Math.PI / 2; topF.position.y = SY; front.add(topF); }
  // тёмная полость тайника (задняя стенка видна через срез)
  { const sh = new THREE.Shape(); sh.moveTo(-rIn(0.03), 0.03); sh.lineTo(rIn(0.03), 0.03); sh.lineTo(rIn(FB0), FB0); sh.lineTo(-rIn(FB0), FB0); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), sm(0x4a2a1c, { roughness: 0.95 })); m.position.z = -0.09; back.add(m); }
  // цветы (сзади, чтобы остались после разреза)
  { const r = rng(5); const stemM = sm(0x4a9a3a), cols = [0xff5a7a, 0xffd23a, 0xff8a3a, 0xe85ad8, 0xffffff];
    for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 0.22, z = -0.03 - r() * 0.1, h = 0.32 + r() * 0.2; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, h, 6), stemM); st.position.set(x, SY + h / 2, z); st.rotation.z = (r() - 0.5) * 0.3; back.add(st);
      const top = V3(x - Math.sin(st.rotation.z) * h / 2, SY + h, z); const c = cols[i % cols.length];
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const p = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 8), sm(c, { roughness: 0.6 })); p.scale.set(1, 0.45, 1); p.position.copy(top).add(V3(Math.cos(a) * 0.034, 0, Math.sin(a) * 0.034)); back.add(p); }
      const ctr = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), sm(0xffb020)); ctr.position.copy(top).add(V3(0, 0.01, 0)); back.add(ctr);
      } for (let i = 0; i < 7; i++) { const a = Math.PI + i / 6 * Math.PI; const lf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), sm(0x5ab04a)); lf.scale.set(1, 0.16, 0.42); lf.position.set(Math.cos(a) * 0.09, SY + 0.03, Math.sin(a) * 0.06 - 0.02); lf.rotation.set(0, -a, 0.35); back.add(lf); } }
  shadowAll(back); shadowAll(front);
  return { back, front, SY, FB0 };
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd8ecf8, 30, 140);
  const cam = new THREE.PerspectiveCamera(40, W / Hh, 0.1, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- небо / свет ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4f98ec) }, hor: { value: new THREE.Color(0xd8ecfa) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.78,cl)*smoothstep(0.0,0.3,vP.y)*0.75); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  scene.add(new THREE.HemisphereLight(0xf0f6ff, 0x8a7a5a, 0.85));
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4); sun.position.set(-6, 12, 8); sun.target.position.set(0, 0.5, -0.5); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4, near: 1, far: 40 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const fill = new THREE.DirectionalLight(0xfff2e4, 0.7); fill.position.set(3, 3, 10); scene.add(fill);
  const potL = new THREE.PointLight(0xfff2dc, 0, 2.2, 1.5); potL.position.set(POT.x + 0.25, 0.55, POT.z + 0.7); scene.add(potL);

  // ---------- земля: газон + передний срез с почвой, камнями и корнями ----------
  const tSoil = TX.soil(7, '#8a6440');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const potSoilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, color: 0x6a4a30, roughness: 0.95, side: THREE.DoubleSide });
  { const g = new THREE.BoxGeometry(80, 4, 60, 160, 8, 120); g.translate(0, -2.0, SECZ - 30); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(n.getZ(i)) > 0.5) uv.setXY(i, x / 2.2, y / 2.2); else uv.setXY(i, x / 2.2, z / 2.2);
      const c = new THREE.Color().lerpColors(new THREE.Color(0xc09060), new THREE.Color(0x5a3c26), clamp(-y / 4) ** 0.8); cols.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); const m = new THREE.Mesh(g, soilM); m.receiveShadow = true; scene.add(m); }
  const tGr = TX.grass(8); tGr.map.repeat.set(40, 30);
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 60, 160, 120), new THREE.MeshStandardMaterial({ map: tGr.map, color: 0x9ad070, roughness: 0.95 })); g.rotation.x = -Math.PI / 2; g.position.set(0, 0.012, SECZ - 30); g.receiveShadow = true; scene.add(g); }
  // трава травинками у кромки среза и вокруг дома
  { const r = rng(3); const bladeG = new THREE.ConeGeometry(0.016, 0.15, 3); bladeG.translate(0, 0.075, 0); const NB = 6000; const im = new THREE.InstancedMesh(bladeG, sm(0x6aa83a, { roughness: 0.9 }), NB); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let i = 0; i < NB; i++) { let x, z; do { x = -6 + r() * 12; z = SECZ - 0.02 - Math.pow(r(), 1.4) * 5; } while ((Math.abs(x - MAT.x) < 0.6 && z > MAT.z - 0.9 && z < MAT.z + 0.4) || Math.hypot(x - POT.x, z - POT.z) < 0.3 || (Math.abs(x) < 1.5 && z < WALLZ + 0.55) || z < WALLZ);
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5)); const s = 0.6 + r() * 0.9; m4.compose(V3(x, 0, z), q, V3(s, s * (0.8 + r() * 0.6), s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.24 + r() * 0.06, 0.55, 0.32 + r() * 0.15)); }
    im.receiveShadow = true; scene.add(im); }
  { const r = rng(21); const stoneM = sm(0x8a8478, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4a2a, { roughness: 0.9 });
    for (let i = 0; i < 90; i++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.08, 0), stoneM); st.position.set(-5 + r() * 10, -0.15 - r() * 3.6, SECZ); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; scene.add(st); }
    for (let k = 0; k < 6; k++) { const x0 = -4.5 + k * 1.8 + r() * 0.5; const pts = []; for (let i = 0; i < 6; i++) pts.push(V3(x0 + (r() - 0.5) * 0.4 + i * 0.08, -0.04 - i * 0.18, SECZ)); scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.02, 5), rootM)); } }

  // ---------- дом: кирпичная стена, дверь, ступенька, окно ----------
  const H = new THREE.Group(); scene.add(H);
  const clay = clayMaps(); const clayW = (m, k = 2.5) => { m.bumpMap = clay.bump; m.bumpScale = k; m.roughness = Math.max(m.roughness, 0.55); m.metalness = 0; return m; };
  { const br = clayBrick(); br.map.wrapS = br.map.wrapT = br.bump.wrapS = br.bump.wrapT = THREE.RepeatWrapping; const wallM = new THREE.MeshStandardMaterial({ map: br.map, bumpMap: br.bump, bumpScale: 2.5, roughness: 0.7 });
    const parts = [[-4.5, -DOORW / 2, 0, 3.4], [DOORW / 2, 4.5, 0, 3.4], [-DOORW / 2, DOORW / 2, DOORH, 3.4]];
    for (const [x0, x1, y0, y1] of parts) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.3); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + (x0 + x1) / 2) / 1.6, (p.getY(i) + (y0 + y1) / 2) / 1.6);
      const m = new THREE.Mesh(g, wallM); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WALLZ - 0.15); H.add(m); }
    const roofM = clayW(sm(0x8a3a2a, { roughness: 0.6 })); const roof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.22, 1.6), roofM); roof.position.set(0, 3.5, WALLZ - 0.4); roof.rotation.x = 0.35; H.add(roof);
    const doorM = clayW(sm(0x4f86c8, { roughness: 0.55 }), 3); const panM = clayW(sm(0x5a92d4, { roughness: 0.55 }), 3);
    const door = new THREE.Mesh(new THREE.BoxGeometry(DOORW, DOORH, 0.06), doorM); door.position.set(0, DOORH / 2, WALLZ - 0.12); H.add(door);
    for (const [px, py, ph] of [[-0.22, 1.45, 0.7], [0.22, 1.45, 0.7], [-0.22, 0.5, 0.75], [0.22, 0.5, 0.75]]) { const pn = new THREE.Mesh(new RoundedBoxGeometry(0.34, ph, 0.05, 3, 0.02), panM); pn.position.set(px, py, WALLZ - 0.08); H.add(pn); }
    const frM = clayW(sm(0xf2ece0, { roughness: 0.6 })); for (const [w, h, x, y] of [[0.1, DOORH + 0.1, -DOORW / 2 - 0.05, DOORH / 2], [0.1, DOORH + 0.1, DOORW / 2 + 0.05, DOORH / 2], [DOORW + 0.2, 0.1, 0, DOORH + 0.05]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), frM); f.position.set(x, y, WALLZ + 0.02); H.add(f); }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 10), new THREE.MeshStandardMaterial({ color: 0xe0b040, metalness: 0.8, roughness: 0.3 })); knob.position.set(0.36, 1.0, WALLZ - 0.06); H.add(knob);
    const keyhole = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.01), sm(0x111111)); keyhole.position.set(0.36, 0.9, WALLZ - 0.085); H.add(keyhole);
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.55), clayW(sm(0xb8b4ac, { roughness: 0.8 }), 3)); step.position.set(0, 0.07, WALLZ + 0.27); H.add(step);
    // окно справа (за кустом)
    const winM = new THREE.MeshStandardMaterial({ color: 0x9ac8e8, roughness: 0.15, metalness: 0.1, envMapIntensity: 1.2 });
    for (const wx of [-2.6, 2.6]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.95), winM); gl.position.set(wx, 1.65, WALLZ + 0.005); H.add(gl);
      for (const [w, h, x, y] of [[1.25, 0.08, 0, 0.51], [1.25, 0.1, 0, -0.52], [0.08, 1.05, -0.59, 0], [0.08, 1.05, 0.59, 0], [0.05, 0.95, 0, 0], [1.1, 0.05, 0, 0]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), frM); f.position.set(wx + x, 1.65 + y, WALLZ + 0.03); H.add(f); } }
    shadowAll(H); }
  // коврик «ПОДПИШИСЬ» на петле (задний край)
  const matHinge = new THREE.Group(); matHinge.position.set(MAT.x, 0.02, MAT.z - MAT_D / 2); scene.add(matHinge);
  { const t = canvasTex(512, 320, (g, w, h) => { g.fillStyle = '#8a5a2e'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(60,35,15,0.35)' : 'rgba(200,150,90,0.25)'; g.fillRect(r() * w, r() * h, 2, 5 + r() * 6); }
      g.strokeStyle = '#4a2a12'; g.lineWidth = 16; g.strokeRect(18, 18, w - 36, h - 36); g.fillStyle = 'rgba(50,28,12,0.85)'; g.font = '800 62px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 4); });
    const m = new THREE.Mesh(new THREE.BoxGeometry(MAT_W, 0.03, MAT_D), [sm(0x7a4a24), sm(0x7a4a24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }), sm(0x6a3e1e), sm(0x7a4a24), sm(0x7a4a24)]);
    m.position.set(0, 0, MAT_D / 2); m.castShadow = true; m.receiveShadow = true; matHinge.add(m); }
  const keyMat = makeKey(1.2); keyMat.rotation.set(-Math.PI / 2, 0, 0.4); keyMat.position.set(MAT.x + 0.05, 0.022, MAT.z + 0.08); scene.add(keyMat);
  // куст с вором
  { const r = rng(13); const bm = [sm(0x3f8a34, { roughness: 0.85 }), sm(0x4f9a3e, { roughness: 0.85 }), sm(0x367a2e, { roughness: 0.85 })];
    for (let i = 0; i < 22; i++) { const a = r() * Math.PI * 2, d = r() * 0.55; const s = 0.2 + r() * 0.14; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), bm[i % 3]); b.position.set(BUSH.x + Math.cos(a) * d * 0.8, 0.22 + r() * 0.5 - d * 0.3, BUSH.z + Math.sin(a) * d * 0.6); b.castShadow = true; b.receiveShadow = true; scene.add(b); } }
  // деревья и забор на фоне
  { const r = rng(17); const trunkM = sm(0x6a4a2a); const lM = sm(0x4a9a3a, { roughness: 0.85 });
    for (const [x, z] of [[-5.5, -3.5], [5.2, -4.0], [-8, -6], [8.5, -7], [3.5, -9]]) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.2, 10), trunkM); tr.position.set(x, 1.1, z); scene.add(tr);
      for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 + r() * 0.4, 2), lM); b.position.set(x + (r() - 0.5) * 1.2, 2.5 + r() * 1.0, z + (r() - 0.5) * 1.0); b.castShadow = true; scene.add(b); } }
    const fM = clayW(sm(0xf0ece0)); for (let i = 0; i < 26; i++) { const x = -6.5 + i * 0.5; if (Math.abs(x) < 4.6) continue; const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.05), fM); p.position.set(x, 0.45, WALLZ + 0.1); p.castShadow = true; scene.add(p); } }
  // горшок
  const pot = makePot(potSoilM); pot.back.position.copy(POT); pot.front.position.copy(POT); scene.add(pot.back, pot.front);
  const keyPot = makeKey(1.0); keyPot.rotation.set(0, 0, 0.12); keyPot.position.set(-0.05, 0.075, -0.04); pot.back.add(keyPot);

  // ---------- персонажи ----------
  const hero = new Char3D({ smooth: true, coat: '#3a7ad8', pants: '#3a3a48', shoes: '#f2f2f2', sole: '#c84a2a', skin: '#f2c49b', hair: '#6a3a1e', coatLen: 0.08, buttons: '#f2f2f2' });
  const thief = new Char3D({ smooth: true, coat: '#2a2a32', pants: '#1e1e26', shoes: '#141414', sole: '#0a0a0a', skin: '#eab488', hair: '#2a2420', hat: 'flatcap', hatColor: '#26262c', stubble: true, coatLen: 0.1 });
  for (const p of [hero, thief]) { p.group.scale.setScalar(CS); shadowAll(p.group); p.group.traverse((m) => { if (m === p.faceMesh) m.castShadow = false; }); scene.add(p.group); }
  // полоски на свитере вора
  for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.205 + i * 0.008, 0.21 + i * 0.008, 0.05, 28, 1, true), sm(0xe8e4d8)); st.scale.z = 0.73; st.position.y = 0.17 + i * 0.16; thief.spine.add(st); }
  const keyHand = makeKey(1.7); keyHand.position.set(0.0, -0.1, 0.09); keyHand.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.3); hero.hands[0].add(keyHand);
  applyClay([hero, thief], clay);
  for (const g of [pot.back, pot.front]) g.traverse((o) => { if (o.isMesh && o.material !== potSoilM && !o.material.userData.clay) { o.material.userData.clay = 1; clayW(o.material, 2); } });

  // ---------- пост ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  const cl = new ShaderPass(ClampShader); cl.uniforms.px.value.set(1 / W, 1 / Hh); composer.addPass(cl);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const soft = makeSoftHighlights(); composer.addPass(soft);
  const hud = new KeyHUD(renderer, W, Hh);

  // ---------- позы ----------
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const IDLE = (t, ph = 0) => ({ armR: [0.04, 0.12, 0], armL: [0.04, 0.12, 0], elbowR: 0.22, elbowL: 0.22, spine: [0.02 + Math.sin(t * 2.1 + ph) * 0.012, 0, 0], head: [0, 0, 0] });
  const SHOW = { armR: [1.25, 0.12, 0.25], elbowR: 1.35, armL: [0.05, 0.12, 0], elbowL: 0.25, spine: [0.02, -0.08, 0], head: [0.12, 0.25, 0] };
  const POINT = { armR: [0.75, 0.05, 0], elbowR: 0.08, armL: [0.1, 0.1, 0], elbowL: 0.3, spine: [0.1, 0.25, 0], head: [0.45, 0.35, 0] };
  const THUMB = { armR: [1.05, 0.35, 0.3], elbowR: 1.7, armL: [0.05, 0.12, 0], elbowL: 0.25, spine: [0.0, 0, 0], head: [-0.05, 0, 0.08] };
  const BEND = { spine: [0.95, 0, 0], head: [0.35, 0, 0], legR: [0.45, 0.05], legL: [0.45, 0.05], kneeR: 0.75, kneeL: 0.75, hipY: -0.12, armR: [1.1, 0.1, 0], armL: [1.1, 0.1, 0], elbowR: 0.4, elbowL: 0.4 };

  function update(t) {
      // --- герой ---
      const endK = t >= T.END - 0.15;
      if (!endK) { hero.group.position.copy(HERO); hero.group.rotation.y = -0.3 + (t > 2.9 && t < 5.9 ? -0.6 * smooth(seg(t, 2.9, 3.2)) : 0); }
      else { hero.group.position.copy(HERO_END); hero.group.rotation.y = 0.15; }
      let hp;
      if (endK) hp = mixPose(IDLE(t), THUMB, easeOutBack(seg(t, T.END + 0.25, T.END + 0.6), 1.5));
      else if (t < 2.9) hp = mixPose(IDLE(t), SHOW, smooth(seg(t, 0.2, 0.7)) * (1 - smooth(seg(t, 2.7, 3.0))));
      else hp = mixPose(IDLE(t), POINT, smooth(seg(t, 2.95, 3.3)) * (1 - smooth(seg(t, 5.5, 5.9))));
      hero.pose(hp);
      hero.setFace({ eyes: blink(t) ? 'closed' : t > T.THIEF && t < T.BETTER ? 'wide' : 'open', mouth: t > T.Q && t < 7.9 && Math.sin(t * 19) > -0.1 ? 'open' : t > T.END ? 'smile' : 'flat', brow: t > T.THIEF && t < T.BETTER ? 'worried' : t > T.END ? 'up' : null });
      keyHand.visible = t < 2.95;
      // --- коврик и ключ под ним ---
      const lift = t < T.MAT ? 0 : t < 5.8 ? easeOutBack(seg(t, T.MAT, T.MAT + 0.35), 2) : t < T.END - 0.15 ? 1 - smooth(seg(t, 5.8, 6.1)) : easeOutBack(seg(t, T.END + 0.1, T.END + 0.5), 2);
      matHinge.rotation.x = -0.85 * lift + (t > T.MAT && t < 5.8 ? wobble(t, T.MAT + 0.3, 3, 6) * 0.05 : 0);
      keyMat.visible = t > 2.9 && t < T.END - 0.15;
      // --- вор ---
      const peek = smooth(seg(t, T.THIEF - 0.1, T.THIEF + 0.3)) * (1 - smooth(seg(t, 5.7, 6.0)));
      if (t < T.END - 0.15) { thief.group.position.set(lerp(2.5, 2.12, peek), 0, BUSH.z - 0.45); thief.group.rotation.y = -0.6;
        thief.pose(mixPose(IDLE(t, 1), { spine: [0.1, 0, 0.3], head: [0.05, -0.25, 0.15] }, peek));
        thief.setFace({ eyes: blink(t, 1.3) ? 'closed' : 'half', mouth: t > 4.6 ? 'smile' : 'flat', brow: 'angry' }); }
      else { thief.group.position.set(MAT.x + 0.78, 0, MAT.z + 0.05); thief.group.rotation.y = -Math.PI / 2 - 0.25;
        thief.pose(mixPose(IDLE(t, 1), BEND, smooth(seg(t, T.END, T.END + 0.4)) * (1 - 0.5 * smooth(seg(t, 9.0, 9.4)))));
        thief.setFace({ eyes: t > 9.0 ? 'wide' : 'half', mouth: t > 9.0 ? 'o' : 'flat', brow: t > 9.0 ? 'worried' : 'angry' }); }
      // --- горшок: передняя половина уезжает на «горшок» ---
      const cutK = easeOut(seg(t, T.POT - 0.1, T.POT + 0.4));
      pot.front.position.set(POT.x - cutK * 1.1, POT.y - cutK * 0.3, POT.z + cutK * 0.35); pot.front.rotation.z = cutK * 0.6; pot.front.visible = cutK < 0.99;
      potL.intensity = t > 6.1 && t < T.END - 0.15 ? 1.6 : 0;
  }
  { update(2.3); const k = keyHand.getWorldPosition(V3(0, 0, 0)); for (const c of CK) { if (c[1] === 'KEY0') c[1] = [k.x - 0.55, k.y + 0.12, k.z + 1.5]; if (c[1] === 'KEY1') c[1] = [k.x - 0.48, k.y + 0.1, k.z + 1.3]; if (c[2] === 'KEYT') c[2] = [k.x + 0.05, k.y - 0.02, k.z]; } }

  return {
    render(t) {
      update(t);

      // --- камера ---
      const [cp, ct, fov] = camAt(t); const [cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp); cam.lookAt(...ct); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2]); const amp = 0.003 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.05 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const vl = vel.length(), ve = Math.max(0, vl - 0.012); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // --- грейдинг ---
      const ins = t > 6.1 && t < T.END - 0.15; // крупный план горшка
      bloom.strength = ins ? STYLE1_BLOOM_INSERT : STYLE1_BLOOM; setSoftHighlights(soft, false);
      grade.uniforms.time.value = t; const fl = (tt, w = 0.1, a = 0.15) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = Math.min(0.2, fl(T.POT + 0.05) + fl(T.NO + 0.05, 0.08, 0.12));
      grade.uniforms.vignette.value = t > T.THIEF && t < T.BETTER ? 0.4 : 0.28;
      composer.render();
      hud.draw(t, cam, { hero, thief, keyHand, keyMat, keyPot, pot, MAT, POT });
    },
  };
}
