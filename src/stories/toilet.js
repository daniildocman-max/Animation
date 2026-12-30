// «Лайфхак Унитаз» — стиль 1, без персонажей: опыт на верстаке в классе Труда. 9:16, 30 fps. Времена = время озвучки (audio/toilet_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, wobble, rng, canvasTex } from '../lib.js';
import { makeSoftHighlights, setSoftHighlights } from '../style1.js';
import * as M from './hologram_models.js';
import * as TM from './toilet_models.js';
import { ToiletHUD } from './toilet_hud.js';
const { V3 } = M;

export const DURATION = 24;
const QS = new URLSearchParams(location.search), DBG = QS.get('cam')?.split(',').map(Number);
// ---------- ключевые времена ----------
const T_HOP = 0.36, T_LAND = 0.95, T_POKE0 = 2.22, T_POKE1 = 4.3, T_BOARD = 6.52, T_BACK = 8.72, T_ROLL0 = 9.2, T_ROLL1 = 10.5, T_PASTE0 = 10.0, T_PASTE1 = 11.7, T_LID = 12.3, T_FLY = 12.62, T_OVER = 13.42, T_SPL = 13.78, T_LIDB = 14.25, T_BTN = 15.5, T_FL1 = 15.62, T_FL2 = 18.35;
const TZ = -2.3, TB = V3(0, 0, 1.2), YAW = 0.5, TANK = V3(0, 2.93, TZ - 1.5), TS = 0.55;
// моменты проколов: два шила работают одновременно
const POKE = (() => { const n = [0, 1].map((s) => TM.HOLES.filter((h) => h.side === s).length), c = [0, 0]; return TM.HOLES.map((h) => { const i = c[h.side]++, k = i / (n[h.side] - 1); return lerp(T_POKE0 + 0.1, T_POKE1 - 0.05, Math.pow(k, 0.85)) + h.side * 0.05; }); })();

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<16;i++){ float k = float(i)/15.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/16.0; }' };
const GradeShader = { uniforms: { tDiffuse: { value: null }, vignette: { value: 0.22 }, sat: { value: 1.12 }, contrast: { value: 1.05 }, flash: { value: 0 } }, vertexShader: BlurShader.vertexShader,
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float vignette, sat, contrast, flash; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c = mix(c, vec3(1.0), flash); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453) - 0.5) / 200.0; gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }' };
const ClampShader = { uniforms: { tDiffuse: { value: null } }, vertexShader: BlurShader.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (!(c.r == c.r && c.g == c.g && c.b == c.b)) c = vec4(0.0,0.0,0.0,1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0); }' };

// ---------- камера: [t, pos, target, fov, mode] ----------
const CK = [
  [0.0, [1.9, 5.0, 9.6], [0, 2.1, -1.0], 40], [0.6, [1.7, 4.8, 9.3], [0, 2.0, -0.9], 40], [1.5, [0.6, 4.9, 7.6], [0.17, 0.35, 1.05], 38], [2.2, [0.4, 6.4, 5.7], [0.17, 0.3, 1.1], 38], [4.4, [-0.1, 5.9, 5.2], [0.17, 0.3, 1.1], 38],
  [5.4, [2.0, 2.8, 7.6], [0.17, 0.45, 1.05], 38], [6.519, [-0.6, 2.4, 7.5], [0.17, 0.45, 1.05], 38],
  [6.52, [0.9, 5.2, 3.6], [0, 5.3, -13], 40, 'cut'], [8.719, [0, 5.4, 1.4], [0, 5.3, -13], 40],
  [8.72, [-1.6, 4.0, 7.5], [0.1, 0.4, 1.1], 38, 'cut'], [10.1, [-0.9, 3.6, 7.2], [0.15, 0.4, 1.1], 38], [11.1, [1.1, 1.75, 4.5], [0.3, 0.6, 1.1], 34], [12.15, [1.6, 1.9, 4.3], [0.35, 0.6, 1.1], 34],
  [12.95, [1.6, 7.0, 6.3], [0.1, 4.3, -3.4], 42, 'whip'], [13.6, [0.9, 6.9, 5.2], [0, 4.2, -3.9], 42], [14.6, [0.2, 5.3, 5.0], [0, 3.8, -4], 40],
  [15.35, [1.5, 8.1, 1.7], [0, 5.15, -4.1], 38], [15.7, [1.4, 7.9, 1.5], [0, 5.1, -4.1], 38], [16.2, [0.5, 8.1, 5.0], [0, 2.9, -2.9], 42, 'whip'], [16.5, [0.4, 8.0, 4.9], [0, 2.9, -2.9], 42],
  [16.95, [0.7, 4.3, 3.2], [0, 3.45, -4], 38, 'whip'], [18.2, [-0.45, 3.8, 1.3], [0, 3.35, -4], 38],
  [18.6, [0.4, 7.7, 2.2], [0, 1.75, -1.95], 38, 'whip'], [20.2, [-0.5, 7.0, 2.6], [0, 1.75, -1.95], 38], [21.2, [-1.7, 5.4, 9.4], [0, 2.7, -2.0], 40], [24.0, [1.5, 4.9, 9.0], [0, 2.8, -2.0], 40],
];
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
function camAt(t) { if (t <= 0) return CK[0]; for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1]; if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'cut' ? (u >= 1 ? 1 : 0) : b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } } return CK[CK.length - 1]; }


export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) for (const weight of ['800', '900']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight }); await ff.load(); document.fonts.add(ff); }
  for (const f of ['neucha-cyrillic-400-normal', 'neucha-latin-400-normal']) { const ff = new FontFace('Hand', `url(./fonts/${f}.woff2)`); await ff.load(); document.fonts.add(ff); } // рукописный шрифт плашек
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x20242c); const cam = new THREE.PerspectiveCamera(38, W / Hh, 0.1, 200), camPrev = cam.clone();
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.36; }
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0xa08a70, 0.72));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.1); sun.castShadow = true; const SM = Q === 'final' ? 4096 : 2048; sun.shadow.mapSize.set(SM, SM); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 34 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xdfeaff, 0.45); fill.position.set(6, 5, 9); scene.add(fill);

  // ---------- мир ----------
  const room = M.makeClassroom(), bench = M.makeWorkbench(); scene.add(room, bench); const mat = M.makeMat(); mat.position.set(0, -0.005, 1.4); scene.add(mat); bench.children[bench.children.length - 1].position.x = -6.1;
  const ruler = M.makeRuler(); ruler.position.set(-0.1, 0, 3.15); ruler.rotation.y = 0.03; scene.add(ruler);
  const cup = M.makeCup(); cup.position.set(3.6, -0.04, -1.2); scene.add(cup);
  const clay = new THREE.Group(); [0xe8402e, 0xf4c020, 0x35a852, 0x3a80e0].forEach((c, i) => M.box(clay, 0.3, 0.2, 0.95, M.sm(c, { roughness: 0.5 }), i * 0.35, 0.1, (i % 2) * 0.06, 0.09)); clay.position.set(-4.2, -0.04, 1.6); clay.rotation.y = 0.35; scene.add(clay);
  const ball = M.sph(scene, 0.22, M.sm(0xf07a28, { roughness: 0.5 }), 3.4, 0.18, 1.6);
  const toilet = TM.makeToilet(); toilet.position.set(0, -0.04, TZ); scene.add(toilet); const tu = toilet.userData;
  const tube = TM.makeTube(); tube.rotation.order = 'YXZ'; scene.add(tube);
  const awls = [TM.makeAwl(0xe8402e), TM.makeAwl(0xf4b020)], roller = TM.makeRoller(); scene.add(...awls, roller);
  const splash = TM.makeSplash(), leaves = TM.makeLeaves(); leaves.position.set(0, 2.3, TZ + 0.35); scene.add(splash, leaves);
  // крупинки пасты в воде
  const crumbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), 60); for (let i = 0; i < 60; i++) crumbs.setColorAt(i, new THREE.Color(TM.PASTE[i % TM.PASTE.length])); crumbs.frustumCulled = false; scene.add(crumbs); const cr = rng(31), CR = Array.from({ length: 60 }, () => ({ x: (cr() - 0.5) * 1.4, z: cr() * 0.35 + 0.05, p: cr(), v: 0.35 + cr() * 0.35, s: 0.012 + cr() * 0.022, w: cr() * 6 }));

  // мягкая пластилиновая фактура (сглаженная: без царапин, только плавные вмятины)
  { const clayB = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42); for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, rad = 50 + r() * 110, d = r() > 0.5; const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, d ? 'rgba(60,60,60,0.4)' : 'rgba(200,200,200,0.35)'); q.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1, 1], false);
    for (const g of [cup, clay, ball, roller, ...awls]) g.traverse((o) => { if (o.isMesh && !o.material.transparent && o.material.metalness < 0.5 && !o.material.map) { o.material.bumpMap = clayB; o.material.bumpScale = 3; } }); }

  // ---------- пост ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(ClampShader)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.18, 0.55, 0.9); composer.addPass(bloom); const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass()); const grade = new ShaderPass(GradeShader); composer.addPass(grade); const soft = makeSoftHighlights(); composer.addPass(soft);
  const hud = new ToiletHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), btnW = V3();

  function update(t) {
    // ---- тюбик ----
    const ur = t < T_ROLL0 ? 0 : lerp(0.02, 0.27, smooth(seg(t, T_ROLL0, T_ROLL1)));
    const melt = 0.25 * smooth(seg(t, 14, 16)) + 0.75 * smooth(seg(t, 16.5, 20.5));
    tube.userData.set({ ur, holes: POKE.map((p) => smooth(seg(t, p - 0.02, p + 0.04))), paste: smooth(seg(t, T_PASTE0, T_PASTE1)), melt });
    const hop = seg(t, T_HOP, T_LAND), fl = smoother(seg(t, T_FLY, T_OVER)), sink = seg(t, T_OVER, 14.5), sk = sink < 0.35 ? easeIn(sink / 0.35) * 0.45 : 0.45 + 0.55 * easeOut((sink - 0.35) / 0.65);
    const yaw = lerp(0.1, YAW, smooth(hop)) + Math.sin(hop * Math.PI) * 0.25, shake = seg(t, 5.55, 5.75) * seg(6.5 - t, 0, 0.3) * Math.sin(t * 15) * 0.07; // «испортили?» — тюбик качает головой
    const c = TB.clone().add(V3(0, TM.TR + Math.sin(hop * Math.PI) * 1.0, 0)); if (fl > 0) c.lerp(V3(0, 6.35, TANK.z), fl).add(V3(0, Math.sin(fl * Math.PI) * 0.9, 0)); if (sink > 0) c.y = lerp(6.35, TANK.y, sk);
    if (t > 14.5) c.y += Math.sin((t - 14.5) * 1.8) * 0.02;
    tube.rotation.set(lerp(0, 0.5, fl), lerp(yaw + shake, 0, fl), lerp(Math.sin(hop * Math.PI) * 0.35, -0.1, fl) + (t > T_LAND && t < 2 ? wobble(t, T_LAND, 3, 7) * 0.03 : 0)); const sc = lerp(1, TS, smooth(seg(t, 12.4, 12.95))); tube.scale.setScalar(sc); /* в бачке тюбик в реальном масштабе; уменьшается во время смазанного перелёта камеры */ tube.position.copy(c).sub(V3(0, TM.TR * sc, 0).applyEuler(tube.rotation)); tube.updateMatrixWorld(true);
    // ---- два шила ----
    awls.forEach((a, s) => { const L = TM.HOLES.map((h, i) => [h, POKE[i]]).filter(([h]) => h.side === s); let i = 0; while (i < L.length - 1 && t > L[i + 1][1]) i++; const [h0, t0] = L[i], [h1, t1] = L[Math.min(i + 1, L.length - 1)]; const k = t1 > t0 ? seg(t, t0, t1) : 0; const A = TM.tubePoint(h0.u, h0.th, 0), B = TM.tubePoint(h1.u, h1.th, 0), km = smooth(seg(k, 0.15, 0.85));
      const p = A.p.lerp(B.p, km), n = A.n.lerp(B.n, km).normalize(); p.addScaledVector(n, -0.07 + 0.34 * Math.sin(k * Math.PI)); const dir = V3(s ? 0.5 : -0.5, 1, -0.25).add(n.multiplyScalar(0.7)).normalize(); a.quaternion.setFromUnitVectors(V3(0, 1, 0), dir).premultiply(tube.quaternion); a.position.copy(tube.localToWorld(p));
      const ta = L[0][1], tb = L[L.length - 1][1], kin = easeOut(seg(t, ta - 0.34, ta)), out = easeIn(seg(t, tb + 0.05, tb + 0.38)); a.visible = t > ta - 0.34 && t < tb + 0.38; a.position.add(V3(s ? 2.6 : -2.6, 2.6, 0.6).multiplyScalar(1 - kin + out)); });
    // ---- валик ----
    { const kin = easeOut(seg(t, 8.72, 9.15)), out = easeIn(seg(t, 10.55, 10.95)); roller.visible = t > 8.6 && t < 10.95; const x0 = TM.TX0 + TM.TL * Math.max(ur, 0.02); let y = TM.ROLL_R; for (let i = -12; i <= 12; i++) { const dx = i / 12 * TM.ROLL_R * 0.98, u = (x0 + dx - TM.TX0) / TM.TL; if (u >= 0 && u <= 1) y = Math.max(y, 2 * TM.tubeSect(u, ur)[1] + Math.sqrt(TM.ROLL_R ** 2 - dx * dx)); }
      roller.position.copy(tube.localToWorld(V3(x0, y, 0))).add(V3(-2.6, 1.6, 0.8).multiplyScalar(1 - kin + out)); roller.rotation.set(0, YAW, 0); roller.userData.r.rotation.z = -(x0 - TM.TX0) / TM.ROLL_R; }
    // ---- бачок: крышка, кнопка, уровень ----
    const lk = smoother(seg(t, T_LID, T_LID + 0.6)) * (1 - smoother(seg(t, T_LIDB, T_LIDB + 0.5))); tu.lid.position.set(3.0 * smooth(seg(lk, 0.2, 1)), TM.CY1 + 0.01 + 1.0 * easeOut(lk), TM.CZ - 0.2 * lk); tu.lid.rotation.z = -0.4 * smooth(seg(lk, 0.2, 1));
    const press = smooth(seg(t, T_BTN, T_BTN + 0.12)) * (1 - smooth(seg(t, T_BTN + 0.35, T_BTN + 0.55))); tu.btn.position.y = 0.31 - 0.065 * press; tu.btn.getWorldPosition(btnW);
    const drop1 = smooth(seg(t, T_FL1, 16.45)) * (1 - smooth(seg(t, 16.5, 17.4))), drop2 = smooth(seg(t, T_FL2, 19.2)) * (1 - smooth(seg(t, 19.6, 20.6))); tu.setLevel(lerp(TM.LV_HI, TM.LV_LO, Math.max(drop1, drop2)) + 0.05 * smooth(seg(t, T_SPL, T_SPL + 0.3)));
    tu.C.amp.value = 0.01 + 0.035 * (seg(t, T_SPL, T_SPL + 0.05) * Math.exp(-Math.max(0, t - T_SPL) * 1.6) + 0.6 * smooth(seg(t, 16.45, 16.7)) * (1 - smooth(seg(t, 17.3, 18)))); tu.C.rp.value = seg(t, T_SPL, T_SPL + 0.05) * Math.exp(-Math.max(0, t - T_SPL) * 1.5);
    tu.C.milk.value = 0.22 * smooth(seg(t, 14, 15)) + 0.68 * smooth(seg(t, 16.6, 18.2)) - 0.35 * smooth(seg(t, 18.4, 19.5)); tu.C.tp.value.set(0, TANK.y + 0.1, 0);
    // ---- чаша ----
    const f1 = smooth(seg(t, T_FL1 + 0.05, 16.0)) * (1 - smooth(seg(t, 16.6, 17.2))), f2 = smooth(seg(t, T_FL2 - 0.05, 18.75)) * (1 - smooth(seg(t, 19.75, 20.4))); tu.U.t.value = t; tu.U.flow.value = Math.max(f1, f2); tu.U.clean.value = 0.12 * f1 * 0 + smooth(seg(t, 18.65, 19.95)); tu.U.mint.value = 0.3 * smooth(seg(t, 15.7, 16.4)) + 0.7 * smooth(seg(t, 18.3, 18.8));
    splash.userData.set(t - T_SPL, V3(0, TM.LV_HI - 0.04, TANK.z)); leaves.userData.set(t - 19.72);
    // ---- крупинки пасты ----
    const ck = smooth(seg(t, 16.7, 17.3)) * (1 - smooth(seg(t, 20, 21))); crumbs.visible = ck > 0; if (ck > 0) { CR.forEach((o, i) => { const u = (t * o.v + o.p) % 1, s = o.s * ck * Math.sin(u * Math.PI) + 1e-5; m4.compose(V3(o.x + 0.16 * Math.sin(u * 7 + o.w), TANK.y + 0.25 + (i % 3 ? 1 : -0.8) * u * 0.9, TANK.z + o.z), q0, V3(s, s, s)); if (m4.elements[13] > tu.C.lv.value - 0.1) m4.makeScale(1e-5, 1e-5, 1e-5); crumbs.setMatrixAt(i, m4); }); crumbs.instanceMatrix.needsUpdate = true; }
  }
  let boardKey = '';

  return { render(t) {
    const [, cp, ct, fov] = camAt(t); update(t); const board = t >= T_BOARD && t < T_BACK; toilet.visible = tube.visible = !board;
    { const k = seg(t, T_BOARD + 0.05, 7.95), q = smooth(seg(t, 8.0, 8.2)) * (1 + wobble(t, 8.2, 3, 6) * 0.15), key = board ? k.toFixed(3) + q.toFixed(3) : 'b'; if (key !== boardKey) { boardKey = key; TM.drawBoard(room.userData.board, k, q, !board); } }
    const sz = board ? -11 : -0.5; sun.target.position.set(0, 0, sz); sun.position.set(-5, 12.5, sz + 9);
    const setCam = (c, tt, k) => { c.position.set(...k[1]); const d = Math.hypot(k[1][0] - k[2][0], k[1][1] - k[2][1], k[1][2] - k[2][2]) * 0.0028; c.position.x += Math.sin(tt * 1.1) * d; c.position.y += Math.sin(tt * 1.5 + 2) * d; c.lookAt(...k[2]); c.fov = k[3]; c.updateProjectionMatrix(); c.updateMatrixWorld(); };
    setCam(cam, t, [0, cp, ct, fov]); const pr = camAt(t - 1 / 30); setCam(camPrev, t - 1 / 30, pr);
    if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 38; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
    const a = V3(...ct).project(cam), b = V3(...ct).project(camPrev); const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); const lb = V3(...pr[2]).project(cam); vel.set((a.x - lb.x) * 0.35, (a.y - lb.y) * 0.35); if (Math.hypot(cp[0] - pr[1][0], cp[1] - pr[1][1], cp[2] - pr[1][2]) > 2.2) vel.set(0, 0); if (vel.length() > 0.07) vel.setLength(0.07);
    for (const c of CUTS) { const d = t - c; if (Math.abs(d) < 0.07) vel.set(0.06 * (1 - Math.abs(d) / 0.07), 0); } const vl = vel.length(), ve = Math.max(0, vl - 0.01); if (vl > 0) vel.multiplyScalar(ve / vl); blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel);
    bloom.strength = 0.08; bloom.threshold = 0.96; grade.uniforms.vignette.value = 0.18; setSoftHighlights(soft, false);
    composer.render(); hud.draw(t, cam, { tube, btn: btnW });
  } };
}
