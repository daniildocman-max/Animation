// Эталон «Стиль 3»: окружение, модели, свет и цвет — стиль 3; камера и переходы — как в стиле 1
// (docs/reference_style3_5_videos.md §0): один непрерывный мир без склеек, ключи CK — плавные наезды (smootherstep)
// и быстрые перелёты 'whip' с motion blur только на быстром движении; лёгкий крен-«дыхание», наезд-толчок на ударе.
// Без белых вспышек и тряски. Физичный разлёт досок с пылью, удержание поз, субтитры, плашки.
// Другие варианты: длинный пролёт-сплайн + растворение — smoothCamera/makeDissolve (real.js); быстрый монтаж — style3_demo_fast.js.
// Рендер: node render.js video --story stories/style3_demo --from 0 --to 10.5 --w 1080 --h 1920 --out renders/style3_demo.mp4
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, rng, canvasTex } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { HUDBase } from '../hud2d.js';
import { realEnv, pbr, realReady, loadRealHero, makeRealTree, realHouse, RealGrade, WhipShader, keyCamera } from '../real.js';
import { makeHouse } from './tornado_models.js';

export const DURATION = 10.5;
const QS = new URLSearchParams(location.search);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------- timeline ----------------
const T_STOP = 4.0, T_WIND = 4.55, T_KICK = 5.05, T_HIT = 5.15, T_DOWN = 5.75;
// subtitles: one word, key words yellow
const WORDS = [[0.15, 'Тест'], [0.55, 'стиля'], [0.95, 'три:'], [1.75, 'живая'], [2.3, 'камера'], [3.35, 'плашки'], [4.45, 'удар'], [5.15, 'БАХ!'], [5.9, 'обломки'], [7.05, 'весь'], [7.45, 'мир'], [7.85, '3D'], [8.75, 'без'], [9.2, 'границ']];
const KEY = new Set(['три:', 'камера', 'удар', 'БАХ!', '3D', 'границ']);

// ---------------- shots (pos, target, fov over eased progress u) ----------------
const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

export async function init(renderer, W, H) {
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  scene.fog = new THREE.Fog(0xc4d0dc, 70, 420);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 900);

  // ---------- light ----------
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(-6, 10, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 }); scene.add(sun); scene.add(sun.target);

  // ---------- world: ground to the horizon ----------
  const grassM = pbr('leafy_grass', [260, 260], { normalScale: 1.5, color: 0xa8d488 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), grassM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const pathM = pbr('forest_ground_04', [2, 30], { normalScale: 1.3 });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 70), pathM); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.012, 36.5); path.receiveShadow = true; scene.add(path);
  // soft path edges (grass clumps) and scattered grass tufts
  const tuftT = canvasTex(256, 256, (g, w, h) => { const r = rng(5); for (let i = 0; i < 70; i++) { const x = w / 2 + (r() - 0.5) * w * 0.8; const hh = h * (0.35 + r() * 0.6); g.strokeStyle = `hsl(${80 + r() * 30},${40 + r() * 20}%,${22 + r() * 20}%)`; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 40, h - hh * 0.6, x + (r() - 0.5) * 70, h - hh); g.stroke(); } });
  const tuftM = new THREE.MeshStandardMaterial({ map: tuftT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  { const N = 14000; const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.3).translate(0, 0.21, 0), tuftM, N); const r = rng(11); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) { let x, z; do { const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7) * 34; x = Math.cos(a) * d; z = 6 + Math.sin(a) * d; } while (Math.abs(x) < 1.0 && z > 1.3 || (Math.abs(x) < 2.2 && Math.abs(z) < 1.8)); if (i < 900) { x = (r() < 0.5 ? -1 : 1) * (1.0 + r() * 0.6); z = 1.6 + r() * 50; }
      q.setFromAxisAngle(V(0, 1, 0), r() * Math.PI); const k = 0.55 + r() * 0.7; s.set(k, k, k); m.compose(V(x, 0, z), q, s); im.setMatrixAt(i, m); }
    im.receiveShadow = true; scene.add(im); }
  // fence along the path
  const fenceM = pbr('weathered_brown_planks', [0.3, 1], { color: 0xd8c8b0 });
  for (const sx of [-1, 1]) for (let z = 4; z < 40; z += 2.4) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), fenceM); post.position.set(sx * 2.4, 0.55, z); post.castShadow = true; scene.add(post);
    for (const y of [0.45, 0.85]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 2.4), fenceM); rail.position.set(sx * 2.42, y, z + 1.2); rail.rotation.z = (y - 0.6) * 0.05 * sx; rail.castShadow = true; scene.add(rail); } }
  // trees: near ones + rings to the horizon
  { const r = rng(4); const spots = [[-5, 6, 6.5], [5.5, 9, 5.2], [-6.5, -4, 7], [6, -6, 6], [-9, 16, 5.8], [8, 22, 6.4], [-4.5, 28, 5], [11, 3, 6.8], [-12, 8, 6]];
    for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, d = 18 + r() * 120; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 6 && z > 0) continue; spots.push([x, z, 5 + r() * 3.5]); }
    spots.forEach(([x, z, h], i) => { const t = makeRealTree(h, i + 2); t.position.set(x, 0, z); t.rotation.y = i * 1.3; scene.add(t); }); }
  // village houses
  [[-13, 24, 0.4, '#e8dcc0', 1], [14, 30, -0.5, '#d8e4e8', 2], [-18, 44, 0.2, '#f0e0d0', 3], [20, 50, -0.3, '#e0d8c8', 4], [-30, 70, 0.6, '#e8e0d0', 5], [34, 78, -0.2, '#d8d0c0', 6], [-14, -26, 2.8, '#e8e4d8', 7]]
    .forEach(([x, z, ry, wc, sd]) => { const h = realHouse(makeHouse(7 + (sd % 2) * 1.5, 6, 3.3, wc, '#8a3a2a', sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; scene.add(h); });
  // distant hills (fade into the fog)
  { const hm = pbr('leafy_grass', [60, 30], { color: 0x7aa060 }); const r = rng(9); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + r() * 0.3, d = 230 + r() * 120; const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); hl.scale.set(90 + r() * 80, 10 + r() * 16, 60 + r() * 50); hl.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); hl.rotation.y = r() * 3; scene.add(hl); } }

  // distant tree belts (simple crowns; fog does the rest)
  { const r = rng(14); const N = 900; const cm = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1 }); const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cm, N); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, d = 95 + r() * 150; const h = 4 + r() * 5; s.set(h * (0.5 + r() * 0.3), h * 0.75, h * (0.5 + r() * 0.3)); m.compose(V(Math.cos(a) * d, h * 0.7, Math.sin(a) * d), q, s); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color().setHSL(0.25 + r() * 0.06, 0.4, 0.2 + r() * 0.1)); } scene.add(im); }
  // ---------- the shed (door at z = +1.25) ----------
  const SW = 3.0, SD = 2.5, SH = 2.6, DW = 1.0, DH = 2.05, ZF = SD / 2;
  const wallM = pbr('weathered_brown_planks', [1.2, 1.2]);
  const wall = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallM); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  wall(SW, SH, 0.08, 0, SH / 2, -ZF); wall(0.08, SH, SD, -SW / 2, SH / 2, 0); wall(0.08, SH, SD, SW / 2, SH / 2, 0);
  wall((SW - DW) / 2, SH, 0.08, -(SW + DW) / 4, SH / 2, ZF); wall((SW - DW) / 2, SH, 0.08, (SW + DW) / 4, SH / 2, ZF); wall(DW, SH - DH, 0.08, 0, DH + (SH - DH) / 2, ZF);
  { const gs = new THREE.Shape(); gs.moveTo(-SW / 2, 0); gs.lineTo(0, 0.9); gs.lineTo(SW / 2, 0); gs.closePath(); for (const z of [-ZF, ZF]) { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: 0.08, bevelEnabled: false }), wallM); m.position.set(0, SH, z - 0.04); m.castShadow = true; scene.add(m); } }
  { const roofM = pbr('clay_roof_tiles_02', [2, 1.5], { normalScale: 1.2 }); const rl = Math.hypot(SW / 2 + 0.3, 0.9 + 0.17); for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(rl, 0.07, SD + 0.5), roofM); m.position.set(sx * (SW / 4 + 0.07), SH + 0.43, 0); m.rotation.z = -sx * Math.atan2(0.9, SW / 2); m.castShadow = m.receiveShadow = true; scene.add(m); } }
  const floorM = pbr('concrete_floor_worn_001', [2, 2], { color: 0xb8a890 }); { const f = new THREE.Mesh(new THREE.PlaneGeometry(SW, SD), floorM); f.rotation.x = -Math.PI / 2; f.position.y = 0.01; f.receiveShadow = true; scene.add(f); }
  // inside props: barrel, crates, a hanging bulb (warm)
  { const bm = pbr('brown_planks_03', [1, 1], { color: 0xb08060 }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.85, 20), bm); b.position.set(-1.0, 0.43, -0.75); b.castShadow = b.receiveShadow = true; scene.add(b);
    for (const [x, z, s] of [[1.0, -0.8, 0.55], [1.05, -0.2, 0.45], [0.95, -0.75, 0.4]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), bm); c.position.set(x, s / 2 + (s === 0.4 ? 0.55 : 0), z); c.rotation.y = x * 0.3 + s; c.castShadow = c.receiveShadow = true; scene.add(c); }
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); bulb.position.set(0, SH - 0.25, -0.2); scene.add(bulb);
    const pl = new THREE.PointLight(0xffc880, 1.6, 4.5, 1.5); pl.position.copy(bulb.position); scene.add(pl); }

  // door planks: 6 vertical boards + 2 braces, simulated after the kick
  const doorM = pbr('brown_planks_03', [0.17, 1], { color: 0xd0a070 });
  const pieces = []; const NB = 6, bw = DW / NB;
  for (let i = 0; i < NB; i++) pieces.push({ geo: [bw * 0.97, DH - 0.02, 0.045], p: V(-DW / 2 + (i + 0.5) * bw, DH / 2, ZF + 0.02) });
  for (const y of [0.45, 1.6]) pieces.push({ geo: [DW * 0.98, 0.13, 0.035], p: V(0, y, ZF + 0.06) });
  for (const pc of pieces) { const m = new THREE.Mesh(new THREE.BoxGeometry(...pc.geo), doorM); m.castShadow = m.receiveShadow = true; scene.add(m); pc.m = m; }
  // deterministic rigid-body pre-simulation (boxes vs floor + shed walls)
  const SIM_DT = 1 / 240, SIM_N = Math.round(4 / SIM_DT); const track = [];
  { const r = rng(21); const st = pieces.map((pc, i) => { const kickX = 0.12; const dx = pc.p.x - kickX, low = 1 - pc.p.y / DH;
      return { p: pc.p.clone(), q: new THREE.Quaternion(), v: V(dx * 3.2 + (r() - 0.5) * 1.4, 1.2 + r() * 1.8 + low * 0.8, -(3.6 + r() * 2.2 + (1 - Math.abs(dx)) * 1.5)), w: V((r() - 0.5) * 14 - 6 * low, (r() - 0.5) * 9, (r() - 0.5) * 10 + dx * 8), h: V(...pc.geo).multiplyScalar(0.5) }; });
    const c = V(0, 0, 0), dq = new THREE.Quaternion(), tmpq = new THREE.Quaternion();
    for (let n = 0; n <= SIM_N; n++) { track.push(st.map((s) => [s.p.clone(), s.q.clone()]));
      for (const s of st) { s.v.y -= 9.81 * SIM_DT; s.p.addScaledVector(s.v, SIM_DT); const wl = s.w.length(); if (wl > 1e-5) { dq.setFromAxisAngle(s.w.clone().divideScalar(wl), wl * SIM_DT); s.q.premultiply(dq).normalize(); }
        // contacts: lowest corner vs floor, extreme corners vs walls
        let minY = 1e9, minZ = 1e9, maxX = -1e9, minX = 1e9; for (let k = 0; k < 8; k++) { c.set(k & 1 ? s.h.x : -s.h.x, k & 2 ? s.h.y : -s.h.y, k & 4 ? s.h.z : -s.h.z).applyQuaternion(s.q).add(s.p); minY = Math.min(minY, c.y); minZ = Math.min(minZ, c.z); maxX = Math.max(maxX, c.x); minX = Math.min(minX, c.x); }
        if (minY < 0.012) { s.p.y += 0.012 - minY; if (s.v.y < 0) s.v.y *= -0.28; s.v.x *= 0.9; s.v.z *= 0.9; s.w.multiplyScalar(0.86);
          // settle: rotate toward lying flat on the widest face
          const up = V(0, 0, 1).applyQuaternion(s.q); const tgt = up.y >= 0 ? V(0, 1, 0) : V(0, -1, 0); tmpq.setFromUnitVectors(up, tgt); dq.identity().slerp(tmpq, 0.04); s.q.premultiply(dq).normalize(); }
        if (minZ < -ZF + 0.06) { s.p.z += -ZF + 0.06 - minZ; if (s.v.z < 0) s.v.z *= -0.3; s.w.multiplyScalar(0.7); }
        if (maxX > SW / 2 - 0.06) { s.p.x -= maxX - (SW / 2 - 0.06); if (s.v.x > 0) s.v.x *= -0.3; }
        if (minX < -SW / 2 + 0.06) { s.p.x += -SW / 2 + 0.06 - minX; if (s.v.x < 0) s.v.x *= -0.3; } } } }
  const placeDoor = (t) => { const n = t < T_HIT ? -1 : Math.min(SIM_N, Math.round((t - T_HIT) / SIM_DT));
    pieces.forEach((pc, i) => { if (n < 0) { pc.m.position.copy(pc.p); pc.m.quaternion.identity(); const pre = seg(t, T_KICK, T_HIT); pc.m.position.z -= pre * 0.04 * (1 - Math.abs(pc.p.x) * 1.5); } else { pc.m.position.copy(track[n][i][0]); pc.m.quaternion.copy(track[n][i][1]); } }); };
  // dust puffs and splinters
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 10; i++) { const x = w / 2 + (r() - 0.5) * 90, y = h / 2 + (r() - 0.5) * 90, rr = 45 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; { const r = rng(33); for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xb8a48a, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s);
    const a = r() * Math.PI * 2; puffs.push({ s, o: V((r() - 0.5) * DW, 0.1 + r() * 1.6, ZF), v: V(Math.cos(a) * 1.6, 0.25 + r() * 0.6, -1.2 - r() * 2.4 + (i % 5 === 0 ? 2.6 : 0)), sz: 0.5 + r() * 0.7, d: r() * 0.12, rot: r() * 6 }); } }
  const placeDust = (t) => { for (const p of puffs) { const u = t - T_HIT - p.d; if (u < 0) { p.s.visible = false; continue; } p.s.visible = true; const e = 1 - Math.exp(-u * 2.2);
      p.s.position.copy(p.o).addScaledVector(p.v, e * 0.9); p.s.position.y = Math.max(0.15, p.s.position.y); const k = p.sz * (0.5 + e * 2.2); p.s.scale.set(k, k, 1); p.s.material.rotation = p.rot + u * 0.3; p.s.material.opacity = 0.32 * Math.min(1, u * 8) * Math.exp(-u * 0.9); } };

  // ---------- hero ----------
  const hero = await loadRealHero({ height: 1.72 }); scene.add(hero.group);
  const HZ1 = ZF + 0.92; const WALK_V = 1.4, DEC = 0.5; const WALK_D = WALK_V * (T_STOP - DEC) + WALK_V * DEC / 2; const HZ0 = HZ1 + WALK_D;
  const distAt = (t) => { if (t < T_STOP - DEC) return WALK_V * t; const u = Math.min(DEC, t - (T_STOP - DEC)); return WALK_V * (T_STOP - DEC) + WALK_V * (u - u * u / (2 * DEC)); };
  const heroZ = (t) => HZ0 - distAt(t) - (t > T_DOWN ? smooth(seg(t, T_DOWN, T_DOWN + 0.45)) * 0.35 : 0);
  const STAND = { armR: [0.05, 0.1, 0], armL: [0.05, 0.1, 0], elbowR: 0.2, elbowL: 0.2 };
  const WIND = { legR: [-0.55, 0.05], kneeR: 1.35, legL: [0.1, 0.02], kneeL: 0.25, spine: [0.12, -0.15, 0], armR: [0.5, 0.45, 0], elbowR: 1.1, armL: [-0.3, 0.5, 0], elbowL: 0.9, head: [0.12, 0.1, 0], hipY: -0.05 };
  const KICK = { legR: [1.45, 0.02], kneeR: 0.08, legL: [-0.12, 0.02], kneeL: 0.18, spine: [-0.28, 0.12, 0], armR: [-0.35, 0.75, 0], elbowR: 0.5, armL: [0.45, 0.7, 0], elbowL: 0.8, head: [0.25, 0, 0], hipY: -0.06 };
  const HIPS = { armR: [-0.12, 0.32, 0], elbowR: 0.35, armL: [-0.12, 0.32, 0], elbowL: 0.35, spine: [-0.08, 0, 0], head: [-0.16, 0.1, 0.05], legR: [0.08, 0.12], legL: [-0.03, 0.1] };
  const poseAt = (t) => {
    const breath = Math.sin(t * 2.4) * 0.02; let p;
    if (t < T_STOP) { const d = distAt(t); const sp = t < T_STOP - DEC ? 1 : 1 - seg(t, T_STOP - DEC, T_STOP); p = mixPose(STAND, walkPose(d / 0.72 * Math.PI, 0.45 * sp + 0.05, 0), Math.min(1, sp * 1.4)); p.head = [-0.05, Math.sin(t * 0.8) * 0.08, 0]; }
    else if (t < T_WIND) { p = { ...STAND, head: [-0.18 + smooth(seg(t, T_STOP, T_STOP + 0.3)) * 0.05, 0, 0], spine: [breath, 0, 0] }; }
    else if (t < T_KICK) { const k = smoother(seg(t, T_WIND, T_KICK)); p = mixPose({ ...STAND, head: [-0.13, 0, 0] }, WIND, k); }
    else if (t < T_HIT + 0.45) { const k = easeOut(seg(t, T_KICK, T_HIT)); const os = Math.sin(seg(t, T_HIT, T_HIT + 0.3) * Math.PI) * 0.12 * (1 - seg(t, T_HIT, T_HIT + 0.45)); p = mixPose(WIND, KICK, k); p.legR = [p.legR[0] + os, p.legR[1]]; }
    else if (t < T_DOWN + 0.5) { const k = smoother(seg(t, T_HIT + 0.45, T_DOWN + 0.3)); const step = { legR: [0.35, 0.05], kneeR: 0.25, legL: [-0.25, 0.02], kneeL: 0.2, spine: [0.05, 0, 0], armR: [-0.1, 0.25, 0], armL: [0.2, 0.25, 0], elbowR: 0.4, elbowL: 0.5, head: [0.0, 0.1, 0], hipY: -0.03 }; p = mixPose(KICK, step, k); }
    else { const k = smoother(seg(t, T_DOWN + 0.5, T_DOWN + 1.1)); const step = { legR: [0.35, 0.05], kneeR: 0.25, legL: [-0.25, 0.02], kneeL: 0.2, spine: [0.05, 0, 0], armR: [-0.1, 0.25, 0], armL: [0.2, 0.25, 0], elbowR: 0.4, elbowL: 0.5, head: [0.0, 0.1, 0], hipY: -0.03 }; p = mixPose(step, HIPS, k); p.spine = [p.spine[0] + breath, p.spine[1], p.spine[2]];
      const tu = seg(t, 7.1, 7.9); if (tu > 0 && tu < 1) { const w = Math.sin(tu * Math.PI); const ph = tu * Math.PI * 3; p.legR = [p.legR[0] + Math.sin(ph) * 0.35 * w, p.legR[1]]; p.legL = [p.legL[0] - Math.sin(ph) * 0.35 * w, p.legL[1]]; p.kneeR = (p.kneeR || 0) + Math.max(0, Math.sin(ph)) * 0.5 * w; p.kneeL = (p.kneeL || 0) + Math.max(0, -Math.sin(ph)) * 0.5 * w; } }
    return p; };
  const heroPos = V(0, 0, 0);
  const placeHero = (t) => { heroPos.set(0, 0, heroZ(t)); if (t >= T_DOWN + 0.5) heroPos.z += 0.0; hero.group.position.copy(heroPos); hero.group.rotation.y = Math.PI + smoother(seg(t, 7.15, 7.85)) * Math.PI; hero.pose(poseAt(t));
    hero.setFace({ mouth: t > T_WIND && t < T_DOWN ? 'scream' : t > 7.0 ? 'open' : 'flat' }); };

  // ---------- camera: ключи как в стиле 1 ([t, pos, target, fov, 'whip'?]) ----------
  const follow = (dy, dz, dx = 2.6) => (t) => [dx, dy, heroZ(t) + dz];
  const look = (dy, dz) => (t) => [0, dy, heroZ(t) + dz];
  const CK = [
    [0.0, [1.2, 9.0, HZ0 + 13], [0, 1.0, HZ0 - 1], 46],                  // общий план сверху над тропинкой
    [2.0, [1.0, 7.4, HZ0 + 10.5], look(1.0, -1), 44],                    // медленный наезд
    [2.65, follow(1.9, 3.4), look(1.2, -0.4), 40, 'whip'],               // перелёт вниз к герою
    [3.9, follow(1.7, 2.9, 2.4), look(1.2, -0.4), 40],                   // ведём идущего героя
    [4.5, [2.5, 1.5, HZ1 + 2.6], [0, 1.15, HZ1 - 0.5], 40],              // герой у запертой двери
    [5.0, [2.0, 1.15, HZ1 + 1.7], [0, 0.95, ZF], 44],                    // наезд к удару
    [5.6, [1.95, 1.12, HZ1 + 1.55], [0, 0.9, ZF], 45],                   // держим удар
    [6.15, [0.95, 1.05, ZF + 1.65], [0, 0.35, -0.4], 50, 'whip'],        // перелёт в проём — обломки внутри
    [7.15, [0.85, 1.0, ZF + 1.35], [0, 0.3, -0.4], 50],                  // медленный наезд на обломки
    [7.75, [3.6, 3.8, ZF + 3.3], [0, 0.4, ZF - 0.1], 46, 'whip'],        // перелёт вверх — герой и сарай
    [8.85, [2.8, 5.6, ZF + 3.5], [0, 0.3, ZF + 0.3], 45],                // подъём
    [9.45, [0.85, 0.24, HZ1 + 1.35], [-0.1, 1.7, HZ1 - 0.6], 58, 'whip'], // перелёт вниз — герой снизу
    [10.5, [0.55, 0.26, HZ1 + 0.95], [-0.1, 1.75, HZ1 - 0.6], 54],
  ];
  const camAt = keyCamera(CK, { beats: [T_HIT] });

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.75; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...a) => { scene.traverse((o) => { if (o.visible && (o.isSprite || (o.material && o.material.transparent))) { o.visible = false; hid.push(o); } }); aoRender(...a); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bokeh = QS.get('nodof') ? null : new BokehPass(scene, cam, { focus: 3, aperture: 0.0003, maxblur: 0.008 }); if (bokeh) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.2, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(WhipShader); blur.uniforms.aspect.value = W / H; composer.addPass(blur); // motion blur перелётов
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); grade.uniforms.sat.value = 1.04; grade.uniforms.contrast.value = 1.05; composer.addPass(grade);

  // ---------- HUD ----------
  class DemoHUD extends HUDBase {
    constructor() { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: DURATION, subY: 0.7 }); }
    plaque(str, ax, ay, bx, by, k) { this.callout(str, ax, ay, bx, by, k, { color: '#ffffff', textCol: '#111', size: 38 }); }
    draw(t) { this.begin(); this.subtitles(t);
      const P = (v) => this.proj(v, cam);
      if (t > 3.45 && t < 4.45) { const [x, y] = P(V(0.32, 1.05, ZF + 0.08)); this.plaque('ЗАПЕРТО', x, y, x - 170 * this.s, y - 300 * this.s, seg(t, 3.45, 3.75) * (1 - seg(t, 4.3, 4.45))); }
      if (t > 6.2 && t < 8.9) { const [x, y] = P(V(0, 0.9, heroZ(t))); this.ringWaves(x, y, t, seg(t, 7.9, 8.2) * (1 - seg(t, 8.6, 8.9))); const [ax, ay] = P(V(0, 0.05, -0.2)); if (t < 7.4) this.plaque('8 ОБЛОМКОВ', ax, ay, ax + 150 * this.s, ay - 360 * this.s, seg(t, 6.3, 6.6) * (1 - seg(t, 7.1, 7.35))); }
      this.end(); }
  }
  const hud = new DemoHUD();
  await realReady();

  return {
    render(t) {
      placeHero(t); placeDoor(t); placeDust(t);
      sun.target.position.set(0, 0, 2); sun.position.set(-6, 10, 11);
      scene.environmentIntensity = 1.0;
      grade.uniforms.time.value = t;
      const focus = () => { if (!bokeh) return; hero.group.updateMatrixWorld(true); const hp = new THREE.Vector3(0, 0.3, 0); hero.head.localToWorld(hp); const d = cam.position.distanceTo(hp); bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = d < 2.5 ? 0.0006 : 0.0003; };
      camAt(t, cam, blur); focus(); composer.render();
      hud.draw(t);
    },
  };
}
