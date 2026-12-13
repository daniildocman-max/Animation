// «Стиль 3» — готовые блоки сцены (эталон — src/stories/house_night.js, рендер renders/house_night_web.mp4).
// Новые ролики стиля 3 собирать из этих функций, а не писать окружение заново:
//   realComposer(renderer, scene, cam, W, H, o) — постобработка: RenderPass → GTAO → Bokeh → Bloom → Output → dissolve → RealGrade
//   realDaySetup(scene)                          — солнце (тень 2048), луна (ночью), контровой свет, туман
//   makeGround(scene, o)                         — земля: трава PBR 2k
//   makeGrassTufts(scene, o)                     — пучки травы (InstancedMesh), мягко освещённые, без бликов от фар/фонаря
//   makeHills(scene, o), makeForestBelt(scene, o) — дальний план: холмы и пояс леса
//   makeNightSky(scene)                          — небо сумерек и ночи с процедурными звёздами поверх HDRI
//   makeDayNight(o)                              — смена день → закат → ночь: солнце, луна, небо, туман, окружение, цвет
//   makeWindowGlow(scene, house, o)              — окна дома ночью: «комната» за стеклом + мягкий свет наружу, загораются по очереди
//   makePorchLight(scene, pos)                   — лампа над дверью
//   makeLampLight(scene, lamp)                   — свет готовой модели фонаря (street_lamp_01): мягкий конус вниз + свечение
// Время: nightK(t, t0, t1) — 0 день … 1 ночь; goldK(t, t0, t1) — тёплый закатный свет посередине.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, rng, canvasTex } from './lib.js';
import { pbr, RealGrade, makeDissolve, addRimLight } from './real.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const nightK = (t, t0, t1) => smooth(seg(t, t0, t1));
export const goldK = (t, t0, t1) => Math.sin(Math.PI * clamp(seg(t, t0 - 0.4, t1 - 0.6)));

// ---------------- постобработка ----------------
// hideInBokeh — объекты, которые прячутся на время BokehPass (трава-пучки, небо): иначе вокруг них размытые прямоугольники.
// Возвращает { composer, bloom, bokeh, grade, dissolve, focus(d) }; в кадре: focus(расстояние до главного объекта).
export function realComposer(renderer, scene, cam, W, H, { ao = true, dof = true, hideInBokeh = [], bloom: bl = [0.22, 0.5, 0.88] } = {}) {
  const QS = new URLSearchParams(location.search);
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (ao && !QS.get('noao')) {
    const p = new GTAOPass(scene, cam, W, H); p.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); p.blendIntensity = 0.7; composer.addPass(p);
    // прозрачное и alphaTest (трава, листва, брызги) на время AO скрыто: иначе вокруг них серые прямоугольники
    const r0 = p.render.bind(p); p.render = (...a) => { const hid = []; scene.traverse((o) => { if (o.visible && (o.isSprite || o.isPoints || (o.material && (o.material.transparent || o.material.alphaTest > 0)))) { o.visible = false; hid.push(o); } }); r0(...a); for (const o of hid) o.visible = true; };
  }
  const bokeh = (dof && !QS.get('nodof')) ? new BokehPass(scene, cam, { focus: 8, aperture: 0.0002, maxblur: 0.005 }) : null;
  if (bokeh) { composer.addPass(bokeh); const r0 = bokeh.render.bind(bokeh); bokeh.render = (...a) => { const vis = hideInBokeh.map((o) => o.visible); for (const o of hideInBokeh) o.visible = false; r0(...a); hideInBokeh.forEach((o, i) => { o.visible = vis[i]; }); }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), bl[0], bl[1], bl[2]); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const dissolve = makeDissolve(renderer, composer, W, H);
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); composer.addPass(grade);
  // фокус: дальние планы (> 14 м) почти без размытия
  const focus = (d) => { if (bokeh) { bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = d > 14 ? 0.00008 : 0.00022; } };
  return { composer, bloom, bokeh, grade, dissolve, focus };
}

// ---------------- свет дня ----------------
// Солнце не в зените (длинные тени), луна — заполняющий холодный свет ночью без теней, контровой свет, голубоватый туман.
export function realDaySetup(scene, { shadow = 16 } = {}) {
  scene.fog = new THREE.Fog(0xb2c6dc, 45, 520);
  const sun = new THREE.DirectionalLight(0xffe9cc, 2.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 90 }); sun.position.set(-10, 11, 13); scene.add(sun); scene.add(sun.target);
  const moon = new THREE.DirectionalLight(0x8fa8ff, 0); moon.position.set(14, 18, 10); scene.add(moon);
  const rim = addRimLight(scene, sun, { intensity: 0.45, color: 0xe4ecff });
  return { sun, moon, rim };
}

// ---------------- земля и трава ----------------
export function makeGround(scene, { size = 1400, color = 0xa8d488, tile = 4.5 } = {}) {
  const m = pbr('leafy_grass', [1 / tile, 1 / tile], { normalScale: 1.5, color, res: '2k' });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  for (const k of ['map', 'normalMap', 'roughnessMap']) m[k].repeat.set(size / tile, size / tile);
  return g;
}

let tuftTexC = null;
function tuftTex() {
  if (tuftTexC) return tuftTexC;
  tuftTexC = canvasTex(512, 512, (g, w, h) => { const r = rng(5); for (let i = 0; i < 150; i++) { const x = w / 2 + (r() - 0.5) * w * 0.85; const hh = h * (0.3 + r() * 0.65); const bw = 3 + r() * 4;
    const tx = x + (r() - 0.5) * 110, ty = h - hh, cx = x + (r() - 0.5) * 50, cy = h - hh * 0.55; const hue = 78 + r() * 32, sat = 42 + r() * 22, lit = 20 + r() * 14;
    const gr = g.createLinearGradient(0, h, 0, ty); gr.addColorStop(0, `hsl(${hue},${sat}%,${lit * 0.55}%)`); gr.addColorStop(0.6, `hsl(${hue},${sat}%,${lit + 8}%)`); gr.addColorStop(1, `hsl(${hue - 6},${sat - 8}%,${lit + 22}%)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - bw, h); g.quadraticCurveTo(cx - bw * 0.5, cy, tx, ty); g.quadraticCurveTo(cx + bw * 0.5, cy, x + bw, h); g.closePath(); g.fill(); } });
  return tuftTexC;
}
// Пучки травы: густо у центра и плавно реже/мельче к краю (издалека пучки — «комки»).
//   center [x, z], radius — край, spread — «сигма» плотности; avoid — прямоугольники без травы [cx, cz, halfX, halfZ]
//   (дом, дорожка, машина). Нормали — вверх и одинаковые с обеих сторон: трава освещается мягко, без бликов от фар и фонаря.
export function makeGrassTufts(scene, { count = 22000, center = [0, 4], radius = 19, spread = 7, avoid = [], seed = 11 } = {}) {
  const tg = new THREE.PlaneGeometry(0.55, 0.34).translate(0, 0.16, 0); { const nn = tg.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 0.96, 0.28); }
  const tm = new THREE.MeshStandardMaterial({ map: tuftTex(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1 });
  tm.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  const im = new THREE.InstancedMesh(tg, tm, count);
  const r = rng(seed); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(0, 0, 0), col = new THREE.Color(); const [cx, cz] = center;
  const blocked = (x, z) => Math.hypot(x - cx, z - cz) > radius || avoid.some(([ax, az, hx, hz]) => Math.abs(x - ax) < hx && Math.abs(z - az) < hz);
  for (let i = 0; i < count; i++) {
    let x, z; do { const a = r() * Math.PI * 2, d = spread * Math.sqrt(-2 * Math.log(1 - r() * 0.9995)); x = cx + Math.cos(a) * d; z = cz + Math.sin(a) * d; } while (blocked(x, z));
    q.setFromAxisAngle(UP, r() * Math.PI); const dd = Math.hypot(x - cx, z - cz); const k = (0.55 + r() * 0.75) * (1 - 0.65 * smooth(seg(dd, radius * 9 / 19, radius)));
    s.set(k, k * (0.8 + r() * 0.5), k); m.compose(V(x, 0, z), q, s); im.setMatrixAt(i, m); im.setColorAt(i, col.setHSL(0.22 + r() * 0.07, 0.25 + r() * 0.2, 0.5 + r() * 0.25));
  }
  im.receiveShadow = true; scene.add(im); return im;
}

// ---------------- дальний план ----------------
export function makeHills(scene, { count = 14, dist = [250, 370], seed = 9 } = {}) {
  const hm = pbr('leafy_grass', [60, 30], { color: 0x7aa060 }); const r = rng(seed); const g = new THREE.Group();
  for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2 + r() * 0.3, d = dist[0] + r() * (dist[1] - dist[0]); const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm);
    hl.scale.set(90 + r() * 80, 10 + r() * 16, 60 + r() * 50); hl.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); hl.rotation.y = r() * 3; g.add(hl); }
  scene.add(g); return g;
}
// Пояс дальнего леса: бугристые кроны с затемнённым низом (не гладкие шары), одним InstancedMesh.
export function makeForestBelt(scene, { count = 900, dist = [95, 245], seed = 14 } = {}) {
  const geo = (() => { const r = rng(21); const parts = []; for (const [ox, oy, oz, rr] of [[0, 0, 0, 1], [0.45, 0.35, 0.2, 0.7], [-0.4, 0.3, -0.25, 0.72], [0.05, 0.75, 0.05, 0.6]]) {
      const g0 = new THREE.IcosahedronGeometry(rr, 3); g0.deleteAttribute('normal'); g0.deleteAttribute('uv'); const g = mergeVertices(g0); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const n = 1 + 0.16 * Math.sin(v.x * 9 + v.y * 7) * Math.sin(v.z * 8 - v.y * 5) + 0.1 * (r() - 0.5); v.multiplyScalar(n); p.setXYZ(i, v.x + ox, v.y + oy, v.z + oz); } parts.push(g); }
    const g = mergeGeometries(parts); g.computeVertexNormals(); const p = g.attributes.position; const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = 0.45 + 0.55 * clamp((p.getY(i) + 0.9) / 2.0) + (r() - 0.5) * 0.12; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })();
  const r = rng(seed); const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1, vertexColors: true }), count); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(0, 0, 0);
  for (let i = 0; i < count; i++) { const a = r() * Math.PI * 2, d = dist[0] + r() * (dist[1] - dist[0]); const h = 4 + r() * 5; s.set(h * (0.5 + r() * 0.3), h * 0.75, h * (0.5 + r() * 0.3)); m.compose(V(Math.cos(a) * d, h * 0.7, Math.sin(a) * d), q, s); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color().setHSL(0.25 + r() * 0.06, 0.4, 0.2 + r() * 0.1)); }
  scene.add(im); return im;
}

// ---------------- небо сумерек и ночи ----------------
// Сфера поверх HDRI, прозрачность растёт с n (0 день … 1 ночь). Звёзды — процедурные мелкие точки по хэшу направления
// (текстурой не делать: при увеличении превращаются в пятна). sky.set(n) каждый кадр.
export function makeNightSky(scene) {
  const U = { n: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float n; varying vec3 vD;
      void main(){ float y = clamp(vD.y, -0.05, 1.0);
        vec3 dusk = mix(vec3(1.0, 0.55, 0.28), mix(vec3(0.55, 0.42, 0.62), vec3(0.16, 0.22, 0.42), smoothstep(0.08, 0.45, y)), smoothstep(0.0, 0.18, y));
        vec3 night = mix(vec3(0.07, 0.10, 0.18), vec3(0.012, 0.02, 0.05), smoothstep(0.0, 0.6, y));
        float k = smoothstep(0.45, 1.0, n); vec3 c = mix(dusk * (1.0 - 0.6 * k), night, k);
        vec3 d = normalize(vD) * 900.0; vec3 cell = floor(d); vec3 h = fract(sin(vec3(dot(cell, vec3(127.1, 311.7, 74.7)), dot(cell, vec3(269.5, 183.3, 246.1)), dot(cell, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
        float st = step(0.993, h.x) * (1.0 - smoothstep(0.1, 0.36, length(d - cell - 0.2 - 0.6 * h))) * (0.35 + 0.65 * h.y * h.y);
        c += vec3(1.0, 0.95 + 0.05 * h.z, 0.88 + 0.12 * h.z) * st * smoothstep(0.75, 1.0, n) * smoothstep(0.05, 0.25, y) * 1.1;
        gl_FragColor = vec4(c, smoothstep(0.0, 0.55, n)); }` }));
  mesh.renderOrder = -1; scene.add(mesh);
  return { mesh, set(n) { U.n.value = n; } };
}

// ---------------- день → ночь ----------------
// update(nk, gk): солнце опускается (sunDay → sunSet), теплеет и гаснет; ночью — луна; небо, туман, HDRI-окружение
// и цвет кадра (ночью холоднее, глубже виньетка). Свечение (bloom) — в истории: оно привязано к моменту, когда загорается свет.
export function makeDayNight({ scene, sun, moon, rim, sky, grade, sunDay = [-10, 11, 13], sunSet = [-26, 1.5, -4], sunI = 2.9 }) {
  const fogDay = new THREE.Color(0xb2c6dc), fogGold = new THREE.Color(0xe6b08a), fogNight = new THREE.Color(0x141c2c), cDay = new THREE.Color(0xffe9cc), cGold = new THREE.Color(0xff9a50);
  return function update(nk, gk) {
    sun.position.set(lerp(sunDay[0], sunSet[0], nk), lerp(sunDay[1], sunSet[1], nk), lerp(sunDay[2], sunSet[2], nk)); sun.target.position.set(0, 0, 0);
    sun.intensity = sunI * (1 - smooth(seg(nk, 0.45, 0.85))) + gk * 0.3; sun.color.copy(cDay).lerp(cGold, Math.max(gk, smooth(seg(nk, 0.2, 0.7))));
    if (moon) moon.intensity = 0.8 * smooth(seg(nk, 0.6, 1));
    if (rim) rim.update(1 - nk);
    scene.backgroundIntensity = lerp(1, 0.15, nk); scene.environmentIntensity = lerp(1.0, 0.09, smooth(seg(nk, 0.1, 1)));
    if (sky) sky.set(nk);
    scene.fog.color.copy(fogDay).lerp(fogGold, gk * 0.6).lerp(fogNight, smooth(seg(nk, 0.5, 1))); scene.fog.near = lerp(45, 30, nk); scene.fog.far = lerp(520, 300, nk);
    if (grade) { const u = grade.uniforms;
      u.sat.value = lerp(1.15, 1.05, nk) * lerp(1, 1.08, gk); u.contrast.value = lerp(1.05, 1.08, nk);
      u.tint.value.set(lerp(1, 0.94, nk) * lerp(1, 1.05, gk), lerp(1, 0.98, nk), lerp(1, 1.08, nk) * lerp(1, 0.92, gk));
      u.vignette.value = lerp(0.18, 0.3, nk); }
  };
}

// ---------------- ночной свет ----------------
let roomTexC = null;
function roomTex() {   // «интерьер» за стеклом: тёплый свет, ярче к центру и вниз (лампа в комнате), шторы по бокам
  if (roomTexC) return roomTexC;
  roomTexC = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w * 0.5, h * 0.75, 4, w * 0.5, h * 0.6, w * 0.8); gr.addColorStop(0, '#fff0d0'); gr.addColorStop(0.5, '#f0a860'); gr.addColorStop(1, '#8a4a28'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (const sx of [0, 1]) { const cg = g.createLinearGradient(sx ? w : 0, 0, sx ? w * 0.72 : w * 0.28, 0); cg.addColorStop(0, 'rgba(120,40,30,0.95)'); cg.addColorStop(0.7, 'rgba(160,70,40,0.75)'); cg.addColorStop(1, 'rgba(160,70,40,0)'); g.fillStyle = cg; g.fillRect(sx ? w * 0.7 : 0, 0, w * 0.3, h); }
    g.fillStyle = 'rgba(60,30,20,0.5)'; g.fillRect(0, 0, w, h * 0.08); });
  return roomTexC;
}
// Окна дома из realHouse/makeHouse (стекло — MeshPhysicalMaterial). lights: true — мягкий RectAreaLight размером с окно наружу
// (главный дом), false — только свечение (соседние дома, дешевле). update(t, t0): окна загораются по очереди начиная с t0,
// каждое плавно за dur; step — шаг между окнами, cycle — повторять задержки по кругу (соседние дома).
export function makeWindowGlow(scene, house, { lights = true, room = true, color = 0xffffff, glow = 1.5, light = 6, step = 0.22, dur = 0.35, cycle = 0 } = {}) {
  if (lights) RectAreaLightUniformsLib.init();
  house.updateMatrixWorld(true);
  const wins = []; house.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshPhysicalMaterial) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(color); if (room) o.material.emissiveMap = roomTex(); o.material.emissiveIntensity = 0; wins.push(o); } });
  let items = wins.map((w) => ({ w, l: null, p: w.getWorldPosition(V(0, 0, 0)) }));
  if (lights) { for (const it of items) { const l = new THREE.RectAreaLight(0xffb36a, 0, 1.1, 1.2); l.position.copy(it.p).add(V(0, 0, 0.12)); l.lookAt(it.p.x, it.p.y - 0.6, it.p.z + 3); scene.add(l); it.l = l; }
    items.sort((a, b) => (a.p.y - b.p.y) || (a.p.x - b.p.x)); }
  return { windows: items, update(t, t0) { items.forEach(({ w, l }, i) => { const j = cycle ? i % cycle : i; const k = smooth(seg(t, t0 + j * step, t0 + j * step + dur)); w.material.emissiveIntensity = glow * k; if (l) l.intensity = light * k; }); } };
}
// Лампа над дверью: точечный тёплый свет + светящийся плафон на кронштейне. pos — плафон; свет — чуть впереди (dz).
export function makePorchLight(scene, pos, { dz = 0.33 } = {}) {
  const light = new THREE.PointLight(0xffc07a, 0, 7, 2); light.position.set(pos[0], pos[1] + 0.03, pos[2] + dz); scene.add(light);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.35, emissive: 0xffc07a, emissiveIntensity: 0 })); bulb.position.set(...pos); scene.add(bulb);
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.16), new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.5, metalness: 0.6 })); br.position.set(pos[0], pos[1] + 0.1, pos[2] - 0.06); scene.add(br);
  return { light, bulb, set(k) { light.intensity = 2.2 * k; bulb.material.emissiveIntensity = 2.5 * k; } };
}
// Свет фонаря (готовая модель, напр. loadModel('street_lamp_01', { height: 3.9 })): мягкий конус вниз с размытой тенью,
// слабое заполнение вокруг и светящийся плафон. update(t, tOn) — короткое «разгорание» с подрагиванием, затем ровный свет.
// aim — смещение точки, куда светит конус (по умолчанию — к дорожке), от проекции фонаря на землю.
export function makeLampLight(scene, lamp, { aim = [-0.5, -0.8] } = {}) {
  lamp.updateMatrixWorld(true); const lb = new THREE.Box3().setFromObject(lamp); const head = V((lb.min.x + lb.max.x) / 2, lb.max.y - 0.35, (lb.min.z + lb.max.z) / 2);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), new THREE.MeshStandardMaterial({ color: 0x302820, emissive: 0xffc27a, emissiveIntensity: 0 })); glow.position.copy(head); scene.add(glow);
  const spot = new THREE.SpotLight(0xffc27a, 0, 16, 1.05, 1.0, 2); spot.position.copy(head); spot.target.position.set(head.x + aim[0], 0, head.z + aim[1]); scene.add(spot); scene.add(spot.target);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.radius = 8; spot.shadow.bias = -0.0005; spot.shadow.blurSamples = 16;
  const fill = new THREE.PointLight(0xffc27a, 0, 9, 2); fill.position.copy(head).add(V(0, -0.2, 0)); scene.add(fill);
  const set = (k) => { spot.intensity = 24 * k; fill.intensity = 1.2 * k; glow.material.emissiveIntensity = 3 * k; };
  return { head, spot, fill, glow, set, update(t, tOn) { set(smooth(seg(t, tOn, tOn + 0.5)) * (t < tOn + 0.5 ? 0.75 + 0.25 * Math.abs(Math.sin(t * 37)) : 1)); } };
}
