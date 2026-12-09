// «Стиль 3» — игровой реализм (см. docs/reference_style3.md). Общие детали для всех историй стиля 3:
//  loadFonts3()            — Montserrat 800 под именем 'Mont' (им пользуются и HUDBase, и HUD3);
//  makeSky3(scene, ...)    — небо-градиент с облаками и солнцем, туман, hemi + солнце с тенями, env-освещение;
//  makePost3(...)          — композер: bloom, DOF (Bokeh, включается на крупных планах), motion blur, грейд
//                            (насыщенность, виньетка, зерно, «киноплёнка» film, вспышка flash, затемнение fade);
//  camRig(keys, relFn)     — ключи камеры [t, pos, target, fov, 'whip'?, rel?]; rel — смещение по y объекта (кабина и т. п.);
//  applyCam3(...)          — ставит камеру, «ручную» тряску, удары-наезды и считает motion blur по точке фокуса;
//  Highlight               — оранжевая подсветка новой детали (#ff8a2a со свечением), как у референса;
//  HUD3                    — субтитры по одному слову (строчные, белые + жёлтые #FFD13C, тонкая тёмная обводка + тень,
//                            «поп» за 2 кадра, ~73 % высоты), заголовок-термин сверху, белые сноски с линией и точкой,
//                            прибор (тёмное стекло, мятные цифры), крестик/галочка, хлопушка, кинополосы.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeOut, easeOutBack } from './lib.js';
import { HUDBase } from './hud2d.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const KEY_YELLOW = '#ffd13c', HILITE = 0xff8a2a;

export async function loadFonts3() {
  for (const f of ['montserrat-cyrillic-800-normal', 'montserrat-latin-800-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
}

// ---------- sky, sun, fog ----------
export function makeSky3(scene, renderer, Q, { top = 0x2f74d6, hor = 0xcfe3f6, fog = 0xc9dcee, fogNear = 120, fogFar = 900, sunDir = V3(-0.45, 0.75, 0.55), shadowSize = 22 } = {}) {
  scene.fog = new THREE.Fog(fog, fogNear, fogFar);
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(hor) }, sunDir: { value: sunDir.clone().normalize() }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, sunDir; uniform float time; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float vn(vec2 p){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=vn(p)*a; p=p*2.03+vec2(3.1,1.7); a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.4+0.05,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65));
        vec2 q = vP.xz/(vP.y+0.12); float cl = fbm(q*0.9 + vec2(time*0.01, 0.0)); float cl2 = fbm(q*2.1 - vec2(time*0.015));
        float m = smoothstep(0.5,0.78,cl*0.75+cl2*0.35)*smoothstep(0.0,0.2,vP.y);
        vec3 cc = mix(vec3(0.78,0.82,0.9), vec3(1.0), smoothstep(0.4,0.9,cl2)); c = mix(c, cc, m*0.92);
        float sd = max(dot(vP, sunDir), 0.0); c += vec3(1.0,0.92,0.75)*(pow(sd,400.0)*2.0 + pow(sd,12.0)*0.18);
        gl_FragColor = vec4(c,1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a8070, 0.9); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45; }
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.0); scene.add(sun, sun.target);
  sun.castShadow = true; const ms = Q === 'final' ? 4096 : 2048; sun.shadow.mapSize.set(ms, ms);
  Object.assign(sun.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 160 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03;
  const dir = sunDir.clone().normalize();
  return { sky, skyMat, hemi, sun, follow(target) { sun.target.position.copy(target); sun.position.copy(target).addScaledVector(dir, 60); } };
}

// ---------- post ----------
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<14;i++){ float k = float(i)/13.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/14.0; }' };
const Grade3 = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.22 }, grain: { value: 0.014 }, sat: { value: 1.12 }, contrast: { value: 1.05 },
    tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, fade: { value: 0 }, film: { value: 0 }, tunnel: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, film, tunnel; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      // «кино»: тёплая плёнка, приподнятые тени, царапины
      vec3 fc = vec3(l*1.08+0.04, l*0.95+0.02, l*0.74); fc = mix(fc, c*vec3(1.08,0.98,0.8), 0.35);
      float scr = step(0.997, fract(sin(floor(vUv.x*240.0)*91.7 + floor(time*24.0)*13.1)*4375.5)) * 0.25;
      c = mix(c, fc + scr, film);
      vec2 d = vUv-0.5; float r = length(d*vec2(0.9,1.0));
      c *= mix(1.0-vignette-film*0.25, 1.0, smoothstep(0.85, 0.25, r));
      c *= mix(1.0, smoothstep(0.62, 0.12, r), tunnel);
      c += (h(vUv*res)-0.5)*(grain + film*0.07);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

export function makePost3(renderer, scene, cam, W, H) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  const bokeh = new BokehPass(scene, cam, { focus: 3, aperture: 0.0, maxblur: 0.008 }); bokeh.enabled = false; composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.45, 0.95); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(Grade3); grade.uniforms.res.value.set(W, H); composer.addPass(grade);
  return { composer, bokeh, bloom, blur, grade,
    dof(on, focus, aperture = 0.004) { bokeh.enabled = on; if (on) { bokeh.uniforms.focus.value = focus; bokeh.uniforms.aperture.value = aperture * (W / 1080); bokeh.uniforms.maxblur.value = 0.01; } } };
}

// ---------- camera ----------
export const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
// keys: [t, [x,y,z], [tx,ty,tz], fov, ease?('whip'|'cut'|fn), rel?(bool)] ; relFn(t) -> y offset for rel keys
export function camRig(keys, relFn = () => 0) {
  const abs = (k, t) => { const o = k[5] ? relFn(t) : 0; return [[k[1][0], k[1][1] + o, k[1][2]], [k[2][0], k[2][1] + o, k[2][2]], k[3]]; };
  return function camAt(t) {
    if (t <= keys[0][0]) return abs(keys[0], t);
    for (let i = 0; i < keys.length - 1; i++) { const a = keys[i], b = keys[i + 1];
      if (t <= b[0]) { const u = clamp((t - a[0]) / (b[0] - a[0])); const e = b[4]; const k = e === 'whip' ? whipE(u) : e === 'cut' ? (u < 1 ? 0 : 1) : typeof e === 'function' ? e(u) : smoother(u);
        const A = abs(a, t), B = abs(b, t); return [A[0].map((v, j) => lerp(v, B[0][j], k)), A[1].map((v, j) => lerp(v, B[1][j], k)), lerp(A[2], B[2], k)]; } }
    return abs(keys[keys.length - 1], t);
  };
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _camL = new THREE.PerspectiveCamera();
// sets cam & returns motion-blur velocity (screen units) for the blur pass
// blurCamAt: камера в системе движущегося объекта (кабина и т.п.) — блюр считается относительно него, а не мира
export function applyCam3(cam, camPrev, camAt, t, { shake = 0, punch = 0, handheld = 1, noBlurAt = [], blurCamAt = null } = {}) {
  const [P1, T1, F1] = camAt(t);
  cam.position.set(...P1); cam.lookAt(...T1); cam.fov = F1 * (1 - 0.08 * punch);
  const bc = blurCamAt || camAt; const [p1, t1, f1] = bc(t), [p0, t0, f0] = bc(t - 1 / 30);
  const d = Math.min(25, Math.hypot(p1[0] - t1[0], p1[1] - t1[1], p1[2] - t1[2])); const amp = 0.0025 * d * handheld;
  cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp + Math.sin(t * 53) * shake * 0.6;
  cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp + Math.sin(t * 61 + 1) * shake;
  cam.rotateZ(Math.sin(t * 0.9) * 0.006 * handheld + Math.sin(t * 47) * shake * 0.15);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  camPrev.position.set(...p0); camPrev.lookAt(...t0); camPrev.fov = f0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); camPrev.updateMatrixWorld();
  let cc = cam; if (blurCamAt) { cc = _camL; cc.position.set(...p1); cc.lookAt(...t1); cc.fov = f1; cc.aspect = cam.aspect; cc.updateProjectionMatrix(); cc.updateMatrixWorld(); }
  _a.set(...t1).project(cc); _b.set(...t1).project(camPrev);
  const vel = new THREE.Vector2((_b.x - _a.x) * 0.5, (_b.y - _a.y) * 0.5);
  // pure zoom/dolly gives no focus-point motion: add radial term from fov / distance change
  const dz = Math.abs(f1 - f0) / f1 + Math.abs(Math.hypot(p1[0] - t1[0], p1[1] - t1[1], p1[2] - t1[2]) - Math.hypot(p0[0] - t0[0], p0[1] - t0[1], p0[2] - t0[2])) / Math.max(1, d);
  if (vel.length() < dz * 0.3) vel.set(0, -dz * 0.3);
  if (vel.length() > 0.035) vel.setLength(0.035);
  if (noBlurAt.some((x) => Math.abs(t - x) < 0.02)) vel.set(0, 0);
  const vl = vel.length(), DZ = 0.01, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
  return vel;
}

// ---------- orange highlight of a new part ----------
export class Highlight {
  constructor(objs) { this.mats = []; const seen = new Set(); for (const o of objs) o.traverse((m) => { if (m.isMesh && m.material && !seen.has(m.material)) { seen.add(m.material); this.mats.push([m.material, m.material.color.clone(), m.material.emissive ? m.material.emissive.clone() : null, m.material.emissiveIntensity ?? 1]); } }); }
  set(k) { const o = new THREE.Color(HILITE); for (const [m, c, e, ei] of this.mats) { m.color.copy(c).lerp(o, k); if (e) { m.emissive.copy(e).lerp(o, k); m.emissiveIntensity = lerp(ei, 0.9, k); } } }
}

// ---------- HUD ----------
// words: [[t, word], ...] (слова как в сценарии; знаки препинания на конце не показываются)
export class HUD3 extends HUDBase {
  constructor(renderer, W, H, { words, keys, end, subY = 0.735 }) { super(renderer, W, H, { words, keys, group: new Set(), end, subY }); this.hideSubs = []; }
  t3(str, x, y, size, fill = '#fff', { scale = 1, alpha = 1, align = 'center', outline = 0.075, shadow = true, rot = 0 } = {}) {
    if (alpha <= 0 || scale <= 0) return; const g = this.g; g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.scale(scale, scale);
    g.font = `800 ${size}px Mont`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (shadow) { g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = size * 0.12; g.shadowOffsetY = size * 0.05; }
    if (outline) { g.lineWidth = size * outline; g.strokeStyle = '#151515'; g.strokeText(str, 0, 0); g.shadowColor = 'transparent'; }
    g.fillStyle = fill; g.fillText(str, 0, 0); g.restore();
  }
  subtitles(t) {
    if (this.hideSubs.some(([a, b]) => t >= a && t < b)) return;
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const w = p.words.join(' '); const disp = w.replace(/[.,!?:;…]+$/g, '').replace(/[.,!?:;…]+\s/g, ' ');
    const dt = t - p.t; const sc = dt < 1 / 30 ? 0.6 : dt < 2 / 30 ? 0.92 : 1.0;
    this.t3(disp, this.W / 2, this.H * this.subY, 98 * this.s, p.words.some((x) => this.KEY.has(x)) ? KEY_YELLOW : '#ffffff', { scale: sc });
  }
  // заголовок-термин сверху (СТОРОЖЕВАЯ БАШНЯ и т. п.)
  term(str, t, t0, t1, y = 0.125, size = 74) {
    if (t < t0 || t > t1) return; const dt = t - t0; const sc = dt < 1 / 30 ? 0.6 : dt < 2 / 30 ? 0.92 : 1; const a = 1 - seg(t, t1 - 0.25, t1);
    const S = size * this.s; this.g.font = `800 ${S}px Mont`; const mw = this.W * 0.9; const ww = this.g.measureText(str).width; const f = ww > mw ? mw / ww : 1;
    this.t3(str, this.W / 2, this.H * y, S * f, '#ffffff', { scale: sc, alpha: a, outline: 0.09 });
  }
  // белая сноска: плашка ЗАГЛАВНЫМИ, тонкая белая линия к точке на объекте (ax, ay)
  callout3(str, ax, ay, bx, by, k, { size = 36, a = 1 } = {}) {
    if (k <= 0) return; const g = this.g, s = this.s; const S = size * s; g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9, h = S * 1.55;
    bx = clamp(bx, w / 2 + 30 * s, this.W - w / 2 - 30 * s); const lk = smooth(seg(k, 0.1, 0.5)); const sc = k < 0.04 ? 0.6 : 1;
    g.save(); g.globalAlpha = a; g.lineCap = 'round'; g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6 * s;
    const ey = by + (ay > by ? h / 2 : -h / 2) * 0.9; g.strokeStyle = '#ffffff'; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(bx, ey); g.lineTo(lerp(bx, ax, lk), lerp(ey, ay, lk)); g.stroke();
    if (lk > 0.98) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ax, ay, 11 * s, 0, 7); g.fill(); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(ax, ay, 5 * s, 0, 7); g.fill(); }
    g.translate(bx, by); g.scale(sc, sc); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 10 * s); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
  }
  // прибор: тёмное стекло, серая подпись, мятные цифры
  meter(x, y, k, label, val, unit, { col = '#5cf2b0', w = 430 } = {}) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 1.8); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    const h = 150; g.fillStyle = 'rgba(12,18,24,0.72)'; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 16); g.fill(); g.stroke();
    g.fillStyle = '#9aa6b2'; g.font = '800 30px Mont'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, -w / 2 + 26, -h / 2 + 34);
    g.fillStyle = col; g.font = '700 76px "DejaVu Sans Mono", monospace'; g.fillText(val, -w / 2 + 24, 22); const vw = g.measureText(val).width;
    g.fillStyle = '#d8e2ea'; g.font = '800 34px Mont'; g.fillText(unit, -w / 2 + 40 + vw, 32); g.restore();
  }
  cross(x, y, k, r = 70) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 10; g.lineCap = 'round';
    g.strokeStyle = '#ff3b30'; g.lineWidth = 26; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); g.restore(); }
  check(x, y, k, r = 64) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 10;
    g.fillStyle = '#34c759'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.48, -r * 0.33); g.stroke(); g.restore(); }
  letterbox(k) { if (k <= 0) return; const g = this.g; const h = this.H * 0.115 * smooth(k); g.fillStyle = '#000'; g.fillRect(0, 0, this.W, h); g.fillRect(0, this.H - h, this.W, h); }
  // хлопушка: k — появление, clap 0..1 — закрытие планки
  clapper(x, y, k, clap, size = 1) {
    if (k <= 0) return; const g = this.g; const s = this.s * size * easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(s, s); g.rotate(-0.12);
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 14; g.fillStyle = '#1b1b1b'; g.beginPath(); g.roundRect(-150, -70, 300, 190, 10); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-136, -20 + i * 46); g.lineTo(136, -20 + i * 46); g.stroke(); }
    g.fillStyle = '#ffffff'; g.font = '800 34px Mont'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('КИНО', -128, 3); g.fillText('ДУБЛЬ 1', -128, 49); g.fillText('СЦЕНА 7', 10, 49);
    const stripes = (w) => { for (let i = -1; i < 7; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#1b1b1b'; g.beginPath(); g.moveTo(-150 + i * 48, 0); g.lineTo(-150 + i * 48 + 30, -w); g.lineTo(-150 + i * 48 + 54, -w); g.lineTo(-150 + i * 48 + 24, 0); g.fill(); } };
    g.save(); g.translate(0, -70); g.beginPath(); g.rect(-150, -46, 300, 46); g.clip(); stripes(46); g.restore();
    g.save(); g.translate(-150, -116); g.rotate(-0.55 * (1 - clap)); g.beginPath(); g.rect(0, -44, 300, 44); g.clip(); g.translate(150, 0); stripes(44); g.restore();
    g.restore();
  }
}
