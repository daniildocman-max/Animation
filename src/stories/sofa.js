// «Убежище в диване» — стиль 3 (кинореализм) по docs/reference_style3_5_videos.md.
// Цепляющее начало: с первого кадра грабитель выбивает дверь (вид из-за плеча героя), обломки и пыль, грабители с фонарями,
// лицо героя, вид сверху — спрятаться негде. Дальше гайд: диван в разрезе (пружины), «неправильный способ» (скрип — пойман),
// белая вспышка → «ЗАРАНЕЕ»: вырезать пружины, собрать короб, поролон, проверка «сесть»; ночь: залезть через скрытый разрез у стены,
// застегнуть молнию, выключить телефон, грабители обыскивают комнату и садятся прямо на героя; рассвет — победа.
// Герой — Mixamo Remy (castMember('hero')), грабители — роли 'hoodie' и 'guy'.
// Рендер: node render.js video --story stories/sofa --from 0 --to 44.5 --w 1080 --h 1920 --q final --workers 4 --audio frames/sofa_mix.wav --out renders/sofa_1080x1920.mp4
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", nodof=1, noao=1
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, rng, hash, canvasTex } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { realEnv, pbr, realReady, RealGrade, WhipShader } from '../real.js';
import { castMember } from '../cast.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';
import { SOFA, ROOM, makeSofa, makeRoom, makeOutside, makePhone, makeCutter, makeFlashlight } from './sofa_models.js';

export const DURATION = 44.5;
const QS = new URLSearchParams(location.search);
const GRIP_SIGN = +(QS.get('gs') || 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

// ---------------- слова озвучки (frames/sofa_words.json), текст — из сценария ----------------
const WORDS = [[0.0, 'Когда'], [0.32, 'в'], [0.48, 'дом'], [0.6, 'вломились'], [1.08, 'грабители,'], [1.92, 'вам'], [2.06, 'негде'], [2.44, 'спрятаться.'],
  [3.22, 'Поэтому'], [3.44, 'вы'], [3.66, 'решаете'], [4.08, 'залезть'], [4.52, 'внутрь'], [5.0, 'обычного'], [5.52, 'пружинного'], [6.1, 'дивана.'],
  [6.64, 'Но'], [6.78, 'если'], [7.06, 'просто'], [7.46, 'прорезать'], [7.92, 'обшивку'], [8.4, 'и'], [8.58, 'залезть'], [8.94, 'внутрь,'], [9.54, 'скрип'], [9.78, 'пружин'],
  [10.2, 'вас'], [10.42, 'тут'], [10.64, 'же'], [10.92, 'выдаст.'], [11.4, 'Поэтому'], [11.76, 'вы'], [12.12, 'делаете'], [12.48, 'умнее.'],
  [12.94, 'Центральные'], [13.52, 'пружины'], [14.04, 'нужно'], [14.42, 'вырезать.'], [15.14, 'Вместо'], [15.52, 'них'], [15.72, 'собрать'], [16.1, 'жёсткий'], [16.54, 'деревянный'],
  [17.08, 'короб,'], [17.46, 'а'], [17.64, 'сверху'], [18.06, 'добавить'], [18.4, 'слой'], [18.68, 'поролона.'], [19.32, 'Так'], [19.58, 'диван'], [19.9, 'не'], [20.16, 'провалится,'],
  [20.68, 'если'], [20.92, 'на'], [21.06, 'него'], [21.24, 'сядут.'], [21.7, 'Вы'], [21.88, 'забираетесь'], [22.42, 'внутрь'], [22.78, 'через'], [23.06, 'скрытый'], [23.48, 'разрез'],
  [23.84, 'со'], [24.08, 'стороны'], [24.3, 'стены,'], [24.76, 'застёгиваете'], [25.74, 'его'], [25.98, 'и'], [26.24, 'полностью'], [26.68, 'выключаете'], [27.28, 'телефон,'],
  [27.88, 'чтобы'], [28.06, 'случайное'], [28.62, 'уведомление'], [29.24, 'не'], [29.52, 'выдало'], [29.82, 'ваше'], [30.1, 'местоположение.'], [31.0, 'И'], [31.14, 'когда'],
  [31.32, 'грабители'], [31.84, 'обыскивают'], [32.44, 'комнату'], [32.9, 'и'], [33.06, 'даже'], [33.34, 'садятся'], [33.92, 'прямо'], [34.22, 'на'], [34.52, 'вас,'], [34.82, 'диван'],
  [35.18, 'держит'], [35.62, 'форму'], [36.08, 'и'], [36.2, 'не'], [36.4, 'издаёт'], [36.76, 'звуков.'], [37.28, 'Вы'], [37.42, 'ждёте,'], [37.8, 'пока'], [38.06, 'стихнут'], [38.46, 'шаги,'],
  [38.92, 'и'], [39.08, 'лишь'], [39.26, 'тогда'], [39.62, 'выбираетесь.'], [40.5, 'Поздравляю,'], [41.22, 'вы'], [41.42, 'перехитрили'], [42.04, 'бандитов.'], [42.75, '']];
const KEY = new Set(['вломились', 'грабители,', 'спрятаться.', 'пружинного', 'дивана.', 'прорезать', 'скрип', 'выдаст.', 'умнее.', 'Центральные', 'пружины', 'вырезать.', 'жёсткий', 'деревянный',
  'короб,', 'поролона.', 'провалится,', 'скрытый', 'разрез', 'застёгиваете', 'выключаете', 'телефон,', 'уведомление', 'обыскивают', 'садятся', 'прямо', 'держит', 'форму', 'звуков.', 'стихнут',
  'выбираетесь.', 'перехитрили', 'бандитов.']);

// ---------------- timeline ----------------
const T_HIT = 0.1, T_FLASH1 = 11.4, T_NIGHT2 = 21.7, T_DAWN = 40.5;
const T_HL = 13.52, T_CUTS = 14.42, T_BOX = 15.2, T_FOAM = 17.7, T_SIT1 = 19.0, T_ZIP0 = 22.95, T_OPEN = 23.48, T_IN0 = 23.95, T_IN1 = 24.65, T_ZIPC = 24.85;
const T_OFF = 27.8, T_R2SIT = 32.42, T_R2UP = 36.9, T_OUT0 = 39.62, T_UP = 39.95;
const WHIPS = [{ T: 2.44, d: [0, 1] }, { T: 3.22, d: [-1, 0] }, { T: 5.0, d: [0, -1] }, { T: 12.94, d: [1, 0] }, { T: 15.14, d: [0, 1] }, { T: 17.46, d: [-1, 0] }, { T: 19.32, d: [1, 0] },
  { T: 21.7, d: [0, -1] }, { T: 23.84, d: [0, 1] }, { T: 28.06, d: [1, 0] }, { T: 31.0, d: [-1, 0] }, { T: 37.28, d: [0, 1] }, { T: 39.62, d: [1, 0] }];
const CLOUDS = [T_FLASH1, T_DAWN];
// свет: 0 — ночь, 1 — день («заранее»), 2 — рассвет (финал)
const mode = (t) => (t < T_FLASH1 ? 0 : t < T_NIGHT2 ? 1 : t < T_DAWN ? 0 : 2);
// состояние дивана
const premod = (t) => t < T_FLASH1 + 1.54;   // до «Центральные пружины» (12.94) — обычный диван
const SZ = ROOM.RZ0 + 0.55 + SOFA.D / 2;     // центр дивана по z (зазор 55 см до стены)
const SW = (x, y, z) => V(x, y, z + SZ);      // координаты дивана → мир

export async function init(renderer, W, H) {
  renderer.localClippingEnabled = false;
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { intensity: 0.5, exposure: 1.0 });
  scene.background = new THREE.Color(0x05070c);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.03, 200);

  // ---------- room, outside, sofa ----------
  const room = makeRoom(); scene.add(room.group);
  const out = makeOutside(); scene.add(out.group);
  const sofa = makeSofa(); sofa.group.position.set(0, 0, SZ); scene.add(sofa.group);
  // door (hinge at z = DZ1, opens into the room)
  const R = ROOM; const DW = R.DZ1 - R.DZ0;
  const door = new THREE.Group(); door.position.set(R.RX - 0.03, 0, R.DZ1); scene.add(door);
  { const dm = new THREE.MeshStandardMaterial({ color: 0x5a3426, roughness: 0.55 }); const dm2 = new THREE.MeshStandardMaterial({ color: 0x4a2a1e, roughness: 0.6 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.045, R.DH - 0.02, DW - 0.01), dm); slab.position.set(0, R.DH / 2, -DW / 2); slab.castShadow = slab.receiveShadow = true; door.add(slab);
    for (const [y, h] of [[0.55, 0.7], [1.45, 0.8]]) for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.32), dm2); p.position.set(0, y, -DW / 2 + sx * 0.2); door.add(p); }
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 0.9, roughness: 0.3 })); kn.position.set(-0.05, 1.0, -DW + 0.08); door.add(kn); }
  const doorAng = (t) => { if (t >= T_FLASH1 && t < T_NIGHT2) return 0; const u = t - T_HIT; if (u < 0) return 0.0;
    if (u < 0.24) return 2.55 * (1 - Math.pow(1 - u / 0.24, 2.2)); return 2.55 - 0.22 * Math.abs(Math.sin((u - 0.24) * 6)) * Math.exp(-(u - 0.24) * 3.5) - 0.25 * smooth(seg(u, 0.4, 1.5)); };
  // splinters from the lock side + dust
  const splM = pbr('brown_planks_03', [0.2, 0.2], { color: 0xe0c0a0 });
  const splinters = []; { const r = rng(31); for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.015 + r() * 0.02, 0.12 + r() * 0.25, 0.015 + r() * 0.02), splM); m.castShadow = true; scene.add(m);
    splinters.push({ m, p: V(R.RX - 0.02, 0.9 + r() * 0.35, R.DZ0 + 0.02), v: V(-(1.5 + r() * 3.0), 1.0 + r() * 2.2, (r() - 0.3) * 2.0), w: V((r() - 0.5) * 20, (r() - 0.5) * 20, (r() - 0.5) * 20) }); } }
  const placeSplinters = (t) => { const u = t - T_HIT; for (const s of splinters) { s.m.visible = mode(t) !== 1 && u > 0; if (!s.m.visible) continue; const uu = Math.min(u, 3);
    // ballistic with ground stop
    let tl = uu; const tLand = (s.v.y + Math.sqrt(s.v.y * s.v.y + 2 * 9.8 * (s.p.y - 0.01))) / 9.8; if (tl > tLand) tl = tLand;
    s.m.position.set(s.p.x + s.v.x * tl * (tl < tLand ? 1 : 1) + (uu > tLand ? s.v.x * 0.15 * (1 - Math.exp(-(uu - tLand) * 6)) : 0), Math.max(0.01, s.p.y + s.v.y * tl - 4.9 * tl * tl), s.p.z + s.v.z * tl);
    const rk = uu < tLand ? uu : tLand + 0.1 * (1 - Math.exp(-(uu - tLand) * 6)); s.m.rotation.set(s.w.x * rk, s.w.y * rk, uu > tLand ? Math.PI / 2 : s.w.z * rk); } };
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 10; i++) { const x = w / 2 + (r() - 0.5) * 90, y = h / 2 + (r() - 0.5) * 90, rr = 45 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; { const r = rng(33); for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xa8a090, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s);
    puffs.push({ s, o: V(R.RX - 0.1, 0.2 + r() * 1.8, R.DZ0 + r() * DW), v: V(-0.8 - r() * 1.8, 0.1 + r() * 0.4, (r() - 0.5) * 1.2), sz: 0.5 + r() * 0.6, d: r() * 0.1, rot: r() * 6 }); } }
  const placeDust = (t) => { for (const p of puffs) { const u = t - T_HIT - p.d; if (u < 0 || u > 4 || mode(t) === 1) { p.s.visible = false; continue; } p.s.visible = true; const e = 1 - Math.exp(-u * 2.2);
    p.s.position.copy(p.o).addScaledVector(p.v, e); const k = p.sz * (0.4 + e * 2); p.s.scale.set(k, k, 1); p.s.material.rotation = p.rot + u * 0.3; p.s.material.opacity = 0.35 * Math.min(1, u * 8) * Math.exp(-u * 0.9) * smooth(seg(p.s.position.distanceTo(cam.position), 0.8, 2.0)); } };

  // ---------- furniture (Poly Haven, CC0) ----------
  const [table, chair, shelf, plant1, plant2, tvTable, tv, cabinet, lamp, clock] = await Promise.all([
    loadModel('CoffeeTable_01', { width: 1.1 }), loadModel('modern_arm_chair_01', { height: 0.85 }), loadModel('wooden_bookshelf_worn', { height: 1.9 }), loadModel('potted_plant_01', { height: 1.1 }),
    loadModel('potted_plant_02', { height: 0.9 }), loadModel('side_table_01', { width: 1.1 }), loadModel('Television_01', { width: 0.62 }), loadModel('drawer_cabinet', { height: 1.3 }),
    loadModel('modern_ceiling_lamp_01', { height: 0.45 }), loadModel('wall_clock', { height: 0.34 })]);
  table.position.set(0, 0, 0.35); chair.position.set(-2.45, 0, -1.05); chair.rotation.y = 0.85; shelf.position.set(-R.RX + 0.25, 0, 2.2); shelf.rotation.y = Math.PI / 2;
  plant1.position.set(-2.85, 0, -2.4); plant2.position.set(2.0, 0, 3.0); tvTable.position.set(-0.3, 0, R.RZ1 - 0.3); tvTable.rotation.y = Math.PI;
  tv.position.set(-0.3, tvTable.userData.size.y, R.RZ1 - 0.32); tv.rotation.y = Math.PI; cabinet.position.set(R.RX - 0.26, 0, -1.95); cabinet.rotation.y = -Math.PI / 2;
  lamp.position.set(0, R.RH - 0.45, 0.2); clock.position.set(1.35, 1.85, R.RZ0 + 0.03);
  for (const m of [table, chair, shelf, plant1, plant2, tvTable, tv, cabinet, lamp, clock]) scene.add(m);
  const backDeco = [clock, plant1, ...room.backDeco];
  // curtains beside the window
  { const ct = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#3c5a4a'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(0,0,0,${0.05 + 0.05 * Math.sin(x)})`; g.fillRect(x, 0, 1, h); } });
    const cm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95, side: THREE.DoubleSide });
    for (const [z0, z1] of [[R.WZ0 - 0.55, R.WZ0 + 0.05], [R.WZ1 - 0.05, R.WZ1 + 0.55]]) { const geo = new THREE.PlaneGeometry(z1 - z0, 2.3, 40, 4); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 28) * 0.035); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, cm); m.rotation.y = Math.PI / 2; m.position.set(-R.RX + 0.1, 1.3, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; scene.add(m); } }

  // ---------- light ----------
  const key = new THREE.DirectionalLight(0x9ab4ff, 1.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 }); scene.add(key); scene.add(key.target);
  const hemi = new THREE.HemisphereLight(0x6a80b0, 0x30261e, 0.15); scene.add(hemi);
  const street = new THREE.PointLight(0xffa050, 6, 14, 1.4); street.position.set(R.RX + 2.0, 2.6, 0.9); scene.add(street);
  const fill = new THREE.DirectionalLight(0x8aa0d0, 0.0); fill.position.set(0.5, 1.6, 2.5); fill.target.position.set(0, 0.25, SZ); scene.add(fill); scene.add(fill.target);
  const phoneLight = new THREE.PointLight(0xa8c0ff, 0, 0.9, 1.5); scene.add(phoneLight);
  const gapLight = new THREE.PointLight(0x8aa8e8, 0, 3.5, 1.5); gapLight.position.set(0.4, 0.9, ROOM.RZ0 + 0.3); scene.add(gapLight);
  const lampLight = new THREE.PointLight(0xffd8a0, 0, 8, 1.6); lampLight.position.set(0, R.RH - 0.5, 0.2); scene.add(lampLight);

  // ---------- characters ----------
  const [hero, r1, r2] = await Promise.all([castMember('hero'), castMember('hoodie'), castMember('guy')]);
  scene.add(hero, r1, r2);
  const vW = hero.speed('Walk') || 1.4, vW1 = r1.speed('Walk') || 1.4, vW2 = r2.speed('Walk') || 1.4;
  const Bn = (ch, n) => ch.getObjectByName('mixamorig' + n);
  const wpos = (o) => { const v = V(0, 0, 0); o.getWorldPosition(v); return v; };
  const yawTo = (dx, dz) => Math.atan2(dx, dz);
  // walk along a polyline at speed v from time t0; returns {p, yaw, moving, u}
  const path = (pts, v, t0, t) => { let d = Math.max(0, (t - t0) * v); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= L || i === pts.length - 2) { const u = Math.min(1, d / L); return { p: [lerp(a[0], b[0], u), lerp(a[1], b[1], u)], yaw: yawTo(b[0] - a[0], b[1] - a[1]), moving: d < L || i < pts.length - 2, end: t0 + pts.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1]) : 0), 0) / v }; } d -= L; } };
  const pathEnd = (pts, v, t0) => t0 + pts.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1]) : 0), 0) / v;
  // lying (LayingNodding: hips local (0,1.03,-0.04), head toward local -z) along the sofa, head toward -x
  const lie = (ch, t, x, y, z) => { ch.rotation.set(0, Math.PI / 2, 0); ch.anim('LayingNodding', t); ch.position.set(x + 0.04, y - 1.03, z); };
  // sitting down on the sofa: feet stay planted (in-place clip drifts the feet forward), hips land at (x, z)
  const sit = (ch, ta, x, z, yaw, rise) => { ch.position.set(0, 0, 0); ch.rotation.set(0, 0, 0); ch.anim('StandToSit', ta, { loop: false }); ch.updateMatrixWorld(true);
    const fz = wpos(Bn(ch, 'LeftFoot')).z; const back = -(fz - 0.07); const k = smooth(seg(ta, 0.8, 1.6));
    const dx = Math.sin(yaw), dz = Math.cos(yaw); const off = back + 0.34; ch.rotation.y = yaw; ch.position.set(x + dx * off, rise * k, z + dz * off); };
  // hold an object: +y along the forearm, at the hand
  const _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
  const hold = (obj, ch, side, along = 0.06, up = null) => { const h = wpos(Bn(ch, side + 'Hand')), f = wpos(Bn(ch, side + 'ForeArm')); const y = h.clone().sub(f).normalize();
    const z = (up || V(0, 1, 0)).clone(); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new THREE.Vector3().crossVectors(y, z); _m.makeBasis(x, y, z); obj.quaternion.setFromRotationMatrix(_m); obj.position.copy(h).addScaledVector(y, along); };

  // turn the upper arm so the forearm points at `aim` (weight w), two passes
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qp = new THREE.Quaternion();
  // the flashlight axis in a fist: across the knuckles (pinky → index), tilted toward the forearm direction
  const fistAxis = (ch, side) => { const i1 = wpos(Bn(ch, side + 'HandIndex1')), p1 = wpos(Bn(ch, side + 'HandPinky1')), h = wpos(Bn(ch, side + 'Hand')), f = wpos(Bn(ch, side + 'ForeArm'));
    return i1.sub(p1).normalize().multiplyScalar(0.75).add(h.sub(f).normalize().multiplyScalar(0.35)).normalize(); };
  const fistCenter = (ch, side) => wpos(Bn(ch, side + 'HandMiddle1')).add(wpos(Bn(ch, side + 'HandMiddle2'))).add(wpos(Bn(ch, side + 'HandRing1'))).multiplyScalar(1 / 3);
  const aimArm = (ch, side, aim, w) => { const arm = Bn(ch, side + 'Arm'); for (let k = 0; k < 3; k++) { ch.updateMatrixWorld(true);
      const C = fistAxis(ch, side), D = aim.clone().sub(fistCenter(ch, side)).normalize();
      _qa.setFromUnitVectors(C, D); _qa.slerp(_qb.identity(), 1 - w); arm.getWorldQuaternion(_qb); arm.parent.getWorldQuaternion(_qp); arm.quaternion.copy(_qp.invert().multiply(_qa.multiply(_qb))); }
    ch.updateMatrixWorld(true); };
  // curl the fingers around a handle
  const grip = (ch, side, k) => { for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (let i = 1; i <= 3; i++) { const b = Bn(ch, side + 'Hand' + f + i); if (b) b.rotation.x += k * (i === 1 ? 1.1 : 1.25) * GRIP_SIGN; }
    for (let i = 2; i <= 3; i++) { const b = Bn(ch, side + 'HandThumb' + i); if (b) b.rotation.x += k * 0.4 * GRIP_SIGN; } ch.updateMatrixWorld(true); };
  // props in hands
  const phone = makePhone(); scene.add(phone.group);
  const cutter = makeCutter(); scene.add(cutter);
  const crowbar = await loadModel('crowbar_01', { height: 0.6 }); scene.add(crowbar); crowbar.children[0].position.y -= 0.3;
  const fl1 = makeFlashlight(), fl2 = makeFlashlight(); scene.add(fl1, fl2);
  const spot1 = new THREE.SpotLight(0xfff2dc, 0, 14, 0.32, 0.55, 1.3), spot2 = new THREE.SpotLight(0xfff2dc, 0, 14, 0.32, 0.55, 1.3);
  spot2.castShadow = true; spot2.shadow.mapSize.set(1024, 1024); spot2.shadow.bias = -0.0005; scene.add(spot1, spot2, spot1.target, spot2.target);
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.25, 'rgba(255,240,210,0.5)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const glows = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.set(0.35, 0.35, 1); scene.add(s); return s; });

  // ---------- hero ----------
  const HP0 = [-1.3, -0.35], HYAW0 = yawTo(R.RX - HP0[0], 1.42 - HP0[1]);
  const HWALK = [[-1.3, -0.35], [-1.05, -0.62], [-0.95, -0.72]];
  const HKNEEL = [-0.2, -0.62];
  const HTHINK = [1.75, -0.95];
  const HSIT = [0.45, SZ + 0.05];
  const HBACK = [-0.05, SZ - SOFA.D / 2 - 0.3];
  const LIE_Y = SOFA.BY0 + 0.02 + 0.11; // hips height inside the box
  const placeHero = (t) => {
    hero.visible = true; hero.rotation.set(0, 0, 0);
    if (t < 3.6) { hero.position.set(HP0[0], 0, HP0[1]); let yaw = HYAW0;
      if (t > 2.44 && t < 3.22) yaw += Math.sin((t - 2.44) * 3.6) * 0.5 * Math.sin(seg(t, 2.44, 3.22) * Math.PI);
      if (t > 3.22) yaw = lerp(HYAW0, yawTo(HWALK[1][0] - HWALK[0][0], HWALK[1][1] - HWALK[0][1]), smooth(seg(t, 3.22, 3.6)));
      hero.rotation.y = yaw; const k = smooth(seg(t, T_HIT, T_HIT + 0.25));
      hero.anim('Terrified', t + 3.0, { mix: 'Idle', mixT: t, k: 1 - k }); return; }
    if (t < 6.64) { const w = path(HWALK, vW, 3.6, t); hero.position.set(w.p[0], 0, w.p[1]); const yEnd = Math.PI; hero.rotation.y = w.moving ? w.yaw : lerp(w.yaw, yEnd, smoother(seg(t, w.end, w.end + 0.7)));
      if (w.moving) hero.anim('Walk', t - 3.6); else hero.anim('Idle', t, { mix: 'Walk', mixT: w.end - 3.6, k: 1 - smoother(seg(t, w.end, w.end + 0.6)) }); return; }
    if (t < 8.58) { hero.position.set(HKNEEL[0], 0, HKNEEL[1]); hero.rotation.y = Math.PI; hero.anim('KneelingDown', (t - 6.64) * 1.35 + 0.6, { loop: false }); return; }
    if (t < T_FLASH1) { // squeezed inside onto the springs (wrong way): slide in from the front
      const u = smoother(seg(t, 8.58, 9.2)); const z = lerp(SZ + 0.95, SZ + 0.02, u); const y = lerp(0.36, 0.215, u) + (t > 9.54 && t < 10.9 ? Math.abs(Math.sin(t * 18)) * 0.012 : 0);
      lie(hero, t, 0.0, y, z); return; }
    if (t < T_SIT1) { hero.position.set(HTHINK[0], 0, HTHINK[1]); hero.rotation.y = -0.55; hero.anim('Thinking', t - T_FLASH1 + 0.4); return; }
    if (t < T_NIGHT2) { sit(hero, (t - T_SIT1) * 1.1, HSIT[0], HSIT[1], 0, 0.085); if (t > T_SIT1 + 1.85) hero.anim('SittingIdle', t, { mix: 'StandToSit', mixT: 2.2, k: 1 - smoother(seg(t, T_SIT1 + 1.85, T_SIT1 + 2.45)) }); return; }
    if (t < T_IN0) { hero.position.set(HBACK[0], 0, HBACK[1] + 0.05); hero.rotation.y = 0; hero.anim('KneelingDown', (t - T_NIGHT2) * 1.2 + 0.9, { loop: false }); return; }
    if (t < T_OUT0) { const u = smoother(seg(t, T_IN0, T_IN1)); const z = lerp(SZ - SOFA.D / 2 - 0.27, SZ + 0.04, u); const y = lerp(0.245, LIE_Y, smooth(seg(u, 0.55, 1)));
      lie(hero, t * (t > 33.9 && t < 37 ? 0.0 : 1), 0.0, y, z); return; }
    if (t < T_UP) { const u = smoother(seg(t, T_OUT0, T_UP)); lie(hero, t, 0.0, lerp(LIE_Y, 0.245, smooth(seg(u, 0, 0.4))), lerp(SZ + 0.04, SZ - SOFA.D / 2 - 0.27, u)); return; }
    if (t < T_DAWN) { hero.position.set(HBACK[0], 0, HBACK[1] + 0.02); hero.rotation.y = Math.PI / 2; hero.anim('GettingUp', (t - T_UP) * 1.25 + 0.1, { loop: false }); return; }
    hero.position.set(0.15, 0, -0.55); hero.rotation.y = 0.15; hero.anim('Victory', (t - T_DAWN) * 1.0 + 0.2, { loop: false, mix: 'Idle', mixT: t, k: smooth(seg(t, 43.2, 44.0)) * 0.6 });
  };

  // ---------- robbers ----------
  const DOOR_OUT = [R.RX + 0.75, 1.42];
  const R1IN = [[R.RX + 0.75, 1.42], [2.45, 1.2]], R2IN = [[R.RX + 1.9, 1.55], [2.75, 1.85]];
  const R1BACK = [[R.RX + 0.9, 1.3], [2.6, 0.6], [2.42, -1.95]], R2BACK = [[R.RX + 1.6, 1.5], [1.4, 0.35], [0.5, -0.45]];
  const R1EXIT = [[2.42, -1.95], [2.7, 0.6], [R.RX + 1.6, 1.35]], R2EXIT = [[0.45, -0.95], [1.6, 0.4], [R.RX + 1.8, 1.5]];
  const R2SIT = [0.4, SZ + 0.05];
  const T_R1B = 28.0, T_R2B = 28.25, T_R1X = 37.3, T_R2X = T_R2UP + 2.2;
  const aim1 = V(0, 0, 0), aim2 = V(0, 0, 0); let on1 = 0, on2 = 0;
  const walkOrIdle = (ch, pts, v, t0, t, idle = 'Idle', idleT = t) => { const w = path(pts, v, t0, t); ch.position.set(w.p[0], 0, w.p[1]); ch.rotation.y = w.yaw;
    if (w.moving) ch.anim('Walk', t - t0); else ch.anim(idle, idleT, { mix: 'Walk', mixT: w.end - t0, k: 1 - smoother(seg(t, w.end, w.end + 0.65)) }); return w; };
  const placeRobbers = (t) => {
    on1 = on2 = 0; r1.visible = r2.visible = false;
    if (t < 3.3) { r1.visible = r2.visible = true; on1 = on2 = 1;
      if (t < 0.55) { r1.position.set(R.RX + 0.72, 0, 1.42); r1.rotation.y = -Math.PI / 2; r1.anim('Kicking', t + 1.08, { loop: false }); }
      else { const w = walkOrIdle(r1, R1IN, vW1, 0.55, t, 'LookAround', t); if (!w.moving) r1.rotation.y = lerp(w.yaw, -2.2, smoother(seg(t, w.end, w.end + 1.0))); }
      walkOrIdle(r2, R2IN, vW2, 0.35, t, 'LookAround', t + 2);
      aim1.set(lerp(1.5, -1.2, smooth(seg(t, 1.2, 3.2))), 0.6, lerp(0.6, -0.4, smooth(seg(t, 1.2, 3.2)))); aim2.set(-1.0 + Math.sin(t * 1.3) * 1.2, 0.8, 2.2 - smooth(seg(t, 1.0, 3.0)) * 1.4); }
    else if (t > 10.0 && t < T_FLASH1) { r1.visible = true; on1 = 1; r1.position.set(1.7, 0, 0.55); r1.rotation.y = lerp(-1.2, yawTo(0 - 1.7, SZ - 0.55), smoother(seg(t, 10.15, 10.95))); r1.anim('Idle', t);
      aim1.set(lerp(-2.4, 0.0, smooth(seg(t, 10.25, 10.8))), 0.4, lerp(1.5, SZ + 0.3, smooth(seg(t, 10.25, 10.8)))); }
    else if (t >= T_R1B && t < T_DAWN) { r1.visible = r2.visible = true; on1 = on2 = 1;
      // R1: in → cabinet (opening drawers) → out
      if (t < T_R1X) { const w = walkOrIdle(r1, R1BACK, vW1 * 0.8, T_R1B, t, 'Opening', t - 31.0); if (!w.moving) r1.rotation.y = lerp(w.yaw, Math.PI / 2, smoother(seg(t, w.end, w.end + 0.9)));
        aim1.set(R.RX - 0.4, w.moving ? 0.9 : 0.85, w.moving ? 0.2 - (t - T_R1B) * 0.4 : -1.95 + Math.sin(t * 1.7) * 0.4); }
      else { walkOrIdle(r1, R1EXIT, vW1, T_R1X, t); const w = path(R1EXIT, vW1, T_R1X, t); aim1.set(w.p[0] + Math.sin(w.yaw) * 3, 0.5, w.p[1] + Math.cos(w.yaw) * 3); if (w.p[0] > R.RX + 1.2) r1.visible = false; }
      // R2: in, sweeps the room, sits on the sofa (on the hero), stands up, leaves
      if (t < T_R2SIT) { const w = walkOrIdle(r2, R2BACK, vW2 * 0.85, T_R2B, t, 'LookAround', t); if (!w.moving) r2.rotation.y = lerp(w.yaw, 0, smooth(seg(t, w.end, Math.min(T_R2SIT, w.end + 0.6))));
        const sw = Math.sin((t - T_R2B) * 1.1); aim2.set(-1.2 + sw * 1.6, 0.5, -1.0 + Math.cos((t - T_R2B) * 0.8) * 1.2); }
      else if (t < T_R2UP) { sit(r2, t - T_R2SIT, R2SIT[0], R2SIT[1], 0, 0.085); if (t > T_R2SIT + 2.0) r2.anim('SittingIdle', t, { mix: 'StandToSit', mixT: 2.2, k: 1 - smoother(seg(t, T_R2SIT + 2.0, T_R2SIT + 2.7)) });
        aim2.set(1.2 + Math.sin(t * 0.7) * 0.8, 0.2, 1.8); }
      else if (t < T_R2X) { const ta = (t - T_R2UP) * 1.0; r2.position.set(0, 0, 0); r2.rotation.set(0, 0, 0); r2.anim('SitToStand', ta, { loop: false }); r2.updateMatrixWorld(true);
        const fz = wpos(Bn(r2, 'LeftFoot')).z; r2.position.set(R2SIT[0], 0.085 * (1 - smooth(seg(ta, 0.6, 1.4))), R2SIT[1] + 0.43 - fz);
        aim2.set(1.4, 0.3, 1.6); }
      else { const w = walkOrIdle(r2, R2EXIT, vW2, T_R2X, t); aim2.set(w.p[0] + Math.sin(w.yaw) * 3, 0.5, w.p[1] + Math.cos(w.yaw) * 3); if (w.p[0] > R.RX + 1.3) r2.visible = false; } }
    r1.updateMatrixWorld(true); r2.updateMatrixWorld(true);
    // flashlights: the right forearm is turned toward the beam target (shoulder rotation), the fingers wrap the grip,
    // the flashlight lies in the palm along the forearm, and the beam goes where the forearm points
    for (const [ch, fl, sp, aim, on, gl] of [[r1, fl1, spot1, aim1, on1, glows[0]], [r2, fl2, spot2, aim2, on2, glows[1]]]) {
      fl.visible = ch.visible; gl.visible = ch.visible && on > 0; sp.intensity = ch.visible ? on * (mode(t) === 0 ? 45 : 0) : 0; if (!ch.visible) continue;
      const sitting = ch === r2 && t > T_R2SIT && t < T_R2X; grip(ch, 'Right', 0.85); aimArm(ch, 'Right', aim, sitting ? 0.6 : 0.9);
      const dir = fistAxis(ch, 'Right'), c = fistCenter(ch, 'Right'); fl.position.copy(c).addScaledVector(dir, 0.03); fl.lookAt(fl.position.clone().add(dir));
      sp.position.copy(fl.position).addScaledVector(dir, 0.16); sp.target.position.copy(fl.position).addScaledVector(dir, 5); gl.position.copy(sp.position); gl.material.opacity = 0.85 * smooth(seg(gl.position.distanceTo(cam.position), 1.2, 3.2)); }
    crowbar.visible = r1.visible; if (r1.visible) { grip(r1, 'Left', 1); hold(crowbar, r1, 'Left', 0.07); }
  };

  // ---------- sofa state ----------
  const placeSofa = (t, cut) => {
    const S = SOFA; const pre = premod(t); const night = mode(t) === 0;
    sofa.parts.full.visible = !cut; sofa.parts.cut.visible = cut;
    sofa.seatF.forEach((m) => { m.visible = !cut; }); sofa.seatC.forEach((m) => { m.visible = cut; });
    sofa.deckF.visible = pre; sofa.deckC.visible = pre;
    // seat cushions: off during the work (12.94–19.0), drop back in; compress under a sitter
    let sy = 0; if (!pre && t < 19.1) sy = t < 18.85 ? 5 : lerp(0.35, 0, easeOut(seg(t, 18.85, 19.1)));
    const squash = (tt) => (t > tt ? 0.035 * smoother(seg(t, tt - 0.15, tt + 0.3)) + 0.01 * Math.sin((t - tt) * 13) * Math.exp(-(t - tt) * 5) : 0);
    let sq = 0; if (t > T_SIT1 && t < T_NIGHT2) sq = squash(T_SIT1 + 1.45); if (t > T_R2SIT && t < T_R2UP + 1.4) sq = squash(T_R2SIT + 1.5) * (1 - smooth(seg(t, T_R2UP + 0.6, T_R2UP + 1.2)));
    sofa.seat.position.y = sy - sq * 0.3; sofa.seat.scale.y = 1 - sq; sofa.seat.visible = sy < 4;
    // springs
    for (const sp of sofa.springs) { const d = sp.userData; sp.visible = true; sp.position.set(d.x, 0.07, d.z); sp.rotation.set(0, 0, 0); sp.scale.set(1, 1, 1);
      if (d.center) { if (t > T_CUTS + 0.8 && !pre) { sp.visible = false; continue; }
        if (!pre && t > T_CUTS) { const i = Math.round((d.x + 0.75) / 0.25) + (d.z > 0 ? 7 : 0); const u = t - T_CUTS - i * 0.035; if (u > 0) { sp.position.y += u * 2.2 + 4 * u * u; sp.position.z += u * 1.4; sp.rotation.set(u * 9, 0, u * 6); const k = 1 - smooth(seg(u, 0.2, 0.45)); sp.scale.setScalar(Math.max(0.001, k)); } }
        // the wrong way: squashed under the hero, squeak jitter
        if (pre && t > 8.7) { const k = smooth(seg(t, 8.7, 9.2)); let s = lerp(1, 0.28, k); if (t > 9.54 && t < 10.95) s += Math.sin(t * 40 + d.x * 9) * 0.035; sp.scale.y = s; }
        sp.children[0].material.emissive.setHex(0xff2010); sp.children[0].material.emissiveIntensity = !pre && t > T_HL && t < T_CUTS + 0.2 ? 0.35 + 0.25 * Math.sin(t * 14) : 0; } }
    // the box: parts fly in one by one; front wall hidden in the section
    const order = [0, 1, 2, 3, 4], tIn = [T_BOX, T_BOX + 0.35, T_BOX + 0.6, T_BOX + 0.9, T_BOX + 1.55];
    sofa.boxParts.forEach((m, i) => { const u = (t - tIn[order[i]]) / 0.42; m.visible = !pre && u > 0 && !(i === 3 && cut); if (!m.visible) return; const k = easeOutBack(clamp(u), 0.7);
      m.position.copy(m.userData.home); m.position.y += (1 - k) * 1.2; m.rotation.z = (1 - easeOut(clamp(u))) * (i % 2 ? 0.25 : -0.25); });
    { const u = seg(t, T_FOAM, T_FOAM + 0.45); sofa.foamSlab.visible = !pre && t > T_FOAM; sofa.foamSlab.position.copy(sofa.foamSlab.userData.home); sofa.foamSlab.position.y += (1 - easeOut(u)) * 0.8;
      sofa.foamSlab.scale.y = 1 - 0.3 * Math.sin(seg(t, T_FOAM + 0.4, T_FOAM + 0.7) * Math.PI) * (u >= 1 ? 1 : 0); }
    // wrong-way gash on the front
    sofa.gash.visible = pre && t > 7.46 && !cut; sofa.gash.scale.x = Math.max(0.001, smooth(seg(t, 7.5, 8.15))); sofa.gash.position.x = -0.5 + 0.5 * sofa.gash.scale.x;
    // hidden slit at the back: zipper opens, flaps fold out, closes after the hero is in; open again on the way out
    const open = t > T_OPEN && t < T_ZIPC + 0.15 ? smooth(seg(t, T_OPEN, T_OPEN + 0.25)) * (1 - smooth(seg(t, T_ZIPC - 0.1, T_ZIPC + 0.1))) : t > T_OUT0 - 0.25 && t < T_DAWN ? smooth(seg(t, T_OUT0 - 0.25, T_OUT0)) : 0;
    sofa.plug.visible = open < 0.02; sofa.slotIn.visible = open >= 0.02;
    sofa.flapT.rotation.x = open * 1.25; sofa.flapB.rotation.x = -open * 1.25; sofa.flapT.visible = sofa.flapB.visible = !pre;
    sofa.zipLine.visible = !pre;
    let px = -SOFA.SX; if (t > T_ZIP0 && t < T_ZIPC) px = lerp(-SOFA.SX, SOFA.SX, smooth(seg(t, T_ZIP0, T_OPEN))); if (t >= T_ZIPC && t < T_OUT0 - 0.4) px = lerp(SOFA.SX, -SOFA.SX + 0.06, smooth(seg(t, T_ZIPC + 0.05, 25.85)));
    if (t >= T_OUT0 - 0.4) px = lerp(-SOFA.SX + 0.06, SOFA.SX, smooth(seg(t, T_OUT0 - 0.5, T_OUT0 - 0.15)));
    sofa.pull.visible = !pre; sofa.pull.position.x = px; sofa.pull.position.z = -SOFA.D / 2 - 0.022 - open * 0.03;
  };

  // ---------- phone in the hero's hands (inside the box) ----------
  const placePhone = (t) => { const vis = t > 25.4 && t < 28.0; phone.group.visible = vis; phoneLight.intensity = 0; if (!vis) return;
    hero.updateMatrixWorld(true); const head = wpos(Bn(hero, 'Head')); const h = wpos(Bn(hero, 'RightHand')), l = wpos(Bn(hero, 'LeftHand'));
    const c = wpos(Bn(hero, 'Spine2')).lerp(head, 0.45); c.y = SOFA.BY1 - 0.06;
    const zA = head.clone().sub(c).normalize().add(V(0, 0, 1.1)).normalize(); const yA = V(0, 1, 0); yA.addScaledVector(zA, -yA.dot(zA)).normalize(); const xA = new THREE.Vector3().crossVectors(yA, zA); _m.makeBasis(xA, yA, zA); phone.group.quaternion.setFromRotationMatrix(_m);
    const k = smooth(seg(t, 26.9, 27.65)); const on = t < T_OFF ? 1 : 1 - seg(t, T_OFF, T_OFF + 0.12); phone.draw(k, on); phoneLight.intensity = on * 0.9; phoneLight.position.copy(c).addScaledVector(zA, 0.08); };
  const placeCutter = (t) => { const vis = t > 7.3 && t < 8.4; cutter.visible = vis; if (!vis) return; const u = smooth(seg(t, 7.5, 8.15)); cutter.position.copy(SW(-0.5 + u * 1.0, 0.27, SOFA.D / 2 + 0.03)); cutter.rotation.set(-0.5, 0, -1.2); };

  // ---------- camera shots ----------
  const headP = (ch) => { ch.updateMatrixWorld(true); return wpos(Bn(ch, 'Head')); };
  const S = (x, y, z) => [x, y, z + SZ];
  let focusP = null, cutNow = false;
  const SHOTS = [
    // 1. с первого кадра: из-за плеча героя — дверь вылетает
    { t0: 0, t1: 0.62, f: (u) => ({ p: L3([-2.2, 1.3, -1.05], [-1.95, 1.28, -0.9], easeOut(u)), tg: [R.RX, 1.05, 1.35], fov: lerp(46, 40, u), roll: 0.03, foc: V(R.RX, 1.1, 1.4) }) },
    // 2. низко у двери: грабители вламываются (силуэты против уличного света)
    { t0: 0.62, t1: 1.08, f: (u) => ({ p: L3([2.05, 0.3, 0.35], [2.0, 0.34, 0.5], u), tg: [R.RX + 0.3, 1.45, 1.45], fov: 62, roll: -0.08, foc: V(2.9, 1.2, 1.3) }) },
    // 3. грабитель крупно: лом и фонарь
    { t0: 1.08, t1: 1.92, f: (u, t) => { const h = headP(r1); return { p: [h.x - 1.75 + u * 0.25, h.y - 0.3, h.z - 0.8 + u * 0.12], tg: [h.x, h.y - 0.25, h.z], fov: lerp(40, 34, u), roll: 0.05, foc: h }; } },
    // 4. лицо героя — страх
    { t0: 1.92, t1: 2.44, f: (u) => { const h = headP(hero); const d = V(Math.sin(HYAW0), 0, Math.cos(HYAW0)); return { p: [h.x + d.x * (0.95 - u * 0.2) - 0.25, h.y + 0.02, h.z + d.z * (0.95 - u * 0.2) + 0.15], tg: [h.x, h.y - 0.05, h.z], fov: 38, roll: -0.04, foc: h }; } },
    // 5. сверху строго вниз — спрятаться негде
    { t0: 2.44, t1: 3.22, f: (u) => ({ p: [0.1, lerp(7.4, 6.6, easeOut(u)), 0.35], tg: [0.1, 0, 0.3], fov: 56, roll: lerp(0.0, 0.12, u), up: [0, 0, -1], foc: V(0, 0.5, 0.3) }) },
    // 6. из-за спины: герой поворачивается к дивану
    { t0: 3.22, t1: 4.08, f: (u, t) => { const h = headP(hero); return { p: [h.x - 0.55, 1.5, h.z + 1.6 - u * 0.25], tg: [0.1, 0.6, SZ], fov: 46, foc: V(0, 0.6, SZ) }; } },
    // 7. низко: наезд на диван
    { t0: 4.08, t1: 5.0, f: (u) => ({ p: L3([1.7, 0.95, 0.5], [1.3, 0.8, 0.05], easeOut(u)), tg: [0.2, 0.45, SZ], fov: 50, roll: 0.04, foc: V(0.3, 0.45, SZ + 0.5) }) },
    // 8. разрез: внутри — пружины
    { t0: 5.0, t1: 6.64, cut: true, f: (u) => ({ p: L3([2.3, 1.25, 0.35], [1.8, 1.0, 0.0], smooth(u)), tg: [0.1, 0.25, SZ], fov: 46, foc: V(0.2, 0.25, SZ) }) },
    // 9. герой встаёт на колени с ножом
    { t0: 6.64, t1: 7.46, f: (u) => ({ p: L3([1.45, 0.85, -0.15], [1.3, 0.8, -0.3], u), tg: [-0.15, 0.55, -0.95], fov: 44, foc: V(-0.2, 0.7, -0.7) }) },
    // 10. крупно: нож режет обшивку
    { t0: 7.46, t1: 8.58, f: (u) => ({ p: L3([0.95, 0.52, -0.35], [0.8, 0.47, -0.5], u), tg: [lerp(-0.4, 0.3, smooth(u)), 0.27, SZ + 0.5], fov: 40, foc: V(0, 0.27, SZ + 0.5) }) },
    // 11. разрез: герой втискивается на пружины
    { t0: 8.58, t1: 9.54, cut: true, f: (u) => ({ p: L3([1.9, 1.1, 0.25], [1.6, 0.9, 0.0], u), tg: [0, 0.22, SZ], fov: 48, foc: V(0, 0.25, SZ) }) },
    // 12. разрез крупно: пружины скрипят
    { t0: 9.54, t1: 10.2, cut: true, f: (u) => ({ p: L3([0.95, 0.36, -0.7], [0.85, 0.33, -0.78], u), tg: [0.0, 0.15, SZ], fov: 40, roll: 0.04, foc: V(0, 0.2, SZ) }) },
    // 13. из-за плеча грабителя: луч фонаря на диван — выдал себя
    { t0: 10.2, t1: T_FLASH1, f: (u) => ({ p: L3([2.95, 1.85, 1.25], [2.85, 1.8, 1.1], easeOut(u)), tg: [0.0, 0.45, SZ], fov: lerp(44, 38, u), foc: V(0, 0.45, SZ) }) },
    // 14. ЗАРАНЕЕ: день, герой думает у дивана
    { t0: T_FLASH1, t1: 12.94, f: (u) => { const h = headP(hero); return { p: L3([3.0, 1.45, 0.6], [2.6, 1.5, 0.2], easeOut(u)), tg: [h.x - 0.4, h.y - 0.25, h.z - 0.2], fov: 44, foc: h }; } },
    // 15. разрез: центральные пружины подсвечены
    { t0: 12.94, t1: T_CUTS, cut: true, f: (u) => ({ p: L3([0.0, 1.35, 0.25], [0.0, 1.2, 0.0], smooth(u)), tg: [0, 0.2, SZ], fov: 52, foc: V(0, 0.2, SZ) }) },
    // 16. пружины вырезаны — вылетают
    { t0: T_CUTS, t1: 15.14, cut: true, f: (u) => ({ p: L3([1.6, 1.1, 0.15], [1.4, 1.2, 0.0], u), tg: [0, 0.45, SZ], fov: 50, roll: -0.04, foc: V(0, 0.3, SZ) }) },
    // 17. короб собирается
    { t0: 15.14, t1: 16.54, cut: true, f: (u) => ({ p: L3([-2.0, 1.6, 0.4], [-1.6, 1.4, 0.1], smooth(u)), tg: [0, 0.2, SZ], fov: 50, foc: V(0, 0.2, SZ) }) },
    // 18. «деревянный короб»: ближе, медленный облёт
    { t0: 16.54, t1: 17.46, cut: true, f: (u) => ({ p: L3([1.7, 0.75, -0.3], [1.4, 0.7, -0.45], u), tg: [0, 0.25, SZ], fov: 46, foc: V(0, 0.25, SZ) }) },
    // 19. поролон сверху
    { t0: 17.46, t1: 19.32, cut: true, f: (u) => ({ p: L3([1.9, 1.5, 0.4], [1.5, 1.2, 0.1], smooth(u)), tg: [0, 0.35, SZ], fov: 48, foc: V(0, 0.35, SZ) }) },
    // 20. герой садится — диван держит
    { t0: 19.32, t1: 20.68, cut: true, f: (u) => ({ p: L3([1.9, 1.0, 0.35], [1.6, 0.9, 0.1], u), tg: [0.3, 0.5, SZ + 0.1], fov: 46, foc: V(0.4, 0.6, SZ) }) },
    // 21. крупно сечение под героем
    { t0: 20.68, t1: T_NIGHT2, cut: true, f: (u) => ({ p: L3([1.65, 0.6, -0.35], [1.5, 0.55, -0.5], u), tg: [0.45, 0.4, SZ], fov: 40, roll: 0.03, foc: V(0.45, 0.4, SZ) }) },
    // 22. ночь: зазор между диваном и стеной — герой у спинки
    { t0: T_NIGHT2, t1: 22.78, f: (u) => ({ p: L3([1.6, 0.95, ROOM.RZ0 - 0.85], [1.4, 0.9, ROOM.RZ0 - 0.75], u), tg: [0, 0.45, SZ - 0.7], fov: 52, foc: V(0, 0.5, SZ - 0.75) }) },
    // 23. скрытый разрез: молния открывается
    { t0: 22.78, t1: 23.84, f: (u, t) => ({ p: [lerp(1.5, 1.35, u), lerp(0.62, 0.56, u), ROOM.RZ0 - 0.3], tg: [lerp(-0.1, 0.5, smooth(seg(t, T_ZIP0, T_OPEN + 0.2))), 0.25, SZ - SOFA.D / 2], fov: 50, foc: V(0, 0.25, SZ - SOFA.D / 2) }) },
    // 24. сверху сзади: герой заползает внутрь
    { t0: 23.84, t1: 24.76, f: (u) => ({ p: L3([1.2, 2.1, ROOM.RZ0 - 1.1], [1.0, 1.9, ROOM.RZ0 - 0.9], u), tg: [0, 0.2, SZ - 0.3], fov: 54, roll: 0.03, foc: V(0, 0.25, SZ - 0.4) }) },
    // 25. молния застёгивается
    { t0: 24.76, t1: 25.98, f: (u, t) => ({ p: [lerp(0.3, -0.2, u), 0.36, ROOM.RZ0 - 0.35], tg: [sofa.pull.position.x * 0.8, 0.25, SZ - SOFA.D / 2], fov: 42, foc: V(sofa.pull.position.x, 0.25, SZ - SOFA.D / 2) }) },
    // 26. внутри: лицо в свете телефона
    { t0: 25.98, t1: 27.28, cut: true, f: (u) => { const h = headP(hero); const c = phone.group.position; return { p: [h.x + 0.38 - u * 0.06, 0.5 - u * 0.03, SZ + 1.75 - u * 0.15], tg: [lerp(h.x, c.x, 0.5), 0.24, h.z], fov: 42, foc: c.clone() }; } },
    // 27. экран телефона: выключить
    { t0: 27.28, t1: 28.06, cut: true, f: (u) => { const c = phone.group.position; return { p: [c.x - 0.12, c.y - 0.02, c.z + 0.3 - u * 0.05], tg: [c.x, c.y, c.z], fov: 32, foc: c.clone() }; } },
    // 28. разрез, комната ночью: грабители входят, уведомление выдало бы
    { t0: 28.06, t1: 29.52, cut: true, f: (u) => ({ p: L3([1.8, 1.45, 1.5], [1.5, 1.35, 1.1], smooth(u)), tg: [0.3, 0.35, SZ], fov: 50, foc: V(0, 0.35, SZ) }) },
    { t0: 29.52, t1: 31.0, cut: true, f: (u) => ({ p: L3([-1.2, 2.2, 1.2], [-0.9, 2.0, 0.9], smooth(u)), tg: [0.6, 0.3, SZ + 0.3], fov: 50, foc: V(0, 0.3, SZ) }) },
    // 29. лучи фонарей в камеру
    { t0: 31.0, t1: 31.84, f: (u) => ({ p: L3([-0.4, 0.55, -0.9], [-0.5, 0.6, -0.8], u), tg: [1.8, 1.1, 0.5], fov: 52, roll: -0.05, foc: V(1.6, 1.2, 0.4) }) },
    // 30. обыск: ящики
    { t0: 31.84, t1: 32.9, f: (u) => ({ p: L3([1.2, 1.5, -0.6], [1.35, 1.45, -0.85], u), tg: [2.9, 0.95, -1.95], fov: 46, foc: V(2.5, 1.2, -1.95) }) },
    // 31. грабитель садится на диван
    { t0: 32.9, t1: 33.92, f: (u) => ({ p: L3([1.2, 0.55, 0.4], [1.05, 0.5, 0.25], u), tg: [0.4, 0.75, SZ], fov: 50, roll: 0.03, foc: V(0.4, 0.8, SZ + 0.3) }) },
    // 32. прямая склейка в момент касания: разрез — он сидит прямо на герое
    { t0: 33.92, t1: 34.82, cut: true, f: (u) => ({ p: L3([-1.7, 1.05, -0.15], [-1.5, 1.0, -0.3], easeOut(u)), tg: [0.2, 0.45, SZ], fov: 50, foc: V(0.2, 0.4, SZ) }) },
    // 33. сечение: короб держит форму
    { t0: 34.82, t1: 36.08, cut: true, f: (u) => ({ p: L3([-1.35, 0.5, -0.6], [-1.2, 0.48, -0.72], u), tg: [0.25, 0.35, SZ], fov: 42, foc: V(0.4, 0.38, SZ) }) },
    // 34. лицо героя в темноте
    { t0: 36.08, t1: 37.28, cut: true, f: (u) => { const h = headP(hero); return { p: [h.x + 0.38 - u * 0.06, 0.5 - u * 0.03, SZ + 1.7 - u * 0.15], tg: [h.x + 0.12, 0.24, h.z], fov: 42, foc: h }; } },
    // 35. грабители уходят (вид сверху спереди)
    { t0: 37.28, t1: 38.46, f: (u) => ({ p: L3([-1.8, 2.3, 1.6], [-1.5, 2.15, 1.3], smooth(u)), tg: [1.6, 0.5, 0.2], fov: 52, foc: V(1.6, 1.0, 0.4) }) },
    // 36. дверь: лучи уходят, шаги стихают
    { t0: 38.46, t1: 39.62, f: (u) => ({ p: L3([0.6, 0.5, -0.5], [0.7, 0.55, -0.35], u), tg: [R.RX + 1.0, 1.0, 1.4], fov: 46, foc: V(R.RX + 0.8, 1.0, 1.4) }) },
    // 37. выбирается наружу
    { t0: 39.62, t1: T_DAWN, f: (u) => ({ p: L3([1.7, 1.4, ROOM.RZ0 - 0.9], [1.5, 1.3, ROOM.RZ0 - 0.8], u), tg: [-0.1, 0.5, SZ - 0.75], fov: 50, foc: V(0, 0.6, SZ - 0.75) }) },
    // 38. рассвет: победа, низкий ракурс, облёт
    { t0: T_DAWN, t1: 42.04, f: (u) => { const a = lerp(-0.5, 0.15, smooth(u)); const h = headP(hero); return { p: [0.15 + Math.sin(a) * 2.0, 0.55, -0.55 + Math.cos(a) * 2.0], tg: [0.15, h.y - 0.35, -0.55], fov: 46, roll: 0.04, foc: h }; } },
    // 39. отъезд: вся комната
    { t0: 42.04, t1: 44.6, f: (u) => ({ p: L3([1.4, 1.5, 2.0], [2.2, 2.2, 3.0], smooth(u)), tg: [0.0, 0.7, -0.9], fov: lerp(44, 50, u), foc: V(0.15, 1.2, -0.55) }) },
  ];
  const shotAt = (t) => SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
    // soft whip: ease-in over 0.2 s into the cut, long ease-out (0.34 s) from the opposite side; smaller swing
  const WA = 0.38, WI = 0.2, WO = 0.34;
  const whipAt = (t) => { for (const w of WHIPS) { const x = t - w.T; if (x >= -WI && x < 0) { const k = (x + WI) / WI; return { w, a: k * k * k * WA, spd: WA * 3 * k * k / WI }; }
      if (x >= 0 && x < WO) { const k = x / WO; const e = 1 - Math.pow(1 - k, 3); return { w, a: -(1 - e) * WA, spd: WA * 3 * (1 - k) * (1 - k) / WO }; } } return null; };
  const setCam = (t) => { const s = shotAt(t); const u = (t - s.t0) / (s.t1 - s.t0); const c = s.f(u, t); focusP = c.foc || null; cutNow = !!s.cut;
    const dr = 0.006 * Math.min(6, Math.hypot(c.p[0] - c.tg[0], c.p[1] - c.tg[1], c.p[2] - c.tg[2]));
    cam.position.set(c.p[0] + Math.sin(t * 1.1) * dr, c.p[1] + Math.sin(t * 1.5 + 1) * dr * 0.7, c.p[2]); cam.up.set(...(c.up || [0, 1, 0])); cam.lookAt(...c.tg); cam.fov = c.fov; cam.rotateZ(c.roll || 0);
    if (QS.get('cam')) { const q = QS.get('cam').split(',').map(Number); cam.position.set(q[0], q[1], q[2]); cam.up.set(0, 1, 0); cam.lookAt(q[3], q[4], q[5]); cam.fov = q[6]; if (QS.get('cut')) cutNow = QS.get('cut') === '1'; }
    if (QS.get('camhand')) { const q = QS.get('camhand').split(',').map(Number); const ch = q[0] === 1 ? r1 : r2; const hh = wpos(Bn(ch, q[1] > 0 ? 'RightHand' : 'LeftHand')); cam.position.set(hh.x + q[2], hh.y + q[3], hh.z + q[4]); cam.up.set(0, 1, 0); cam.lookAt(hh); cam.fov = 30; }
    // тряска: удар в дверь, посадка на диван
    const ks = (t > T_HIT ? Math.exp(-(t - T_HIT) * 3.5) * 0.9 : 0) + (t > 33.92 && t < 35 ? Math.exp(-(t - 33.92) * 5) * 0.45 : 0) + (t > 9.54 && t < 10.9 ? 0.1 : 0);
    if (ks > 0.01) { cam.rotateX((Math.sin(t * 31) + 0.5 * Math.sin(t * 17 + 2)) * 0.009 * ks); cam.rotateY((Math.sin(t * 23 + 1) + 0.5 * Math.sin(t * 13)) * 0.009 * ks); }
    const wh = whipAt(t); let vel = [0, 0], white = 0;
    if (wh) { const [dx, dy] = wh.w.d; cam.rotateY(-dx * wh.a); cam.rotateX(dy * wh.a); const m = Math.min(0.1, wh.spd / 30 / THREE.MathUtils.degToRad(c.fov) * 0.7); vel = [dx * m, dy * m * (W / H)]; white = 0.05 * Math.max(0, 1 - Math.abs(t - wh.w.T) / 0.12); }
    cam.updateProjectionMatrix(); room.ceil.visible = cam.position.y < ROOM.RH - 0.05; const behind = cam.position.z < ROOM.RZ0; for (const o of backDeco) o.visible = !behind; return { vel, white }; };

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.25, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...a) => { scene.traverse((o) => { if (o.visible && (o.isSprite || (o.material && o.material.transparent))) { o.visible = false; hid.push(o); } }); aoRender(...a); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bokeh = QS.get('nodof') ? null : new BokehPass(scene, cam, { focus: 3, aperture: 0.0003, maxblur: 0.008 }); if (bokeh) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.35, 0.55, 0.82); composer.addPass(bloom);
  const whip = new ShaderPass(WhipShader); whip.uniforms.aspect.value = W / H; composer.addPass(whip);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); composer.addPass(grade);

  // ---------- HUD ----------
  class SofaHUD extends HUDBase {
    constructor() { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: DURATION, subY: 0.72 }); }
    subtitles(t) { const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return; const k = easeOutBack(seg(t, p.t, p.t + 0.1), 2.2); const sc = 0.4 + 0.6 * k; const w = p.words[0];
      this.text(w.replace(/[.,!]+$/, ''), this.W / 2, this.H * this.subY, 84 * this.s, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc, stroke: 0.12 }); }
    plaque(str, ax, ay, bx, by, k, col = '#ffffff') { this.callout(str, ax, ay, bx, by, k, { color: col, textCol: '#111', size: 38 }); }
    stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
      if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
      g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
      g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore(); }
    timePlate(str, k) { if (k <= 0) return; const g = this.g, s = this.s; const S = 40 * s; g.save(); g.globalAlpha = clamp(k * 4); g.translate(lerp(-300 * s, 0, easeOut(clamp(k * 3))), 0); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.1;
      g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(48 * s, this.H * 0.085, w, S * 1.6, 14 * s); g.fill(); g.fillStyle = '#111'; g.textBaseline = 'middle'; g.fillText(str, 48 * s + S * 0.55, this.H * 0.085 + S * 0.82); g.restore(); }
    cross(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc, sc); g.lineCap = 'round';
      for (const [w, c] of [[30 * s, '#111'], [18 * s, '#e8302a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r * s, -r * s); g.lineTo(r * s, r * s); g.moveTo(r * s, -r * s); g.lineTo(-r * s, r * s); g.stroke(); } g.restore(); }
    check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc, sc); g.lineCap = 'round'; g.lineJoin = 'round';
      g.fillStyle = '#2bb24c'; g.beginPath(); g.arc(0, 0, r * 1.15 * s, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 18 * s; g.beginPath(); g.moveTo(-r * 0.5 * s, 0); g.lineTo(-r * 0.1 * s, r * 0.42 * s); g.lineTo(r * 0.55 * s, -r * 0.4 * s); g.stroke(); g.restore(); }
    shake(str, x, y, k, t, size = 70) { if (k <= 0) return; const j = 6 * this.s; this.text(str, x + Math.sin(t * 61) * j, y + Math.sin(t * 47) * j, size * this.s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2.4), rot: -0.1 + Math.sin(t * 30) * 0.05, stroke: 0.16 }); }
    notif(x, y, k, crossK) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const w = 430 * s, h = 120 * s; g.save(); g.translate(x, y); g.scale(sc, sc);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -h / 2 + 8 * s, w, h, 26 * s); g.fill();
      g.fillStyle = 'rgba(245,245,248,0.96)'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 26 * s); g.fill();
      g.fillStyle = '#2bb24c'; g.beginPath(); g.roundRect(-w / 2 + 22 * s, -32 * s, 64 * s, 64 * s, 16 * s); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${40 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✉', -w / 2 + 54 * s, 2 * s);
      g.fillStyle = '#111'; g.textAlign = 'left'; g.font = `800 ${30 * s}px Mont`; g.fillText('Новое сообщение', -w / 2 + 104 * s, -18 * s); g.fillStyle = '#555'; g.font = `700 ${24 * s}px Mont`; g.fillText('ДЗЫНЬ! 🔊', -w / 2 + 104 * s, 22 * s); g.restore();
      this.cross(x, y, crossK, 85); }
    draw(t) { this.begin(); const P = (v) => this.proj(v, cam); const win = (a, b, f = 0.12) => seg(t, a, a + 0.15) * (1 - seg(t, b - f, b)); const s = this.s;
      if (t > 2.5 && t < 3.22) { for (const [v, t0] of [[V(0, 0.4, 0.35), 2.55], [V(-2.45, 0.5, -1.05), 2.72], [V(-R.RX + 0.25, 1.0, 2.2), 2.9]]) { const [x, y] = P(v); this.cross(x, y, win(t0, 3.22, 0.05)); } }
      if (t > 5.45 && t < 6.64) { const [x, y] = P(SW(0.4, 0.28, 0.1)); this.plaque('ПРУЖИНЫ', x, y, x - 120 * s, y - 360 * s, win(5.45, 6.64)); this.ringWaves(x, y, t, win(5.5, 6.64)); }
      if (t > 9.54 && t < 10.2) { const [x, y] = P(SW(0.1, 0.18, 0.1)); this.shake('СКРИП!', x - 150 * s, y - 260 * s, win(9.56, 10.2, 0.05), t, 80); this.shake('СКРИП!', x + 200 * s, y - 120 * s, win(9.78, 10.2, 0.05), t + 3, 64); }
      if (t > 10.3 && t < 10.92) { const [x, y] = P(SW(0, 0.5, 0.3)); this.shake('СКРИП!', x, y - 220 * s, win(10.3, 10.92, 0.05), t, 70); }
      if (t > 10.92) this.stamp('ПОПАЛСЯ!', win(10.92, T_FLASH1 - 0.05, 0.05), '#e8302a', 0.3, 130, -0.12);
      this.timePlate('ЗАРАНЕЕ', win(T_FLASH1 + 0.1, 12.94, 0.15));
      if (t > 13.55 && t < T_CUTS + 0.6) { const [x, y] = P(SW(0, 0.3, 0)); this.plaque('ЦЕНТРАЛЬНЫЕ', x, y, x + 60 * s, y - 380 * s, win(13.55, T_CUTS + 0.6), '#ffd21f'); }
      if (t > 14.5 && t < 15.14) { const [x, y] = P(SW(0, 0.6, 0)); this.text('−14', x, y - 280 * s, 110 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 14.5, 14.7), 2.4), stroke: 0.14 }); }
      if (t > 16.1 && t < 17.46) { const [x, y] = P(SW(-0.4, 0.38, 0.1)); this.plaque('ЖЁСТКИЙ КОРОБ', x, y, x + 120 * s, y - 380 * s, win(16.1, 17.46)); }
      if (t > 18.35 && t < 19.32) { const [x, y] = P(SW(0.3, 0.43, 0.15)); this.plaque('ПОРОЛОН 5 СМ', x, y, x - 80 * s, y - 360 * s, win(18.35, 19.32), '#ffd21f'); }
      if (t > 20.2 && t < T_NIGHT2) { const [x, y] = P(SW(0.45, 0.39, 0.15)); this.check(x + 210 * s, y - 330 * s, win(20.2, T_NIGHT2, 0.05)); if (t > 20.7) this.plaque('НЕ ПРОВАЛИВАЕТСЯ', x, y, x - 100 * s, y + 300 * s, win(20.75, T_NIGHT2)); }
      if (t > 23.55 && t < 24.76) { const [x, y] = P(SW(0.2, 0.25, -SOFA.D / 2)); this.plaque(t < 24.08 ? 'СКРЫТЫЙ РАЗРЕЗ' : 'СО СТОРОНЫ СТЕНЫ', x, y, x - 40 * s, y - 340 * s, win(23.55, 24.76)); }
      if (t > 24.95 && t < 25.98) { sofa.pull.updateMatrixWorld(); const [x, y] = P(sofa.pull.localToWorld(V(0, 0, 0))); this.plaque('МОЛНИЯ', x, y, x + 40 * s, y - 330 * s, win(24.95, 25.98)); }
      if (t > 28.62 && t < 31.0) { const [x, y] = P(SW(0.0, 0.9, 0)); this.notif(x, y - 120 * s, win(28.62, 31.0), seg(t, 29.5, 29.7)); }
      if (t > 30.1 && t < 31.0) { const [x, y] = P(SW(0, 0.25, 0.1)); this.ringWaves(x, y, t, win(30.1, 31.0)); }
      if (t > 34.2 && t < 34.82) { const [x, y] = P(SW(0.4, 0.9, 0.1)); this.plaque('80 КГ', x, y, x + 160 * s, y - 300 * s, win(34.2, 34.82)); }
      if (t > 35.18 && t < 36.08) { const [x, y] = P(SW(0.3, 0.385, 0.2)); this.plaque('ДЕРЖИТ ФОРМУ', x, y, x - 80 * s, y - 380 * s, win(35.18, 36.08), '#7be07b'); }
      if (t > 36.4 && t < 37.28) this.stamp('ТИШИНА', win(36.4, 37.28, 0.1), '#2a7ae0', 0.24, 110, -0.08);
      if (t > 38.46 && t < 39.62) { const [x, y] = P(V(R.RX + 0.8, 0.2, 1.4)); for (let i = 0; i < 4; i++) { const a = clamp(1 - (t - 38.5 - i * 0.22) * 1.4) * seg(t, 38.5 + i * 0.22, 38.6 + i * 0.22); this.text('ТОП', x - 220 * s + i * 50 * s, y - 220 * s - i * 70 * s, (56 - i * 9) * s, '#ffffff', { alpha: a, stroke: 0.14 }); } }
      if (t > 41.42) this.stamp('ПЕРЕХИТРИЛ!', win(41.42, DURATION + 1), '#1f9e45', 0.22, 120, -0.08);
      this.subtitles(t); this.end(); }
  }
  const hud = new SofaHUD();
  await Promise.all([realReady(), charactersReady(), modelReady()]);
  const cNight = new THREE.Color(0x9ab4ff), cDay = new THREE.Color(0xfff0d8), cDawn = new THREE.Color(0xffc890);

  return {
    render(t) {
      const md = mode(t);
      placeHero(t); placeSplinters(t); placeCutter(t);
      door.rotation.y = doorAng(t);
      placeRobbers(t); const fx = setCam(t); placeRobbers(t); placeDust(t);
      placeSofa(t, cutNow); placePhone(t);
      // свет: ночь (луна из окна, фонари грабителей, уличный фонарь), день («заранее»), рассвет
      const inBox = t > 25.98 && t < 28.06 || t > 36.08 && t < 37.28;
      if (md === 0) { key.color.copy(cNight); key.intensity = 1.4; key.position.set(-9, 5.5, 1.2); scene.environmentIntensity = 0.07; hemi.intensity = 0.12; street.intensity = 7; out.mat.map = out.night; renderer.toneMappingExposure = 1.25; lampLight.intensity = 0; }
      else if (md === 1) { key.color.copy(cDay); key.intensity = 3.2; key.position.set(-9, 7, 2.5); scene.environmentIntensity = 0.55; hemi.intensity = 0.35; street.intensity = 0; out.mat.map = out.day; renderer.toneMappingExposure = 1.0; lampLight.intensity = 0; }
      else { key.color.copy(cDawn); key.intensity = 2.6; key.position.set(-9, 3.2, 3.0); scene.environmentIntensity = 0.35; hemi.intensity = 0.25; street.intensity = 0; out.mat.map = out.day; renderer.toneMappingExposure = 1.05; lampLight.intensity = 0; }
      key.target.position.set(0, 0, -0.5);
      gapLight.intensity = (t > T_NIGHT2 && t < 25.98) || (t > T_OUT0 && t < T_DAWN) ? 4.0 : 0;
      fill.intensity = cutNow ? (md === 0 ? (inBox ? 0.08 : 0.55) : 0.5) : 0;
      if (inBox) { scene.environmentIntensity *= 0.5; }
      // белая вспышка-облако
      let cf = 0; for (const T of CLOUDS) { if (t > T - 0.15 && t < T + 0.2) cf = t < T ? smooth(seg(t, T - 0.15, T - 0.03)) : 1 - smooth(seg(t, T + 0.05, T + 0.2)); }
      whip.uniforms.cloud.value = cf; whip.uniforms.time.value = t; whip.uniforms.vel.value.set(...fx.vel); whip.uniforms.white.value = fx.white;
      grade.uniforms.time.value = t; grade.uniforms.flash.value = (t > T_HIT && t < T_HIT + 0.1 ? 0.35 * (1 - (t - T_HIT) / 0.1) : 0) + (t > 33.92 && t < 34.0 ? 0.15 : 0);
      grade.uniforms.sat.value = md === 0 ? 0.92 : 1.04; grade.uniforms.contrast.value = md === 0 ? 1.08 : 1.04;
      grade.uniforms.tint.value.set(md === 0 ? 0.93 : md === 2 ? 1.04 : 1.0, md === 0 ? 0.97 : 1.0, md === 0 ? 1.06 : md === 2 ? 0.93 : 0.98);
      grade.uniforms.vignette.value = md === 0 ? 0.4 : 0.22;
      grade.uniforms.fade.value = t > DURATION - 0.3 ? seg(t, DURATION - 0.3, DURATION) : 0;
      if (bokeh) { const d = focusP ? cam.position.distanceTo(focusP) : 3; bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = d < 1.2 ? 0.0009 : d < 2.5 ? 0.0006 : 0.0003; }
      composer.render(); hud.draw(t);
    },
  };
}
