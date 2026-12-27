// «Домашняя голограмма» — стиль 1: предметная стоп-моушн-сборка на верстаке в классе Труда, без персонажей. 9:16, 30 fps.
// Времена = время озвучки (audio/hologram_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, rng, canvasTex } from '../lib.js';
import { makeSoftHighlights } from '../style1.js';
import * as M from './hologram_models.js';
import { HologramHUD } from './hologram_hud.js';
const { V3 } = M;

export const DURATION = 42.4;
const QS = new URLSearchParams(location.search), DBG = QS.get('cam')?.split(',').map(Number), DBT = +QS.get('st') || 0;
const T_TEASE = 0.7; // тизер: готовая голограмма
const stateT = (t) => DBT || (t < T_TEASE + 5e-4 ? 34.0 + t : t);
// ---------- ключевые времена ----------
const T_LID = 0.75, T_DRAW = [1.35, 1.85, 2.35, 2.85], D_DRAW = 0.46, T_CUT = [3.56, 3.85, 4.12, 4.38], D_CUT = 0.26, T_FAN = 4.72, T_TAPE = [5.95, 6.28, 6.61], D_TAPE = 0.29, T_FOLD0 = 6.98, T_FOLD1 = 7.62, T_TAPE4 = 7.66,
  T_CLEAR = 9.3, T_BOX = 9.7, T_BOXL = 10.3, T_TIP = 11.25, T_TIP1 = 11.85, T_PAINT0 = 12.3, T_PAINT1 = 13.75, T_CMP = 13.94, T_WALL = 16.42, T_PHONE = 18.0, T_ON = 18.5, T_PLAY = 19.3, T_J0 = 19.75, T_BR0 = 21.98, T_BR1 = 23.1,
  T_PH0 = 23.6, T_PH1 = 24.6, T_PY0 = 26.35, T_FLIP = 27.0, T_PY1 = 28.1, T_SWC = 28.52, T_OFF = 29.18, T_DARKC = 29.62, T_WIN = 35.64;
const BOXZ = -M.BH, PHC = V3(0, 0, -1.0), PH_T = V3(0, 0, 2.05), PYS = V3(2.9, 0.235, 1.2), SX = 40, BY2 = 3.0;
const SHEET = V3(0, 0.006, 0.15), APEX = V3(0, 0, 0.05);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<16;i++){ float k = float(i)/15.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/16.0; }' };
const GradeShader = { uniforms: { tDiffuse: { value: null }, vignette: { value: 0.22 }, sat: { value: 1.12 }, contrast: { value: 1.05 }, flash: { value: 0 } }, vertexShader: BlurShader.vertexShader,
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float vignette, sat, contrast, flash; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c = mix(c, vec3(1.0), flash); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453) - 0.5) / 200.0; gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }' };
const ClampShader = { uniforms: { tDiffuse: { value: null } }, vertexShader: BlurShader.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (!(c.r == c.r && c.g == c.g && c.b == c.b)) c = vec4(0.0,0.0,0.0,1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0); }' };

// ---------- камера: [t, pos, target, fov, mode] ----------
const HERO = [0, 0.36, -1];
const CK = [
  [0.0, [0.75, 1.0, 1.75], HERO, 34], [0.7, [0.45, 0.9, 1.6], HERO, 33],
  [0.701, [0.5, 6.2, 7.4], [0, 0.1, -0.5], 38, 'cut'], [1.35, [0, 8.2, 4.6], [0, 0, 0.35], 38], [3.3, [0, 7.8, 4.0], [0, 0, 0.35], 38],
  [3.6, [0.2, 7.9, 4.1], [0, 0, 0.35], 38], [4.7, [0.1, 7.9, 4.0], [0, 0, 0.35], 38],
  [5.3, [0, 5.8, 3.3], [0, 0, 0.22], 38], [6.9, [0.2, 5.5, 3.2], [0, 0, 0.22], 38],
  [7.6, [1.3, 2.7, 4.1], [0, 0.25, 0.1], 38], [8.2, [0.9, 2.1, 3.9], [0, 0.2, 0.05], 38], [9.3, [-0.7, 1.9, 3.7], [0, 0.2, 0.05], 38],
  [9.85, [1.9, 4.6, 8.4], [0, 0.95, -2.3], 40, 'whip'], [11.1, [1.3, 4.2, 8.0], [0, 0.95, -2.2], 40],
  [12.1, [0.5, 2.9, 8.6], [0, 0.75, -0.9], 40], [13.94, [0.1, 2.2, 7.4], [0, 0.75, -0.9], 40],
  [13.941, [SX + 0.5, 3.3, 11.6], [SX, 2.0, -0.4], 40, 'cut'], [16.42, [SX, 3.1, 10.9], [SX, 2.0, -0.4], 40],
  [16.421, [0.9, 5.2, 4.2], [0, 5.0, -13], 42, 'cut'], [18.0, [0, 5.4, 2.6], [0, 5.2, -13], 40],
  [18.45, [0.4, 5.0, 6.3], [0, 0, 2.2], 38, 'whip'], [19.6, [0, 5.4, 5.0], [0, 0, 2.2], 38], [21.9, [0, 5.0, 4.4], [0, 0, 2.15], 38], [23.45, [0, 4.8, 4.2], [0, 0, 2.05], 38],
  [24.3, [1.1, 3.2, 5.4], [0, 0.45, -0.7], 38], [25.6, [0.6, 2.5, 3.6], [0, 0.2, -0.95], 38], [26.6, [0.4, 2.1, 3.3], [0, 0.35, -0.95], 38], [28.52, [0.9, 1.5, 2.9], [0, 0.35, -1], 38],
  [28.521, [6.2, 4.7, -8.4], [6.6, 4.1, -13], 40, 'cut'], [29.619, [6.4, 4.5, -8.9], [6.6, 4.1, -13], 40],
  [29.62, [-1.2, 2.1, 3.6], [0, 0.4, -1], 38, 'cut'], [31.3, [0, 0.85, 2.3], [0, 0.32, -1], 36],
  [31.9, [2.0, 1.15, 2.1], [-0.02, 0.24, -0.55], 38], [33.2, [1.85, 1.05, 2.0], [-0.02, 0.24, -0.55], 38],
  [33.9, [0.35, 0.65, 1.4], HERO, 32], [35.5, [-0.45, 0.62, 1.2], HERO, 32],
  [36.5, [0.7, 1.6, 4.4], [0, 0.45, -1], 38], [39.2, [0.2, 1.5, 4.0], [0, 0.5, -1], 38], [42.4, [-0.2, 2.0, 5.9], [0, 0.85, -1.2], 40],
];
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
function camAt(t) { if (t <= 0) return CK[0]; for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1]; if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'cut' ? (u >= 1 ? 1 : 0) : b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } } return CK[CK.length - 1]; }

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) for (const weight of ['800', '900']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight }); await ff.load(); document.fonts.add(ff); }
  for (const f of ['neucha-cyrillic-400-normal', 'neucha-latin-400-normal']) { const ff = new FontFace('Hand', `url(./fonts/${f}.woff2)`); await ff.load(); document.fonts.add(ff); } // рукописный шрифт плашек
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x20242c); const cam = new THREE.PerspectiveCamera(38, W / Hh, 0.1, 200), camPrev = cam.clone();
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; }
  const plastics = []; // прозрачный пластик: своё усиление отражений, гаснет вместе со светом
  const hemi = new THREE.HemisphereLight(0xfff6e6, 0xa08a70, 0.8); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.3); sun.castShadow = true; const SM = Q === 'final' ? 4096 : 2048; sun.shadow.mapSize.set(SM, SM); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 34 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xdfeaff, 0.5); fill.position.set(6, 5, 9); scene.add(fill);
  const scrL = new THREE.PointLight(0x58b8ff, 0, 6, 1.6), auxL = new THREE.PointLight(0xfff0d0, 0, 7, 1.3); scene.add(scrL, auxL);

  // ---------- мир ----------
  const room = M.makeClassroom(), bench = M.makeWorkbench(); scene.add(room, bench); const mat = M.makeMat(); mat.position.set(0, -0.005, 0.75); scene.add(mat);
  const ruler = M.makeRuler(); ruler.position.set(-0.1, 0.0, -1.55); ruler.rotation.y = 0.03; scene.add(ruler);
  const cup = M.makeCup(); cup.position.set(3.3, -0.04, -2.6); scene.add(cup);
  const clay = new THREE.Group(); [0xe8402e, 0xf4c020, 0x35a852, 0x3a80e0].forEach((c, i) => M.box(clay, 0.3, 0.2, 0.95, M.sm(c, { roughness: 0.5 }), i * 0.35, 0.1, (i % 2) * 0.06, 0.09)); clay.position.set(-3.9, -0.04, 1.6); clay.rotation.y = 0.35; scene.add(clay);
  const ball = M.sph(scene, 0.22, M.sm(0xf07a28, { roughness: 0.5 }), 4.6, 0.18, 0.6);
  const glue = new THREE.Group(); M.cyl(glue, 0.17, 0.17, 0.75, M.sm(0xfafafa), 0, 0.375, 0); M.cyl(glue, 0.172, 0.172, 0.3, M.sm(0xe8402e), 0, 0.36, 0); M.cyl(glue, 0.175, 0.175, 0.25, M.sm(0x3a80e0), 0, 0.86, 0); glue.position.set(3.9, -0.04, -1.7); scene.add(glue);
  // ---------- предметы ----------
  const tray = M.makeTray(), sheet = M.makeSheet(); scene.add(tray, sheet);
  const pyr = new THREE.Group(); scene.add(pyr); const pieces = [0, 1, 2, 3].map(() => { const p = M.makePiece(); p.matrixAutoUpdate = false; scene.add(p); return p; });
  const marker = M.makeMarker(), sc = M.makeScissors(), roll = M.makeTapeRoll(), brush = M.makeBrush(), can = M.makePaintCan(); scene.add(marker, sc, roll, brush, can);
  const cbox = M.makeBox(0); scene.add(cbox); const phone = M.makePhone(); scene.add(phone); const jelly = M.makeJelly(); scene.add(jelly);
  // ---------- вставка «светлая / чёрная коробка» ----------
  const cmp = new THREE.Group(); cmp.position.x = SX; scene.add(cmp); const staticPyr = () => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const p = M.makePiece(); p.matrixAutoUpdate = false; p.userData.setInk(0); p.matrix.copy(new THREE.Matrix4().makeTranslation(0, 0.325, 0).multiply(M.foldMatrix(i, M.TH_FOLD))); g.add(p); } g.rotation.set(0, Math.PI / 4, Math.PI); return g; };
  const cj = []; [[0, 1], [BY2, 0]].forEach(([y, pk]) => { M.box(cmp, 6, 0.24, 4.2, M.plainWood(0xc98848), 0, y - 0.125, -0.7, 0.06); const b = M.makeBox(pk); b.position.set(0, y, BOXZ); b.rotation.x = Math.PI / 2; cmp.add(b); const ph = M.makePhone(); ph.position.set(0, y + 0.075, -1); ph.rotation.y = Math.PI / 2; ph.scale.setScalar(1.35); cmp.add(ph); const p = staticPyr(); p.scale.setScalar(1.6); p.position.set(0, y + 0.075 + 0.135 + 0.225 * 1.6, -1); cmp.add(p); const j = M.makeJelly(); j.scale.setScalar(0.27); j.position.set(0, y + 0.72, -1); cmp.add(j); cj.push({ j, ph }); });
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(30, 30, 30, 30), M.sm(0x7fb7a4, { roughness: 0.9 })); w.position.set(0, 3, -3.2); cmp.add(w); }

  // мягкая пластилиновая фактура (сглаженная: без царапин, только плавные вмятины)
  { const clayB = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42); for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, rad = 50 + r() * 110, d = r() > 0.5; const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, d ? 'rgba(60,60,60,0.4)' : 'rgba(200,200,200,0.35)'); q.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1, 1], false);
    for (const g of [marker, sc, brush, cup, clay, glue, ball, roll]) g.traverse((o) => { if (o.isMesh && !o.material.transparent && o.material.metalness < 0.5 && !o.material.map) { o.material.bumpMap = clayB; o.material.bumpScale = 3; } }); }

  // ---------- пост ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(ClampShader)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.18, 0.55, 0.9); composer.addPass(bloom); const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass()); const grade = new ShaderPass(GradeShader); composer.addPass(grade); const soft = makeSoftHighlights(); composer.addPass(soft);
  const hud = new HologramHUD(renderer, W, Hh);

  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), one = V3(1, 1, 1), tapeP = V3(); const env = [];
  scene.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial && !env.includes(o.material)) { env.push(o.material); o.material.userData.e = o.material.envMapIntensity; if (o.material.transparent && o.material.envMapIntensity > 2) { o.material.envMap = scene.environment; o.material.userData.o = o.material.opacity; plastics.push(o.material); } } });
  const arc = (a, b, k, h) => a.clone().lerp(b, k).add(V3(0, Math.sin(k * Math.PI) * h, 0));
  const cellW = (i) => V3(SHEET.x + M.CELLS[i][0], SHEET.y, SHEET.z + M.CELLS[i][1]);
  // перелёт предмета «сам себя»: вход/выход
  const fly = (o, t, a, b, from) => { const kin = easeOut(seg(t, a, a + 0.25)), kout = easeIn(seg(t, b, b + 0.28)); o.visible = t > a && t < b + 0.28; o.position.add(from.clone().multiplyScalar(1 - kin + kout)); };

  function update(t) {
    // ---- крышка упаковки ----
    const lid = smooth(seg(t, T_LID, T_LID + 0.5)); const clr = smooth(seg(t, 4.75, 5.3)); const TRY = V3(0, 0, -2.45); // коробка-контейнер сзади
    tray.position.copy(TRY).add(V3(-5.2 * clr, 0, 1.0 * clr)); tray.rotation.y = clr * 0.5; const shK = smooth(seg(t, 4.7, 5.1));
    sheet.position.copy(arc(TRY.clone().add(V3(0, 0.83, 0)), SHEET, lid, 0.7)); sheet.rotation.set(Math.sin(lid * Math.PI) * 0.35, 0, 0); if (shK > 0) { sheet.position.lerp(V3(-5.4, 0.006, 0.3), shK).add(V3(0, Math.sin(shK * Math.PI) * 0.5, 0)); sheet.rotation.set(0, 0.35 * shK, 0); } 
    tray.visible = t < 13; sheet.visible = t < 13;
    ruler.position.set(lerp(-0.1, -4.2, clr), 0, lerp(1.72, 2.6, clr)); ruler.rotation.y = lerp(0.03, 1.2, clr);
    // ---- трапеции ----
    const foldK = smoother(seg(t, T_FOLD0, T_FOLD1)); const th = lerp(M.TH_FLAT, M.TH_FOLD, foldK); const apY = M.LE * Math.cos(th) + 0.012;
    const toSide = smooth(seg(t, T_CLEAR, T_CLEAR + 0.4)), pIn = smoother(seg(t, T_PY0, T_PY1 - 0.25)), drop = easeIn(seg(t, T_PY1 - 0.25, T_PY1)), flip = smoother(seg(t, T_FLIP, T_FLIP + 0.7));
    const onPh = V3(PHC.x, M.PH + 0.232, PHC.z); pyr.position.set(APEX.x, apY - 0.325, APEX.z); pyr.position.y += Math.max(0, wobble(t, T_FOLD1, 1.6, 5)) * 0.18 * (t < 8.5 ? 1 : 0);
    if (toSide > 0) pyr.position.copy(arc(V3(APEX.x, 0.235, APEX.z), PYS, toSide, 0.6)); if (pIn > 0) pyr.position.copy(PYS.clone().lerp(onPh.clone().add(V3(0, 0.45, 0)), pIn).add(V3(0, Math.sin(pIn * Math.PI) * 0.35, 0.3 * Math.sin(pIn * Math.PI)))).add(V3(0, -0.45 * drop, 0));
    pyr.rotation.set(0, smooth(seg(t, 8.0, 9.3)) * Math.PI * 0.75 + toSide * Math.PI / 2, flip * Math.PI); pyr.updateMatrixWorld(true);
    for (let i = 0; i < 4; i++) { const p = pieces[i], u = p.userData; u.setInk(seg(t, T_DRAW[i], T_DRAW[i] + D_DRAW)); u.ink.material.opacity = 1 - 0.45 * smooth(seg(t, 7.4, 8.2)) - 0.4 * smooth(seg(t, 26.3, 27.5)); u.ink.material.depthWrite = false;
      const pop = smooth(seg(t, T_CUT[i] + D_CUT, T_CUT[i] + D_CUT + 0.2)) * (1 - 0); const cut = t > T_CUT[i] + 0.05; u.edges.forEach((e) => (e.visible = cut));
      const a = cellW(i); if (lid < 1) { sheet.updateMatrixWorld(true); p.matrix.copy(sheet.matrixWorld).multiply(m4.makeTranslation(M.CELLS[i][0], 0, M.CELLS[i][1])); p.matrixWorldNeedsUpdate = true; }
      else { const F = new THREE.Matrix4().makeTranslation(0, 0.325, 0).multiply(M.foldMatrix(i, th)); F.premultiply(pyr.matrixWorld); const pb = V3().setFromMatrixPosition(F); qb.setFromRotationMatrix(F); a.y += 0.12 * pop; const k = smoother(seg(t, T_FAN + 0.02 + i * 0.09, T_FAN + 0.62 + i * 0.1)); if (k >= 1) p.matrix.copy(F); else { qa.copy(q0).slerp(qb, k); p.matrix.compose(arc(a, pb, k, 0.55 + i * 0.1), qa, one); } p.matrixWorldNeedsUpdate = true; }
      // скотч: шов j между гранями j и j+1; четвёртый шов замыкает пирамиду
      u.setTape(1, i < 3 ? smooth(seg(t, T_TAPE[i], T_TAPE[i] + D_TAPE)) : smooth(seg(t, T_TAPE4, T_TAPE4 + 0.3))); u.setTape(0, i > 0 ? smooth(seg(t, T_TAPE[i - 1], T_TAPE[i - 1] + D_TAPE)) : smooth(seg(t, T_TAPE4, T_TAPE4 + 0.3))); u.tape.forEach((x) => (x.children[0].material.opacity = 0.55 - 0.38 * smooth(seg(t, 26.3, 27.5)))); p.updateMatrixWorld(true); }
    // ---- маркер ----
    { let i = 0; while (i < 3 && t > T_DRAW[i + 1] - 0.01) i++; const u = seg(t, T_DRAW[i], T_DRAW[i] + D_DRAW); const P = (j, v) => { const q = M.trapPoint(v), c = cellW(j); return V3(c.x + q[0], 0.02, c.z + q[1]); }; let p = P(i, u >= 1 ? 0 : u); if (i < 3 && t > T_DRAW[i] + D_DRAW) { const k = smooth(seg(t, T_DRAW[i] + D_DRAW, T_DRAW[i + 1])); p = arc(P(i, 0), P(i + 1, 0), k, 0.15); } marker.position.copy(p); marker.rotation.set(0.45 + Math.sin(t * 23) * 0.05, 0, -0.5 + Math.sin(t * 19) * 0.06); fly(marker, t, 1.08, 3.33, V3(2.6, 2.2, 2.2)); }
    // ---- ножницы ----
    { let i = 0; while (i < 3 && t > T_CUT[i + 1] - 0.005) i++; const u = seg(t, T_CUT[i], T_CUT[i] + D_CUT); const c = cellW(i); const at = (v) => M.trapPoint(((v % 1) + 1) % 1); const a = at(u - 0.07), b = at(u + 0.07), p = at(Math.min(u, 0.999)); const dx = b[0] - a[0], dz = b[1] - a[1]; const ang = Math.atan2(dx, dz); sc.position.set(c.x + p[0] - Math.sin(ang) * 0.4, 0.05, c.z + p[1] - Math.cos(ang) * 0.4); sc.rotation.set(0, ang, 0); sc.userData.open(0.1 + 0.2 * Math.abs(Math.sin(t * 24))); fly(sc, t, 3.36, 4.66, V3(-2.8, 1.6, 2.4)); }
    // ---- рулон скотча ----
    { let i = 0; while (i < 2 && t > T_TAPE[i + 1] - 0.03) i++; const last = t > T_FOLD0 + 0.2; const j = last ? 3 : i; const t0 = last ? T_TAPE4 : T_TAPE[i]; const u = smooth(seg(t, t0, t0 + D_TAPE)); const loc = V3(lerp(M.TT, M.TB, u), 0, lerp(M.Z0, M.Z1, u)); const n = V3(0, 1, 0); const w = loc.applyMatrix4(pieces[j].matrixWorld); tapeP.copy(w); const e0 = V3(M.TT, 0, M.Z0).applyMatrix4(pieces[j].matrixWorld), e1 = V3(M.TB, 0, M.Z1).applyMatrix4(pieces[j].matrixWorld); n.transformDirection(pieces[j].matrixWorld); if (last) { const n2 = V3(0, 1, 0).transformDirection(pieces[0].matrixWorld); n.add(n2).normalize(); } const d = e1.sub(e0).normalize(); const X = n.clone().cross(d); roll.quaternion.setFromRotationMatrix(m4.makeBasis(X, n, d)); roll.rotateX(u * 3); roll.position.copy(w).add(n.multiplyScalar(0.32)); if (last) fly(roll, t, 7.42, 7.98, V3(2.4, 1.6, 1.6)); else fly(roll, t, 5.66, 6.92, V3(2.6, 1.8, 1.6)); }
    // ---- коробка ----
    { const k = seg(t, T_BOX, T_BOXL); cbox.visible = t > T_BOX; const tip = seg(t, T_TIP, T_TIP1); const a = easeIn(tip) * Math.PI / 2; const sq = t > T_BOXL && t < T_TIP ? wobble(t, T_BOXL, 3, 6) * 0.06 : 0; cbox.position.set(0, 7.5 * (1 - k * k) + 0.002, BOXZ); cbox.rotation.x = a - (t > T_TIP1 ? Math.max(0, wobble(t, T_TIP1, 2.2, 6)) * 0.12 : 0); cbox.scale.set(1 + sq, 1 - sq, 1 + sq); cbox.userData.paint.value = smooth(seg(t, T_PAINT0, T_PAINT1)) ; if (t >= T_PAINT1) cbox.userData.paint.value = 1; }
    { const k = smooth(seg(t, T_PAINT0, T_PAINT1)); brush.position.set(lerp(-1.32, 1.32, k), 1.0 + 0.72 * Math.sin((t - T_PAINT0) * 17), -1.98); brush.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(-brush.position.x * 0.55 + 0.25, (1 - brush.position.y) * 0.95, 1).normalize()); brush.scale.setScalar(1.25); fly(brush, t, 12.0, 13.75, V3(0.8, -0.1, 3.6)); can.position.set(0.98, -0.0, 1.5); can.position.x += 4 * (1 - easeOut(seg(t, 11.7, 12.1))); can.visible = t > 11.7 && t < 16.5; }
    // ---- телефон ----
    const kin = easeOutBack(seg(t, T_PHONE, T_PHONE + 0.4), 1.2), ph = smoother(seg(t, T_PH0, T_PH1)); phone.visible = t > T_PHONE; phone.position.copy(PH_T).add(V3(0, 0, 4 * (1 - kin))).lerp(V3(PHC.x, 0.075, PHC.z), ph); phone.position.y = lerp(0, 0.075, ph) + Math.sin(ph * Math.PI) * 0.55; phone.rotation.set(0, ph * Math.PI / 2, Math.sin(ph * Math.PI) * 0.12);
    const bright = lerp(0.3, 1, smooth(seg(t, T_BR0, T_BR1))); const jn = clamp((t - T_J0) / 0.36, 0, 4); if (phone.visible) phone.userData.draw(t, seg(t, T_ON, T_ON + 0.2), smooth(seg(t, T_PLAY, T_PLAY + 0.25)), jn); phone.userData.mat.color.setScalar(t > T_ON ? bright * 1.5 : 1);
    // ---- медуза внутри ----
    const holo = smooth(seg(t, T_PY1, T_PY1 + 0.3)) * 0.35 + smooth(seg(t, T_OFF, T_OFF + 0.9)) * 0.75; jelly.visible = holo > 0.01; jelly.userData.u.t.value = t; jelly.userData.u.k.value = holo; jelly.scale.setScalar(0.16); jelly.position.set(PHC.x, 0.075 + M.PH + 0.29 + Math.sin(t * 1.6) * 0.018, PHC.z); jelly.rotation.y = t * 0.5;
    if (t > T_PH1) { if (pyr.position.y < 1.5 && t >= T_PY1 - 0.25) pyr.position.y += 0.075; }
    return { bright, holo };
  }

  return { render(t) {
    const ts = stateT(t); const cT = t; const [, cp, ct, fov] = camAt(cT); const isCmp = cp[0] > 20;
    let st = update(ts); room.visible = bench.visible = !isCmp; cmp.visible = isCmp;
    // ---- свет ----
    const off = ts >= T_OFF ? 1 - smooth(seg(ts, T_OFF, T_OFF + 0.12)) : 1; let L = off; if (ts > T_WIN) L = lerp(0, 0.38, smooth(seg(ts, 36.0, 37.5))); if (isCmp) L = 0.3; const D = lerp(0.035, 1, L);
    hemi.intensity = 0.75 * D; sun.intensity = 2.2 * L + (L < 0.5 && !isCmp ? 0.03 : 0); fill.intensity = 0.45 * D; for (const m of env) m.envMapIntensity = m.userData.e * lerp(0.05, 0.5, L); scene.environmentIntensity = lerp(0.012, 0.34, L); const po = isCmp ? 0.08 : lerp(0.05, 0.2, L); for (const m of plastics) m.opacity = m.userData.o * po / 0.2; scene.background.setRGB(0.1 * D, 0.11 * D, 0.14 * D);
    const sx = isCmp ? SX : cp[2] < -5 ? 6 : 0, sz = cp[2] < -5 ? -11 : 0; sun.target.position.set(sx, 0, sz); sun.position.set(sx - 6, 12, sz + 8);
    scrL.position.set(0, 0.62, -0.75); scrL.intensity = ts > T_PH1 && !isCmp ? 0.22 * st.holo + 0.05 : 0; if (ts > T_ON && ts < T_PH0) { scrL.position.set(PH_T.x, 0.8, PH_T.z); scrL.intensity = 0.4 * st.bright; } auxL.intensity = 0;
    if (isCmp) { cj.forEach(({ j, ph }, i) => { j.userData.u.t.value = t; j.userData.u.k.value = i ? 0.2 : 1.3 * smooth(seg(t, 14.3, 14.9)); j.rotation.y = t * 0.5; ph.userData.draw(t, 1, 1, 4); ph.userData.mat.color.setScalar(i ? 0.8 : 1.4); }); scrL.position.set(SX, 0.8, -0.6); scrL.intensity = 0.3; auxL.position.set(SX, BY2 + 1.5, 0.3); auxL.intensity = 4; }
    // доска и выключатель
    room.userData.board.userData.draw(clamp((t - 16.75) / 0.25, 0, 4), seg(t, 17.6, 17.8), t > 28.4); const swk = smooth(seg(ts, T_OFF - 0.06, T_OFF + 0.03)); room.userData.key.rotation.x = lerp(-0.16, 0.16, swk); room.userData.led.material.color.setHex(swk > 0.5 ? 0xff4030 : 0x2a4a2a);
    // ---- камера ----
    const setCam = (c, tt, k) => { c.position.set(...k[1]); const d = Math.hypot(k[1][0] - k[2][0], k[1][1] - k[2][1], k[1][2] - k[2][2]) * 0.0028; c.position.x += Math.sin(tt * 1.1) * d; c.position.y += Math.sin(tt * 1.5 + 2) * d; c.lookAt(...k[2]); c.fov = k[3]; c.updateProjectionMatrix(); c.updateMatrixWorld(); };
    setCam(cam, t, [0, cp, ct, fov]); const pr = camAt(t - 1 / 30); setCam(camPrev, t - 1 / 30, pr); if (ts === t) { let sh = wobble(t, T_BOXL, 7, 8) * 0.05 + wobble(t, T_TIP1, 7, 8) * 0.05; cam.position.y += sh; cam.updateMatrixWorld(); }
    if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 38; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
    const fp = V3(...ct), a = fp.clone().project(cam), b = V3(...ct).project(camPrev); const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (Math.hypot(cp[0] - pr[1][0], cp[1] - pr[1][1], cp[2] - pr[1][2]) > 2.2) vel.set(0, 0); if (vel.length() > 0.07) vel.setLength(0.07);
    for (const c of CUTS) { const d = t - c; if (Math.abs(d) < 0.07) vel.set(0.06 * (1 - Math.abs(d) / 0.07), 0); } const vl = vel.length(), ve = Math.max(0, vl - 0.01); if (vl > 0) vel.multiplyScalar(ve / vl); blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel);
    const dark = 1 - L; bloom.strength = isCmp ? 0.25 : lerp(0.1, 0.42, dark); bloom.threshold = lerp(0.95, 0.55, isCmp ? 0.5 : dark); grade.uniforms.vignette.value = lerp(0.2, 0.32, dark);
    composer.render();
    hud.draw(t, cam, { ts, cells: [0, 1, 2, 3].map((i) => { const c = cellW(i); return [c.x, c.z]; }), tapeP, pyr, bright: st.bright });
  } };
}
