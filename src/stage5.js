// СТИЛЬ 5 — сборка нового ролика: МИР, МОДЕЛИ И АНИМАЦИИ СТИЛЯ 3 + КАМЕРА И СТРУКТУРА СТИЛЯ 1 + свет и насыщенность STYLE5.
// Образец — src/stories/style5_demo.js, правила — docs/style5.md.
//   const st = await makeStage5(renderer, W, H, { fog, bounce, sunDir });   // сцена, камера, солнце, композер
//   st.vivid();                        — после постройки мира: сочнее фактуры стиля 3 (дома, трава, деревья, библиотека моделей)
//   const camAt = camera5(CK);         — ключи камеры как в стиле 1: проезд, 'whip', 'cut'
//   play5(ch, t, [[0, 'Idle'], [1, 'Run', { path }], …]);  — дорожка клипов Mixamo с плавными переходами
//   в render(t): позы → play5 → ch.sync() → st.frame(t, camAt) → hud
import * as THREE from 'three';
import { clamp, lerp, seg, smooth } from './lib.js';
import { keyCamera } from './real.js';
import { style5Setup, STYLE5 } from './style5.js';

const V3 = (a) => new THREE.Vector3(...a);

// ---------------- сцена ----------------
// sunDir — вдоль улицы, ≈45° над землёй (иначе дома накроют героев тенью); bounce — цвет отсвета земли (песок, трава, асфальт);
// shadow — половина стороны квадрата теней, м (он едет за главным объектом кадра); hide — прозрачное/мелкое, что прячется от размытия фона
export async function makeStage5(renderer, W, H, { sunDir = STYLE5.sunDir, fog = [0xc3d3e2, 60, 480], bounce = 0xb9b48a, shadow = 13, hide = [] } = {}) {
  const Q = new URLSearchParams(location.search), DBG = Q.get('cam')?.split(',').map(Number); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 2500); scene.add(cam);
  const hemi = new THREE.HemisphereLight(), fill = new THREE.DirectionalLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, fill, sun, sun.target);
  const R = Q.get('q') === 'final' ? 4096 : 2048; sun.castShadow = true; sun.shadow.mapSize.set(R, R); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 90 });
  const dir = V3(sunDir).normalize(); sun.position.copy(dir).multiplyScalar(40);
  const s5 = await style5Setup({ renderer, scene, cam, W, H, sun, hemi, fill, hideInBokeh: hide, fog }); hemi.groundColor.set(bounce); s5.grade.uniforms.flashCol.value.set(1, 0.97, 0.9);
  // квадрат теней двигается шагами в один пиксель карты — края теней не дрожат
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), setSun = (d) => { dir.set(...d).normalize(); ax.crossVectors(up, dir).normalize(); ay.crossVectors(dir, ax); }; setSun(sunDir); const tx = 2 * shadow / R;
  const follow = (p) => { const f = new THREE.Vector3(p.x, 0, p.z), a = f.dot(ax), b = f.dot(ay); f.addScaledVector(ax, Math.round(a / tx) * tx - a).addScaledVector(ay, Math.round(b / tx) * tx - b); sun.target.position.copy(f); sun.position.copy(f).addScaledVector(dir, 40); s5.rim.update(1); };
  return { ...s5, scene, cam, sun, hemi, fill, hide, follow, setSun, // setSun([x, y, z]) — движение солнца (таймлапс), вызывать до frame()
    vivid: (k) => vivid5(scene, k),
    // камера, тени, отражатель, фокус, отрисовка. flash 0..1 — короткая вспышка на ударе
    frame(t, camAt, { flash = 0 } = {}) {
      const c = camAt(t, cam, s5.blur); let p = V3(c.target); if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.up.set(0, 1, 0); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; cam.updateProjectionMatrix(); s5.blur.enabled = false; p = new THREE.Vector3(DBG[3], DBG[4], DBG[5]); }
      cam.updateMatrixWorld(); follow(p); s5.focus(cam.position.distanceTo(p)); s5.bounce(p); s5.grade.uniforms.time.value = t; s5.grade.uniforms.flash.value = Math.min(0.2, flash); if (!Q.has('probe')) s5.composer.render(); },
    // для scripts/check_motion.js: probe({ A: hero, B: friend })
    probe(chs) { if (!Q.has('probe')) return false; const o = {}; for (const [n, ch] of Object.entries(chs)) if (ch.group.visible) for (const b of ['Hips', 'Head', 'RightHand', 'LeftHand', 'RightFoot', 'LeftFoot']) o[n + ' ' + b] = ch.B[b].getWorldPosition(new THREE.Vector3()).toArray(); window.PROBE = o; return true; } };
}

// ---------------- насыщенность фактур стиля 3 ----------------
// Цвет фотографии и краски сочнее в k раз при той же яркости; белое и серое не меняются, люди не трогаются (у них dye).
export function vivid5(root, k = STYLE5.texSat) {
  const done = new Set(); root.traverse((m) => { if (!m.isMesh || m.isSkinnedMesh) return; for (const M of [].concat(m.material)) { if (!M?.isMeshStandardMaterial || M.metalness > 0.5 || M.userData.vivid || done.has(M)) continue; done.add(M); M.userData.vivid = true;
    const f0 = M.onBeforeCompile, key0 = M.customProgramCacheKey.call(M); M.onBeforeCompile = function (sh, r) { f0.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 c5 = diffuseColor.rgb; float y5 = dot(c5, vec3(0.2126, 0.7152, 0.0722)), x5 = max(c5.r, max(c5.g, c5.b)), s5 = (x5 - min(c5.r, min(c5.g, c5.b))) / max(x5, 1e-4); diffuseColor.rgb = max(mix(vec3(y5), c5, 1.0 + ${(k - 1).toFixed(3)} * smoothstep(0.08, 0.35, s5) * (1.0 - 0.6 * smoothstep(0.6, 0.95, s5))), 0.0); }`); };
    M.customProgramCacheKey = () => key0 + '|vivid5' + k; M.needsUpdate = true; } }); }

// ---------------- камера стиля 1 ----------------
// CK: [t, pos, target, fov, вид]; вид: нет — плавный проезд, 'whip' — быстрый перелёт с размытием, 'cut' — склейка в этот ключ. pos/target — массив или функция (t) => [x,y,z].
// Правило темпа: новый план, действие или надпись каждые 1–2 с; план не стоит — внутри него медленный наезд.
export function camera5(CK, o = {}) { const parts = []; for (const k of CK) { if (!parts.length || k[4] === 'cut') parts.push([]); parts[parts.length - 1].push(k); }
  const run = parts.map((p) => ({ t0: p[0][0], f: keyCamera(p, { blurK: STYLE5.blurK, ...o }) })); return (t, cam, blur) => { let i = 0; while (i + 1 < run.length && run[i + 1].t0 <= t + 1e-6) i++; const c = run[i].f(t, cam, blur);
    if (blur && parts[i].find((k) => k[0] >= t)?.[4] !== 'whip') blur.enabled = false; return c; }; } // размытие — только в перелётах: бегущий герой в кадре остаётся резким

// ---------------- движения стиля 3 ----------------
// путь по земле: keys [[t, x, z], …]; ry0/ry1 — куда смотрит до старта и после остановки. at(t) → { x, z, ry, d (пройдено, м) }
export function path5(keys, { ry0 = null, ry1 = null, turn = 0.28 } = {}) {
  const c = new THREE.CatmullRomCurve3(keys.map(([, x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), L = c.getLength(), t0 = keys[0][0], t1 = keys[keys.length - 1][0];
  const mixA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; const e = 0.16; // разгон и торможение — по 16 % пути времени
  const ease = (u) => { const v = 1 / (1 - e); return u < e ? v * u * u / (2 * e) : u > 1 - e ? 1 - v * (1 - u) * (1 - u) / (2 * e) : v * (u - e / 2); };
  return { t0, t1, L, at(t) { const u = clamp((t - t0) / (t1 - t0)), k = ease(u), p = c.getPointAt(k), q = c.getTangentAt(k); let ry = Math.atan2(q.x, q.z); if (ry0 != null) ry = mixA(ry0, ry, smooth(seg(t, t0 - turn * 0.5, t0 + turn * 0.5))); if (ry1 != null) ry = mixA(ry, ry1, smooth(seg(t, t1 - turn * 0.6, t1 + turn * 0.4))); return { x: p.x, z: p.z, ry, d: k * L }; } }; }
// дорожка клипов: [[t0, 'Idle'], [t, 'Run', { path }], [t, 'Angry', { off: 2, speed: 1, mix: 0.3, head: 0.3 }], …]
// off — с какой секунды клипа; mix — длина перехода в этот клип; path — ноги идут по пройденному пути; hold: 2.4 — играет один раз до этой секунды клипа и замирает; прочее — как в ch.mo
export function play5(ch, t, track) { let i = 0; while (i + 1 < track.length && track[i + 1][0] <= t) i++;
  const tm = ([t0, clip, o = {}]) => { const q = (o.off || 0) + (o.path ? o.path.at(t).d / ch.speed(clip) : (t - t0) * (o.speed ?? 1)); return o.hold ? Math.min(q, o.hold - 0.02) : q; };
  const [t0, clip, o = {}] = track[i], k = i ? smooth(seg(t, t0, t0 + (o.mix ?? 0.25))) : 1; const { off, speed, mix, path, hold, ...rest } = o; const P = { head: 0.6, ...rest }; const p = track[i - 1];
  ch.mo = k < 1 ? { clip: p[1], t: tm(p), mix: clip, mixT: tm(track[i]), k, ...P } : { clip, t: tm(track[i]), ...P }; }
// поставить героя на путь (последний начавшийся из списка)
export function follow5(ch, t, paths) { let p = paths[0]; for (const q of paths) if (t >= q.t0 - 0.14) p = q; const a = p.at(t); ch.group.position.set(a.x, ch.group.position.y, a.z); ch.group.rotation.y = a.ry; return a; }
