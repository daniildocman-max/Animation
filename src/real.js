// «Стиль 3» — кинореализм. Включается в истории флагом ?style=3 (или ?look=real); в новых историях — const REAL = true.
// Что даёт модуль:
//   realEnv(renderer, scene)       — HDRI-освещение (Poly Haven, CC0), AgX tone mapping
//   pbr(name, repeat)              — PBR-набор текстур (diff + normal + rough) из src/assets/real/<name>_*.jpg
//   loadRealHero(opts)             — реалистичный герой (glTF со скелетом), API как у Char3D: pose(), setFace(), hands[], head …
//   makeRealTree(h, seed)          — дерево: ствол и ветви с корой + тысячи листьев-карточек (userData: crown, roots, h — как makeTree)
//   realHouse(house, wallCol)      — переодеть дом из makeHouse: штукатурка, черепица, стекло
//   RealGrade                      — шейдер цветокоррекции «как с камеры»
//   WhipShader                     — свип-переход (направленный blur + пересвет) и белая вспышка-облако
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { Char3D } from './char3d.js';
import { rng, canvasTex } from './lib.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const REAL_STYLE = () => { const q = new URLSearchParams(location.search); return q.get('style') === '3' || q.get('look') === 'real'; };
const A = './assets/real/';

// ---------------- environment ----------------
// bg: HDR-файл для видимого неба (scene.background), напр. 'sky_partly_cloudy_2k.hdr' — мир «до горизонта»
export async function realEnv(renderer, scene, { hdr = 'sky_partly_cloudy.hdr', intensity = 1.0, exposure = 1.0, bg = null, bgIntensity = 1.0 } = {}) {
  if (bg) { const b = await new RGBELoader().loadAsync(A + bg); b.mapping = THREE.EquirectangularReflectionMapping; scene.background = b; scene.backgroundIntensity = bgIntensity; }
  const tex = await new RGBELoader().loadAsync(A + hdr); tex.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose();
  scene.environment = env; scene.environmentIntensity = intensity;
  const TM = { agx: THREE.AgXToneMapping, aces: THREE.ACESFilmicToneMapping, neutral: THREE.NeutralToneMapping };
  renderer.toneMapping = TM[new URLSearchParams(location.search).get('tm')] ?? THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure;
  for (const f of ['montserrat-cyrillic-800-normal', 'montserrat-latin-800-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  return env;
}

// ---------------- PBR texture sets ----------------
const texCache = new Map(); const TL = new THREE.TextureLoader();
function tex(file, srgb) {
  if (texCache.has(file)) return texCache.get(file);
  const t = TL.load(A + file); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(file, t); return t;
}
const pending = []; // promises of all textures (await realReady() before the first frame)
function tracked(file, srgb, repeat) {
  const base = tex(file, srgb); const t = base.clone(); t.repeat.set(repeat[0], repeat[1]);
  pending.push(new Promise((res) => { if (base.image) res(); else { const iv = setInterval(() => { if (base.image && base.image.complete !== false) { clearInterval(iv); t.needsUpdate = true; res(); } }, 20); } }));
  return t;
}
export const realReady = () => Promise.all(pending).then(() => new Promise((r) => setTimeout(r, 50)));
// opts: color (tint), normalScale, roughness multiplier
export function pbr(name, repeat = [1, 1], o = {}) {
  const rp = Array.isArray(repeat) ? repeat : [repeat, repeat];
  const sx = o.res ? '_' + o.res : '';   // res: '2k' — файлы <name>_diff_2k.jpg и т. д. (чётче вблизи)
  const m = new THREE.MeshStandardMaterial({ map: tracked(`${name}_diff${sx}.jpg`, true, rp), normalMap: tracked(`${name}_nor_gl${sx}.jpg`, false, rp), roughnessMap: tracked(`${name}_rough${sx}.jpg`, false, rp),
    roughness: o.roughness ?? 1, metalness: 0, color: o.color ?? 0xffffff, side: o.side ?? THREE.FrontSide });
  m.normalScale.setScalar(o.normalScale ?? 1); return m;
}

// ---------------- свет и погода ----------------
// Контровой свет: отделяет героя и предметы от фона яркой каймой. Ставится напротив солнца (без теней).
// const rim = addRimLight(scene, sun); … в render(t): rim.update(k)  (k — множитель силы, напр. 1 - гроза)
export function addRimLight(scene, sun, { color = 0xcfe0ff, intensity = 0.9 } = {}) {
  const rim = new THREE.DirectionalLight(color, intensity); scene.add(rim); scene.add(rim.target);
  rim.update = (k = 1) => { const t = sun.target.position; rim.target.position.copy(t);
    rim.position.set(2 * t.x - sun.position.x, Math.max(3, sun.position.y * 0.6), 2 * t.z - sun.position.z); rim.intensity = intensity * k; };
  rim.update(); return rim;
}
// Мокрые поверхности в дождь: темнее и глянцевее (появляются блики и отражения неба). k 0..1, исходные значения запоминаются.
export function setWet(materials, k) {
  for (const m of materials) { const u = m.userData; if (!u.dry) u.dry = { r: m.roughness, c: m.color.clone() };
    m.roughness = u.dry.r * (1 - 0.65 * k); m.color.copy(u.dry.c).multiplyScalar(1 - 0.18 * k); }
}

// ---------------- colour grade ----------------
export const RealGrade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.18 }, grain: { value: 0.007 }, sat: { value: 0.96 }, contrast: { value: 1.04 },
    sharpen: { value: 0.55 }, clarity: { value: 0.22 }, vibrance: { value: 0.35 }, split: { value: 0.5 },
    lift: { value: new THREE.Vector3(0.004, 0.005, 0.01) }, gain: { value: new THREE.Vector3(1.02, 1.0, 0.97) }, ca: { value: 0.0003 }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, ca, flash, fade, vhs, sharpen, clarity, vibrance, split; uniform vec2 res; uniform vec3 lift, gain, flashCol, tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + floor(time*12.0)*13.17) * 43758.5453); } // зерно меняется 12 раз/с, а не каждый кадр — без мерцания
    void main(){ vec2 uv = vUv; vec2 d = uv - 0.5;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      float cab = ca + vhs * 0.006;
      vec3 c = vec3(texture2D(tDiffuse, uv + d * cab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - d * cab).b);
      // резкость (unsharp mask, 1 px) и «clarity» (локальный контраст, ~4 px) — по яркости, без цветных ореолов
      vec3 Y = vec3(0.2126,0.7152,0.0722); vec2 px = 1.0 / res;
      float l0 = dot(c, Y);
      float b1 = dot(texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb
                   + texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb, Y) * 0.25;
      vec2 q = px * 4.0;
      float b4 = dot(texture2D(tDiffuse, uv + vec2(q.x, q.y)).rgb + texture2D(tDiffuse, uv - vec2(q.x, q.y)).rgb
                   + texture2D(tDiffuse, uv + vec2(q.x, -q.y)).rgb + texture2D(tDiffuse, uv - vec2(-q.x, q.y)).rgb, Y) * 0.25;
      float dl = clamp((l0 - b1) * sharpen * 2.0, -0.12, 0.12) + clamp((l0 - b4) * clarity, -0.08, 0.08) * (1.0 - abs(l0 * 2.0 - 1.0));
      c = max(c + dl, 0.0);
      if (vhs > 0.0) c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25));
      float l = dot(c, Y); c = mix(vec3(l), c, sat);
      // вибранс: подтягивает блёклые цвета сильнее, чем уже насыщенные (кожа и яркие цвета не «горят»)
      float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); float cs = (mx - mn) / max(mx, 1e-4);
      c = mix(vec3(l), c, 1.0 + vibrance * (1.0 - cs) * (1.0 - cs));
      c = (c - 0.5) * contrast + 0.5; c = c * gain + lift * (1.0 - c); c *= tint;
      // киношная тонировка: тени чуть в бирюзу, света — в тепло (split 0 — выключить)
      float sl = dot(c, Y); c += split * (vec3(-0.035, 0.006, 0.03) * (1.0 - smoothstep(0.0, 0.45, sl)) + vec3(0.03, 0.008, -0.03) * smoothstep(0.45, 1.0, sl));
      // виньетка: центр нетронут, мягкое затемнение к краям, углы ≈ vignette × 1.4 (0.18 → −25 %), не больше −45 %
      float vr = length(d * vec2(0.85, 1.0)) / 0.656; float vk = smoothstep(0.25, 1.05, vr);
      c *= 1.0 - min(vignette * 1.4 * vk * vk, 0.45);
      float g = h(vUv * res) - 0.5; c += g * (grain + vhs * 0.08) * (1.0 - l * 0.6);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
};

// ---------------- motion blur для перелётов (keyCamera → vel) и облачная вспышка (cloud — только по прямой просьбе) ----------------
// vel — направленный motion-blur (доля кадра), white — пересвет к белому, cloud 0..1 — белая «облачная» вспышка
export const WhipShader = {
  uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() }, white: { value: 0 }, cloud: { value: 0 }, time: { value: 0 }, aspect: { value: 0.5625 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 vel; uniform float white, cloud, time, aspect; varying vec2 vUv;
    float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }
    void main(){ vec4 c = vec4(0.0);
      if (length(vel) > 0.0005) { for (int i = 0; i < 16; i++) { float k = float(i) / 15.0 - 0.5; c += texture2D(tDiffuse, vUv + vel * k); } c /= 16.0; } else c = texture2D(tDiffuse, vUv);
      c.rgb = mix(c.rgb, vec3(1.6), white);
      if (cloud > 0.0) { vec2 q = vec2(vUv.x, vUv.y / aspect) * 2.2; float n = fbm(q + vec2(time * 0.15, time * 0.05)); float r = length((vUv - 0.5) * vec2(1.0, 0.7));
        float m = smoothstep(n - 0.25, n + 0.05, cloud * 1.35 - r * 0.35); c.rgb = mix(c.rgb, vec3(1.45, 1.42, 1.38), m); }
      gl_FragColor = c; }`,
};



// ---------------- КАМЕРА КАК В СТИЛЕ 1 (основной вариант для стиля 3 — docs/reference_style3_5_videos.md §0) ----------------
// Один непрерывный мир без склеек. Ключи как в историях стиля 1 (`CK` в fridge.js/mine.js):
//   [t, pos, target, fov]          — плавный проезд/наезд к этой точке (smootherstep: мягкий старт и остановка)
//   [t, pos, target, fov, 'whip']  — быстрый перелёт к этой точке (easeInOutCubic) с motion blur по ходу движения
// pos/target — [x,y,z] или функция (t) => [x,y,z] (вести идущего героя). Между перелётами — удержание или медленный наезд.
//   const camAt = keyCamera(CK, { beats: [T_HIT] });               // beats — лёгкие наезды-толчки на ключевых словах/ударах
//   const blur = new ShaderPass(WhipShader); composer.addPass(blur);  // после bloom, до OutputPass
//   в render(t): camAt(t, cam, blur);                              // ставит камеру, крен-«дыхание» и motion blur
export function keyCamera(CK, { beats = [], breathe = true, blurK = 1.2 } = {}) {
  const val = (v, t) => (typeof v === 'function' ? v(t) : v);
  const whipK = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const at = (t) => { if (t <= CK[0][0]) return [val(CK[0][1], t), val(CK[0][2], t), CK[0][3]];
    for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
      if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? whipK(u) : sm(u); const pa = val(a[1], t), pb = val(b[1], t), ta = val(a[2], t), tb = val(b[2], t);
        return [pa.map((v, j) => v + (pb[j] - v) * k), ta.map((v, j) => v + (tb[j] - v) * k), a[3] + (b[3] - a[3]) * k]; } }
    const L = CK[CK.length - 1]; return [val(L[1], t), val(L[2], t), L[3]]; };
  const prev = new THREE.PerspectiveCamera(), fp = new THREE.Vector3(), A = new THREE.Vector3(), Bv = new THREE.Vector3();
  const place = (c, t, p, tg, fov) => { c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...tg); let pk = 0; for (const bt of beats) if (t >= bt && t < bt + 0.8) pk = Math.max(pk, Math.exp(-(t - bt) * 6) * (1 - Math.exp(-(t - bt) * 40)));
    c.fov = fov * (1 - 0.085 * pk); if (breathe) c.rotateZ(Math.sin(t * 0.9) * 0.012 + Math.sin(t * 0.37 + 1) * 0.01); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
  const f = (t, cam, blur) => {
    const [p, tg, fov] = at(t); place(cam, t, p, tg, fov);
    if (blur) { const [p0, t0, fov0] = at(t - 1 / 30); prev.aspect = cam.aspect; place(prev, t - 1 / 30, p0, t0, fov0);
      fp.set(...tg); A.copy(fp).project(cam); Bv.copy(fp).project(prev); const vel = new THREE.Vector2((Bv.x - A.x) * 0.5, (Bv.y - A.y) * 0.5);
      if (vel.length() > 0.08) vel.setLength(0.08); if (Math.hypot(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]) > 3) vel.set(0, 0);
      // размытие только на быстрых движениях (перелёты): медленные проезды и стоящие планы остаются резкими
      const vl = vel.length(), ve = Math.max(0, vl - 0.012); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-blurK); if (blur.uniforms.white) blur.uniforms.white.value = 0; if (blur.uniforms.cloud) blur.uniforms.cloud.value = 0; }
    return { pos: p, target: tg, fov };
  };
  f.at = at; return f;
}

// ---------------- ПЛАВНАЯ КАМЕРА-СПЛАЙН (альтернатива: длинные пролёты без перелётов; см. §0) ----------------
// smoothCamera(keys) — пролёт камеры через ключевые точки по гладкой траектории: скорость меняется без рывков
// (кубический сплайн Эрмита с касательными Катмулла–Рома по времени), в первой и последней точке — мягкий старт и остановка.
// Ключ: { t, pos: [x,y,z], target: [x,y,z], fov, roll (рад), hold: true — камера плавно замирает в этой точке }.
// pos/target могут быть функциями (t) => [x,y,z], чтобы ключ «держал» движущегося героя.
//   const camAt = smoothCamera([{ t: 0, pos: [8, 6, 12], target: [0, 1, 0], fov: 45 }, { t: 4, pos: [2, 1.6, 4], target: [0, 1.4, 0], fov: 40 }]);
//   в render(t): camAt(t, cam);   // ставит position, lookAt, fov, roll и updateProjectionMatrix()
export function smoothCamera(keys, { drift = 0.004 } = {}) {
  const K = keys.slice().sort((a, b) => a.t - b.t).map((k) => ({ roll: 0, ...k })); let lastFov = K.find((k) => k.fov != null)?.fov ?? 45; for (const k of K) { if (k.fov == null) k.fov = lastFov; lastFov = k.fov; }
  const val = (k, f, t) => { const v = k[f]; return typeof v === 'function' ? v(t) : v; };
  const herm = (t, f, n) => {
    if (t <= K[0].t) return val(K[0], f, t); const L = K.length - 1; if (t >= K[L].t) return val(K[L], f, t);
    let i = 0; while (K[i + 1].t < t) i++; const a = K[i], b = K[i + 1], h = b.t - a.t, s = (t - a.t) / h;
    const pa = val(a, f, t), pb = val(b, f, t);
    const tan = (j) => { const k = K[j]; if (k.hold || j === 0 || j === L) return null; const p0 = val(K[j - 1], f, t), p1 = val(K[j + 1], f, t), dt = K[j + 1].t - K[j - 1].t;
      return n === 1 ? (p1 - p0) / dt : p0.map((x, c) => (p1[c] - x) / dt); };
    const ma = tan(i), mb = tan(i + 1); const s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    if (n === 1) return h00 * pa + h10 * h * (ma ?? 0) + h01 * pb + h11 * h * (mb ?? 0);
    return pa.map((x, c) => h00 * x + h10 * h * (ma ? ma[c] : 0) + h01 * pb[c] + h11 * h * (mb ? mb[c] : 0)); };
  return (t, cam) => {
    const p = herm(t, 'pos', 3), tg = herm(t, 'target', 3), fov = herm(t, 'fov', 1), roll = herm(t, 'roll', 1);
    // «дыхание» камеры: очень медленный дрейф (доли процента расстояния), чтобы кадр не замирал мёртво
    const d = Math.hypot(p[0] - tg[0], p[1] - tg[1], p[2] - tg[2]) * drift;
    cam.position.set(p[0] + Math.sin(t * 0.37) * d, p[1] + Math.sin(t * 0.29 + 1.3) * d * 0.6, p[2] + Math.sin(t * 0.23 + 2.1) * d * 0.5);
    cam.up.set(0, 1, 0); cam.lookAt(tg[0], tg[1], tg[2]); if (roll) cam.rotateZ(roll); cam.fov = fov; cam.updateProjectionMatrix();
    return { pos: p, target: tg, fov, roll };
  };
}
// Планы стиля 3 (эталон — stories/house_test.js). Каждый план — свой непрерывный пролёт smoothCamera длиной 3–6 с,
// цель камеры — на главном действии (оно в центре кадра). На стыке планов — растворение 2*dh с (оба мира и обе камеры
// продолжают двигаться), а не подъём камеры в небо и не склейка.
//   const SHOTS = [{ t0: -1, t1: 9.26, cam: smoothCamera([...]) }, { t0: 9.26, t1: 99, cam: smoothCamera([...]) }];
//   const dissolve = makeDissolve(renderer, composer, W, H);
//   в render(T): renderShots(T, SHOTS, dissolve, (T, tw, camF) => { /* мир в момент tw, camF(T, cam) */ }, composer); hud.draw(T);
// body(T, tw, camF): tw — время мира (у прошлого плана замирает на его конце, чтобы состояние «до» не переключилось раньше).
export function renderShots(T, shots, dissolve, body, composer, { dh = 0.35 } = {}) {
  let i = shots.findIndex((g) => T >= g.t0 && T < g.t1); if (i < 0) i = T < shots[0].t0 ? 0 : shots.length - 1;
  const Ts = shots[i].t0, Tn = shots[i].t1, k = (a) => { const x = Math.min(1, Math.max(0, (T - a + dh) / (2 * dh))); return x * x * (3 - 2 * x); };
  if (i > 0 && T < Ts + dh) dissolve(k(Ts), () => body(T, Math.min(T, Ts - 1e-3), shots[i - 1].cam), () => body(T, T, shots[i].cam));
  else if (i < shots.length - 1 && T > Tn - dh) dissolve(k(Tn), () => body(T, T, shots[i].cam), () => body(T, Math.max(T, Tn + 1e-3), shots[i + 1].cam));
  else { body(T, T, shots[i].cam); composer.render(); }
}
// Растворение (dissolve) между двумя планами — мягкая смена места вместо свипа и вспышки.
//   const dissolve = makeDissolve(renderer, composer, W, H);
//   в render(t): dissolve(k, () => camA(t, cam), () => camB(t, cam));  // k 0..1 (например smooth(seg(t, T - 0.4, T + 0.4)))
// При k = 0 или 1 рендерит один план (без лишней работы). setA/setB могут менять не только камеру, но и свет/видимость.
export function makeDissolve(renderer, composer, W, H) {
  const keep = new THREE.WebGLRenderTarget(W, H);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: null } }, vertexShader: vs, fragmentShader: 'uniform sampler2D a; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv); }', depthTest: false, depthWrite: false }));
  const mix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 } }, vertexShader: vs,
    fragmentShader: 'uniform sampler2D a, b; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(a, vUv), texture2D(b, vUv), k); }', depthTest: false, depthWrite: false }));
  return (k, setA, setB) => {
    if (k <= 0.001) { setA(); composer.render(); return; } if (k >= 0.999) { setB(); composer.render(); return; }
    const toScreen = composer.renderToScreen; composer.renderToScreen = false;
    setA(); composer.render(); copy.material.uniforms.a.value = composer.readBuffer.texture; renderer.setRenderTarget(keep); copy.render(renderer);
    setB(); composer.render(); mix.material.uniforms.a.value = keep.texture; mix.material.uniforms.b.value = composer.readBuffer.texture; mix.material.uniforms.k.value = k;
    renderer.setRenderTarget(null); mix.render(renderer); composer.renderToScreen = toScreen;
  };
}

// ---------------- realistic tree ----------------
let leafTexC = null;
function leafTex() {
  if (leafTexC) return leafTexC;
  leafTexC = canvasTex(512, 512, (g, w, h) => {
    const r = rng(91); g.clearRect(0, 0, w, h);
    // веточек в текстуре нет: на фоне неба они торчали чёрной «паутиной» (ветви у дерева — отдельной геометрией)
    for (let i = 0; i < 150; i++) {
      const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 215; const x = w / 2 + Math.cos(a) * rr, y = h * 0.47 + Math.sin(a) * rr * 0.95;
      const L = 30 + r() * 26, W = L * (0.42 + r() * 0.12), rot = r() * Math.PI * 2;
      const hue = 90 + r() * 20, sat = 38 + r() * 16, lit = 23 + r() * 13;   // спокойная оливковая листва, малый разброс яркости
      g.save(); g.translate(x, y); g.rotate(rot);
      const gr = g.createLinearGradient(-W, 0, W, 0); gr.addColorStop(0, `hsl(${hue},${sat}%,${lit - 3}%)`); gr.addColorStop(0.5, `hsl(${hue},${sat}%,${lit + 3}%)`); gr.addColorStop(1, `hsl(${hue},${sat}%,${lit - 2}%)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -L / 2); g.bezierCurveTo(W, -L * 0.25, W * 0.8, L * 0.3, 0, L / 2); g.bezierCurveTo(-W * 0.8, L * 0.3, -W, -L * 0.25, 0, -L / 2); g.fill();
      g.strokeStyle = `hsla(${hue},${sat}%,${lit + 8}%,0.35)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -L / 2 + 2); g.lineTo(0, L / 2 - 2); g.stroke();
      g.restore();
    }
  }, [1, 1]);
  leafTexC.premultiplyAlpha = false; return leafTexC;
}
let barkM = null;
// Листва: нормали «от центра кроны» (крона освещается как мягкий объём, без ряби отдельных листьев; 0.62 — доля сферы,
// остальное — собственная нормаль карточки), обе стороны карточки — одна нормаль, мягкие края листьев (alpha-to-coverage, MSAA)
export function makeLeafMat(center, radii) {
  const m = new THREE.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8, color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.crownC = { value: center }; sh.uniforms.crownR = { value: radii };
    sh.vertexShader = 'uniform vec3 crownC, crownR; varying float vDepth;\n' + sh.vertexShader.replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
      { vec3 lp = (instanceMatrix * vec4(position, 1.0)).xyz; vec3 sn = normalize((lp - crownC) / crownR);
        vec3 cn = normalize(mat3(instanceMatrix) * objectNormal); cn *= sign(dot(cn, sn) + 1e-4);
        transformedNormal = normalMatrix * normalize(mix(cn, sn, 0.62)); vDepth = length((lp - crownC) / crownR); }`);
    sh.fragmentShader = 'varying float vDepth;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>',
      'float faceDirection = gl_FrontFacing ? 1.0 : -1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      // лёгкий «просвет» листвы: теневая сторона кроны не проваливается в черноту
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.02;')
      // глубина кроны: листья внутри темнее наружных (самозатенение) — объём и глубина вместо плоского пятна
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.35, 1.0, vDepth));');
  };
  m.customProgramCacheKey = () => 'leafCrown';
  return m;
}
export function makeRealTree(h = 4.5, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed * 7 + 3);
  barkM = barkM || pbr('bark_brown_02', [1, 2.5]);
  const cw = h * 0.34, ch = h * 0.3, cy = h * 0.22;
  const leafM = makeLeafMat(new THREE.Vector3(0, cy, 0), new THREE.Vector3(cw, ch, cw));
  const crown = new THREE.Group(); crown.position.y = h * 0.4; g.add(crown);
  // trunk: bent tube
  const tPts = []; for (let i = 0; i <= 6; i++) { const u = i / 6; tPts.push(new THREE.Vector3(Math.sin(u * 2.3 + seed) * 0.12 * u, u * h * 0.62, Math.cos(u * 1.7 + seed) * 0.1 * u)); }
  const trunkR = 0.085 * h / 4 + 0.04; const tube = (pts, r0, r1, seg = 10) => { const c = new THREE.CatmullRomCurve3(pts); const geo = new THREE.TubeGeometry(c, 16, 1, seg, false); const p = geo.attributes.position; const n = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const k = Math.floor(i / (seg + 1)) / 16; const cp = c.getPointAt(Math.min(k, 1)); n.set(p.getX(i), p.getY(i), p.getZ(i)).sub(cp); const rr = r0 + (r1 - r0) * k; n.setLength(rr * (1 + 0.08 * Math.sin(i * 1.7))); p.setXYZ(i, cp.x + n.x, cp.y + n.y, cp.z + n.z); } geo.computeVertexNormals(); return geo; };
  const trunk = new THREE.Mesh(tube(tPts, trunkR * 1.5, trunkR * 0.55), barkM); g.add(trunk);
  // main branches inside the crown
  const top = tPts[6]; const nb = 5 + Math.floor(r() * 3); const tips = [];
  for (let k = 0; k < nb; k++) { const a = k / nb * Math.PI * 2 + r() * 0.6, el = 0.5 + r() * 0.6, L = h * (0.3 + r() * 0.15);
    const y0 = h * (0.32 + r() * 0.3); const p0 = new THREE.Vector3(Math.sin(y0 / h * 2.3 + seed) * 0.08, y0, 0); const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    const p1 = p0.clone().addScaledVector(dir, L * 0.5).add(new THREE.Vector3(0, L * 0.1, 0)), p2 = p0.clone().addScaledVector(dir, L);
    const b = new THREE.Mesh(tube([p0, p1, p2], trunkR * 0.55, trunkR * 0.15, 7), barkM); b.position.y = -h * 0.4; crown.add(b); tips.push(p2.clone().add(new THREE.Vector3(0, -h * 0.4, 0))); }
  tips.push(new THREE.Vector3(top.x, top.y - h * 0.4, top.z));
  // leaf cards clustered around branch tips + a fuller crown ellipsoid
  const N = 950; const cards = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leafM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    if (i % 3 === 0) { const t = tips[i % tips.length]; p.set(t.x + (r() - 0.5) * h * 0.22, t.y + (r() - 0.3) * h * 0.16, t.z + (r() - 0.5) * h * 0.22); }
    else { let x, y, z; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1); const sh = Math.pow(x * x + y * y + z * z, 0.3); p.set(x / sh * cw * (0.6 + 0.4 * r()), cy + y / sh * ch * (0.6 + 0.4 * r()), z / sh * cw * (0.6 + 0.4 * r())); }
    e.set(r() * Math.PI * 2, r() * Math.PI * 2, r() * Math.PI * 2); q.setFromEuler(e); const sz = h * (0.115 + r() * 0.06); s.set(sz, sz, sz); m4.compose(p, q, s); cards.setMatrixAt(i, m4);
    const shade = 0.72 + 0.28 * r(); col.setRGB(shade * (0.96 + r() * 0.06), shade, shade * (0.9 + r() * 0.06));   // объём даёт освещение, здесь — только лёгкий разброс cards.setColorAt(i, col);
  }
  cards.castShadow = true; cards.receiveShadow = true; crown.add(cards);
  trunk.castShadow = true; trunk.receiveShadow = true; crown.children.forEach((c) => { c.castShadow = true; c.receiveShadow = true; });
  // roots (visible when ripped out)
  const roots = new THREE.Group(); for (let k = 0; k < 6; k++) { const a = k * 1.05 + r(); const p0 = new THREE.Vector3(0, 0.05, 0), p1 = new THREE.Vector3(Math.cos(a) * 0.4, -0.25, Math.sin(a) * 0.4), p2 = new THREE.Vector3(Math.cos(a) * 0.8, -0.7, Math.sin(a) * 0.8); roots.add(new THREE.Mesh(tube([p0, p1, p2], trunkR * 0.7, trunkR * 0.1, 6), barkM)); }
  roots.visible = false; g.add(roots);
  g.userData = { crown, roots, h }; return g;
}

// ---------------- house restyle ----------------
let roofM = null;
// Материалы дома (2k-текстуры Poly Haven, CC0):
//   крыша — глиняная черепица в реальном масштабе (≈2,8 м на текстуру; у ExtrudeGeometry UV в метрах), ряды — вниз по скату;
//   фронтоны — штукатурка (не черепица); стены — штукатурка с лёгким загрязнением к низу; цоколь — камень; труба — кирпич.
function grime(m) {   // стена темнее у земли (брызги, сырость) и чуть темнее под самым карнизом
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying float vGy;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGy = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = 'varying float vGy;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.15, 1.3, vGy));');
  };
  m.customProgramCacheKey = () => 'plasterGrime'; return m;
}
let gableC = new Map();
export function realHouse(house, wallCol) {
  if (!roofM) { roofM = pbr('clay_roof_tiles_02', [1 / 2.8, 1 / 2.8], { normalScale: 1.8, res: '2k', roughness: 0.95 });
    for (const k of ['map', 'normalMap', 'roughnessMap']) { roofM[k].rotation = Math.PI / 2; } }
  const wc = new THREE.Color(wallCol).lerp(new THREE.Color(0xffffff), 0.25);
  if (!gableC.has(wallCol)) gableC.set(wallCol, grime(pbr('painted_plaster_wall', [1 / 2.5, 1 / 2.5], { color: wc, normalScale: 1.4, res: '2k' })));
  const gable = gableC.get(wallCol);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x223038, roughness: 0.05, metalness: 0.0, ior: 1.5, reflectivity: 0.6, envMapIntensity: 1.4 });
  house.traverse((m) => {
    if (!m.isMesh) return; const mat = m.material;
    if (m.geometry.type === 'ExtrudeGeometry') { m.material = [gable, roofM]; return; }   // группы ExtrudeGeometry: 0 — торцы (фронтоны), 1 — скаты
    const P = m.geometry.parameters;
    if (mat.map && P) { m.material = grime(pbr('painted_plaster_wall', [Math.max(1, P.width / 2.5), Math.max(1, P.height / 2.5)], { color: wc, normalScale: 1.4, res: '2k' })); return; }
    if (mat.emissive && mat.color.getHex() === 0x8ab8e8) { m.material = glass; return; }
    if (P && mat.color && mat.color.getHex() === 0x8a8478) { m.material = pbr('castle_wall_slates', [Math.max(1, P.width / 1.4), Math.max(0.25, P.height / 1.4)], { color: 0xd8d0c4, normalScale: 1.5, res: '2k' }); return; }   // цоколь
    if (P && mat.color && mat.color.getHex() === 0x8a4a3a) { m.material = pbr('red_brick_03', [P.width / 1.0, P.height / 1.0], { normalScale: 1.3 }); return; }   // труба
    if (mat.isMeshStandardMaterial) { mat.roughness = Math.max(mat.roughness, 0.6); }
  });
  return house;
}

// ---------------- hair & cap (in Char3D head coordinates: skull centre (0,0.3,0), radius 0.3, face +z) ----------------
function strandTex(seed, base) {
  return canvasTex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, L = 20 + r() * 50; const l = r(); g.strokeStyle = l > 0.6 ? 'rgba(255,230,200,0.10)' : 'rgba(0,0,0,0.22)'; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 10, y + L * 0.5, x + (r() - 0.5) * 16, y + L); g.stroke(); } }, [3, 2]);
}
export function makeHairCap(col = 0x5a3a24) {
  const c = '#' + new THREE.Color(col).getHexString(THREE.SRGBColorSpace);
  const m = new THREE.MeshStandardMaterial({ map: strandTex(5, c), roughness: 0.55, color: 0xffffff });
  m.map.colorSpace = THREE.SRGBColorSpace; m.bumpMap = m.map; m.bumpScale = 1.5;
  // short haircut: sphere shell cut along a hairline (high on the forehead, lower at the sides, down to the nape at the back)
  const R = 0.312; const geo = new THREE.SphereGeometry(R, 96, 48, 0, Math.PI * 2, 0, Math.PI * 0.75); const P = geo.attributes.position; const v = new THREE.Vector3();
  const lim = (f) => Math.PI * (0.54 - 0.11 * Math.max(0, f) + 0.08 * Math.max(0, -f)) - Math.PI * 0.07 * Math.max(0, f) * Math.max(0, f);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const hz = Math.hypot(v.x, v.z); if (hz < 1e-6) continue; const phi = Math.atan2(v.x, v.z); const th = Math.acos(Math.max(-1, Math.min(1, v.y / R))); const L = lim(v.z / hz);
    if (th > L) { P.setXYZ(i, Math.sin(L) * Math.sin(phi) * R, Math.cos(L) * R, Math.sin(L) * Math.cos(phi) * R); } }
  geo.computeVertexNormals(); const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(0, 0.29, -0.035); mesh.scale.set(1.04, 1.02, 1.2); mesh.castShadow = true; return mesh;
}
export function makeRealCap(col = 0xc8282a) {
  const g = new THREE.Group(); const base = '#' + new THREE.Color(col).getHexString(THREE.SRGBColorSpace);
  const tw = canvasTex(256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) for (let x = (y % 6); x < w; x += 6) { c.fillStyle = 'rgba(0,0,0,0.10)'; c.fillRect(x, y, 3, 2); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x + 3, y + 1, 2, 1); } }, [6, 3]);
  const m = new THREE.MeshStandardMaterial({ map: tw, bumpMap: tw, bumpScale: 0.8, roughness: 0.85 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.33, 48, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), m); dome.scale.set(1.0, 0.78, 1.08); g.add(dome);
  // seams (6 panels) + button
  const seamM = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.6), roughness: 0.9 });
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.332, 0.003, 4, 40, Math.PI / 2), seamM); s.rotation.set(0, i * Math.PI / 3, Math.PI / 2); s.scale.set(0.78, 1.0, 1.0); const w = new THREE.Group(); w.scale.set(1.0, 1.0, 1.08); w.add(s); g.add(w); }
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), m); btn.position.y = 0.255; btn.scale.y = 0.5; g.add(btn);
  // curved brim
  const bs = new THREE.Shape(); bs.absarc(0, 0, 0.3, Math.PI * 0.12, Math.PI * 0.88, false); bs.absarc(0, 0.05, 0.6, Math.PI * 0.72, Math.PI * 0.28, true);
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 24 });
  bg.rotateX(Math.PI / 2); const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) - x * x * 0.55); } bg.computeVertexNormals();
  const brim = new THREE.Mesh(bg, m); brim.position.set(0, 0.012, -0.02); brim.rotation.x = 0.1; g.add(brim);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}

// ---------------- realistic hero ----------------
// Recolour the outfit of the stock avatar (pixels → hero palette) and drop unwanted parts (rose, hat) by texture colour.
function imgCanvas(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return { c, g, d: g.getImageData(0, 0, c.width, c.height) }; }
let FLIPV = false; // glTF UV origin = top-left of the image
function dropTris(mesh, test) {
  const tx = mesh.material.map; const { c, d } = imgCanvas(tx.image); const uv = mesh.geometry.attributes.uv; const idx = mesh.geometry.index; const keep = [];
  for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i), b = idx.getX(i + 1), e = idx.getX(i + 2); const u = (uv.getX(a) + uv.getX(b) + uv.getX(e)) / 3, v = (uv.getY(a) + uv.getY(b) + uv.getY(e)) / 3;
    const px = Math.min(c.width - 1, Math.max(0, Math.floor(u * c.width))), py = Math.min(c.height - 1, Math.max(0, Math.floor((FLIPV ? 1 - v : v) * c.height))); const o = (py * c.width + px) * 4;
    if (!test(d.data[o], d.data[o + 1], d.data[o + 2], u, v)) keep.push(a, b, e); }
  mesh.geometry.setIndex(keep);
}
function recolor(mesh, fn) {
  const tx = mesh.material.map; const { c, g, d } = imgCanvas(tx.image); const D = d.data;
  for (let i = 0; i < D.length; i += 4) { const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width); const o = fn(D[i] / 255, D[i + 1] / 255, D[i + 2] / 255, px / c.width, py / c.height); D[i] = o[0] * 255; D[i + 1] = o[1] * 255; D[i + 2] = o[2] * 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = tx.flipY; t.anisotropy = 8; mesh.material.map = t; mesh.material.needsUpdate = true;
}
const lumOf = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
export async function loadRealHero(o = {}) {
  const gl = await new GLTFLoader().loadAsync(A + (o.file || 'hero.glb'));
  return new RealChar(gl.scene, o);
}
export class RealChar {
  constructor(model, o) {
    this.o = o = { height: 1.76, jacket: [0.93, 0.66, 0.12], under: [0.16, 0.17, 0.19], jeans: [0.16, 0.24, 0.4], hair: 0x5a3a24, ...o };
    const root = this.group = new THREE.Group(); root.add(model); this.model = model;
    const meshes = {}; model.traverse((m) => { if (m.isMesh) { meshes[m.name] = m; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
    this.meshes = meshes;
    // ---- outfit ----
    if (meshes.Wolf3D_Beard) meshes.Wolf3D_Beard.visible = false;
    const hw = meshes.Wolf3D_Headwear; if (hw && o.hairCap !== false) hw.visible = false; if (hw) { dropTris(hw, (r, g, b) => g >= r - 2 && b < g - 7); recolor(hw, (r, g, b) => { const k = Math.min(1.6, lumOf(r, g, b) / 0.2); const c = new THREE.Color(o.hair).convertLinearToSRGB(); return [c.r * k, c.g * k, c.b * k]; }); hw.material.metalness = 0; hw.material.roughness = 0.6; }
    const top = meshes.Wolf3D_Outfit_Top; if (top) {
      dropTris(top, (r, g, b) => r - g > 110 || g > r + 40);
      if (o.noBow === true) dropTris(top, (r, g, b, u, v) => u > 0.24 && u < 0.46 && v > 0.33 && v < 0.6);
      const J = o.jacket, U = o.under;
      recolor(top, (r, g, b, u, v) => { const l = lumOf(r, g, b);
        const dark = () => { const k = 0.8 + (l - 0.5) * 0.5; return [U[0] * k, U[1] * k, U[2] * k]; };
        if (u > 0.74 && v < 0.24) return dark();                                     // shirt cuffs
        if (u > 0.63 && u < 0.75 && v > 0.22 && v < 0.53 && l < 0.33) return [r * 0.8, g * 0.8, b * 0.8]; // jacket buttons
        if (u < 0.47 && b > g - 0.01) return dark();                                 // shirt, vest, collar
        const k = Math.min(1.25, Math.max(0.55, l / 0.55)); return [J[0] * k, J[1] * k, J[2] * k]; }); // jacket → yellow
      top.material.roughness = 0.85; top.material.metalness = 0; }
    const bot = meshes.Wolf3D_Outfit_Bottom; if (bot) { const Jn = o.jeans; recolor(bot, (r, g, b) => { const k = Math.min(1.4, lumOf(r, g, b) / 0.5); return [Jn[0] * k, Jn[1] * k, Jn[2] * k]; }); bot.material.metalness = 0; bot.material.roughness = 0.9; }
    for (const n of ['Wolf3D_Outfit_Footwear']) if (meshes[n]) { meshes[n].material.metalness = 0; }
    for (const n of ['Wolf3D_Head', 'Wolf3D_Body']) if (meshes[n]) { const m = meshes[n].material; m.roughness = 0.58; m.metalness = 0; }
    // ---- scale to height ----
    root.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(model); model.scale.multiplyScalar(o.height / (bb.max.y - bb.min.y)); model.position.y -= bb.min.y * o.height / (bb.max.y - bb.min.y);
    root.updateMatrixWorld(true);
    // ---- bones ----
    const B = {}; model.traverse((b) => { if (b.isBone) B[b.name.replace('mixamorig:', '')] = b; }); this.B = B;
    this.bones = []; model.traverse((b) => { if (b.isBone) this.bones.push(b); });
    const wq = (n) => n.getWorldQuaternion(new THREE.Quaternion()), wp = (n) => n.getWorldPosition(new THREE.Vector3());
    for (const b of this.bones) { b.userData.restQ = b.quaternion.clone(); b.userData.restP = b.position.clone(); }
    this.rootQ = wq(B.Hips.parent); // static ancestor orientation
    const down = new THREE.Vector3(0, -1, 0); const align = (b, child) => new THREE.Quaternion().setFromUnitVectors(wp(child).sub(wp(b)).normalize(), down);
    const AL = {};
    for (const s of ['Left', 'Right']) {
      AL[s + 'Arm'] = align(B[s + 'Arm'], B[s + 'ForeArm']); AL[s + 'ForeArm'] = align(B[s + 'ForeArm'], B[s + 'Hand']); AL[s + 'Hand'] = align(B[s + 'Hand'], B[s + 'HandMiddle1']);
      AL[s + 'UpLeg'] = align(B[s + 'UpLeg'], B[s + 'Leg']); AL[s + 'Leg'] = align(B[s + 'Leg'], B[s + 'Foot']); AL[s + 'Foot'] = AL[s + 'Leg'].clone();
    }
    this.Aq = {}; for (const n of BONES) this.Aq[n] = (AL[n] || new THREE.Quaternion()).multiply(wq(B[n]));
    this.hipScale = wp(B.Hips).y / 0.98; // Char3D hip height → real
    const hipsParentWS = B.Hips.parent.getWorldScale(new THREE.Vector3()).x; this.hipsParentWS = hipsParentWS;
    // ---- fingers: curl axis across the knuckles ----
    this.fingers = [[], []];
    for (const [si, s] of [[0, 'Right'], [1, 'Left']]) {
      const across = wp(B[s + 'HandIndex1']).sub(wp(B[s + 'HandPinky1'])).normalize();
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (let k = 1; k <= 3; k++) { const b = B[s + 'Hand' + f + k]; if (!b) continue; const ax = across.clone().applyQuaternion(wq(b).invert()); this.fingers[si].push({ b, ax, w: k === 1 ? 0.9 : 1.1, thumb: false }); }
      for (let k = 1; k <= 3; k++) { const b = B[s + 'HandThumb' + k]; if (!b) continue; const hd = wp(B[s + 'HandMiddle1']).sub(wp(B[s + 'Hand'])).normalize(); const ax = hd.applyQuaternion(wq(b).invert()); this.fingers[si].push({ b, ax, w: 0.35, thumb: true }); }
    }
    this.grip = [0.85, 0.85]; this.fingerSign = [1, 1];
    // ---- proxy Char3D (pose maths only, never rendered) ----
    this.proxy = new Char3D({ smooth: false });
    // ---- attachment frames that mimic Char3D's hands/head (scale 0.74 = old hero scale) ----
    const S0 = o.attachScale ?? 0.74;
    this.hands = []; this.arms = []; this.elbows = []; this.legs = []; this.knees = []; this.feet = [];
    for (const [i, s] of [[0, 'Right'], [1, 'Left']]) {
      const b = B[s + 'Hand']; const h = new THREE.Group(); const ws = b.getWorldScale(new THREE.Vector3()).x;
      h.quaternion.copy(this.Aq[s + 'Hand']).invert(); h.position.set(0, -0.045, 0.0).applyQuaternion(this.Aq[s + 'Hand'].clone().invert()).divideScalar(ws); h.scale.setScalar(S0 / ws); b.add(h); this.hands[i] = h;
      this.arms[i] = B[s + 'Arm']; this.elbows[i] = B[s + 'ForeArm']; this.legs[i] = B[s + 'UpLeg']; this.knees[i] = B[s + 'Leg']; this.feet[i] = B[s + 'Foot'];
    }
    { const b = B.Head; const ws = b.getWorldScale(new THREE.Vector3()).x; const hp = wp(b);
      // fit Char3D's skull sphere to the real head mesh (bind pose): width → radius, top of the head → centre height
      const hm = meshes.Wolf3D_Head; const bb = new THREE.Box3(); const pv = new THREE.Vector3(); const pa = hm.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) { pv.fromBufferAttribute(pa, i).applyMatrix4(hm.matrixWorld); if (pv.y > hp.y + 0.02) bb.expandByPoint(pv); }
      const rad = (bb.max.x - bb.min.x) / 2; const k = rad / 0.3 * (o.headFit ?? 1.0);
      const ctr = new THREE.Vector3((bb.max.x + bb.min.x) / 2, bb.max.y - rad * 1.02, (bb.max.z + bb.min.z) / 2 - rad * 0.05);
      const org = ctr.clone().add(new THREE.Vector3(0, -0.3 * k, 0)); // Char3D: skull centre 0.3 above the head origin
      const h = new THREE.Group(); const inv = this.Aq.Head.clone().invert(); h.quaternion.copy(inv); h.position.copy(org.sub(hp)).applyQuaternion(inv).divideScalar(ws); h.scale.setScalar(k / ws); b.add(h); this.head = h; this.headK = k; this.headBox = bb; }
    if (o.hairCap !== false) { this.hairCap = makeHairCap(o.hair); this.head.add(this.hairCap); this.shrinkWrap(this.hairCap, meshes.Wolf3D_Head, o.hairThick ?? 0.007); }
    this.spine = B.Spine2; this.hips = B.Hips;
    this.hair = new THREE.Group(); // Char3D compatibility (spiky hair toggles are no-ops)
    this.faceMesh = null; this.face = { eyes: 'open', mouth: 'flat', brow: null };
    this.morphs = []; model.traverse((m) => { if (m.isMesh && m.morphTargetDictionary) this.morphs.push(m); });
    this._q = new THREE.Quaternion(); this.pose({}); this.setFace({});
  }
  // project a shell mesh (child of this.head) onto the head surface + thickness (bind pose)
  shrinkWrap(shell, head, thick) {
    this.group.updateMatrixWorld(true); const ctr = new THREE.Vector3(0, 0.3, 0); this.head.localToWorld(ctr);
    const rc = new THREE.Raycaster(); const P = shell.geometry.attributes.position; const v = new THREE.Vector3(), d = new THREE.Vector3(); const inv = shell.matrixWorld.clone().invert();
    head.geometry.computeBoundingSphere(); head.computeBoundingSphere?.();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(shell.matrixWorld); d.copy(v).sub(ctr).normalize();
      rc.set(ctr.clone().addScaledVector(d, 0.4), d.clone().negate()); const hit = rc.intersectObject(head, false)[0];
      if (hit) { v.copy(hit.point).addScaledVector(d, thick).applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); } }
    P.needsUpdate = true; shell.geometry.computeVertexNormals();
  }
  // same angle conventions as Char3D.pose()
  pose(p) {
    const P = this.proxy; P.pose(p); P.group.updateMatrixWorld(true);
    const wq = (n) => n.getWorldQuaternion(new THREE.Quaternion());
    const Dh = wq(P.hips), Ds = wq(P.spine), Dhd = wq(P.head);
    const D = { Hips: Dh, Spine: Dh.clone().slerp(Ds, 0.35), Spine1: Dh.clone().slerp(Ds, 0.7), Spine2: Ds, Neck: Ds.clone().slerp(Dhd, 0.45), Head: Dhd };
    for (const [i, s] of [[0, 'Right'], [1, 'Left']]) { D[s + 'Arm'] = wq(P.arms[i]); D[s + 'ForeArm'] = wq(P.elbows[i]); D[s + 'Hand'] = wq(P.hands[i]); D[s + 'UpLeg'] = wq(P.legs[i]); D[s + 'Leg'] = wq(P.knees[i]); D[s + 'Foot'] = wq(P.feet[i]); }
    const Q = new Map(); const inv = new THREE.Quaternion();
    for (const b of this.bones) {
      const n = b.name.replace('mixamorig:', ''); const pq = b.parent.isBone ? Q.get(b.parent) : this.rootQ;
      let q; if (D[n]) q = D[n].clone().multiply(this.Aq[n]); else q = pq.clone().multiply(b.userData.restQ);
      Q.set(b, q); b.quaternion.copy(inv.copy(pq).invert().multiply(q));
    }
    // fingers (grip)
    for (let i = 0; i < 2; i++) for (const f of this.fingers[i]) { const a = this.grip[i] * f.w * this.fingerSign[i]; f.b.quaternion.copy(f.b.userData.restQ).multiply(this._q.setFromAxisAngle(f.ax, f.thumb ? a * 0.6 : a)); }
    // hips height
    const dy = (p.hipY || 0) * this.hipScale; const H = this.B.Hips; H.position.copy(H.userData.restP); const v = new THREE.Vector3(0, dy, 0).applyQuaternion(this.rootQ.clone().invert()).divideScalar(this.hipsParentWS); H.position.add(v);
  }
  setFace(f) {
    Object.assign(this.face, f); const F = this.face;
    const open = { scream: 1.0, open: 0.55, o: 0.45, wavy: 0.12, blow: 0.2, grin: 0.25 }[F.mouth] ?? 0;
    const smile = { smile: 0.7, grin: 1.0, open: 0.35 }[F.mouth] ?? (F.eyes === 'happy' ? 0.4 : 0);
    for (const m of this.morphs) { const d = m.morphTargetDictionary; if (d.mouthOpen !== undefined) m.morphTargetInfluences[d.mouthOpen] = open; if (d.mouthSmile !== undefined) m.morphTargetInfluences[d.mouthSmile] = smile; }
    // eyes: look slightly up when surprised
    const up = F.brow === 'up' ? -0.15 : 0; for (const n of ['LeftEye', 'RightEye']) { const b = this.B[n]; if (b) { b.quaternion.copy(b.userData.restQ).multiply(this._q.setFromEuler(new THREE.Euler(up, 0, 0))); } }
  }
}
