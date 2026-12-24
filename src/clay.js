// Пластилин: отпечатки пальцев, вмятины, замины и лёгкая неровность цвета на ЛЮБОЙ модели.
// Текстура кладётся в шейдере с трёх сторон (triplanar) по размерам самой модели: не тянется, не наслаивается на полюсах сфер,
// одинаковой величины на голове, руке и диване, а вдали сама сглаживается (хранится наклон, а не высота) — поэтому не мерцает.
//   const clay = makeClay(renderer); clay(root, { tile: 0.55, k: 1, rough: 0.55, skip: (mesh) => false });
import * as THREE from 'three';
import { clamp, lerp, rng, smooth } from './lib.js';

let texC = null;
export function clayTexture(N = 1024) { if (texC) return texC; const h = new Float32Array(N * N), r = rng(42);
  const spot = (cx, cy, R, f) => { for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) / R; if (d < 1) h[((y + N) % N) * N + ((x + N) % N)] += f(dx, dy, d); } };
  for (let i = 0; i < 46; i++) { const a = (r() > 0.4 ? -1 : 0.8) * (3 + r() * 4); spot(r() * N, r() * N, 60 + r() * 100, (x, y, d) => a * (1 - d * d) ** 2); } // мягкие вмятины и бугорки
  const P = []; let g = 0; while (P.length < 11 && g++ < 4000) { const x = r() * N, y = r() * N; const w = (d) => Math.min(Math.abs(d), N - Math.abs(d)); if (P.every((q) => Math.hypot(w(q[0] - x), w(q[1] - y)) > 235)) P.push([x, y]); } // отпечатки не перекрываются
  for (const [cx, cy] of P) { const rot = r() * 6.28, c = Math.cos(rot), s = Math.sin(rot), ph = r() * 6, R = 88 + r() * 22; spot(cx, cy, R, (x, y) => { const u = (x * c + y * s) / 0.78, v = -x * s + y * c; const d = Math.hypot(u, v) / R; if (d >= 1) return 0; const m = smooth(clamp((1 - d) / 0.3)); const q = Math.hypot(u, v * 0.72 + 12) + 3 * Math.sin(Math.atan2(v, u) * 3 + ph); return m * (-3.2 + 0.62 * Math.sin(q * 6.283 / 12.5)); }); }
  for (let i = 0; i < 20; i++) { let x = r() * N, y = r() * N, a = r() * 6.28; const n = 50 + r() * 90, b = (r() - 0.5) * 0.03; for (let k = 0; k < n; k++) { const e = Math.sin(k / n * 3.14) * 0.42; spot(x, y, 5, (dx, dy, d) => -e * (1 - d) ** 2); x += Math.cos(a) * 1.6; y += Math.sin(a) * 1.6; a += b; } } // замины
  for (let i = 0; i < 2600; i++) { const a = (r() - 0.5) * 0.9; spot(r() * N, r() * N, 3 + r() * 6, (x, y, d) => a * (1 - d * d)); }
  const D = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)]; const enc = (v) => Math.round(clamp(0.5 + v * 0.8) * 255);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; D[i] = enc((at(x + 1, y) - at(x - 1, y)) / 2); D[i + 1] = enc((at(x, y + 1) - at(x, y - 1)) / 2); D[i + 2] = Math.round(clamp(0.5 + at(x, y) * 0.05) * 255); D[i + 3] = 255; }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return (texC = t); }

export function makeClay(renderer) { const tex = clayTexture(); tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); const done = new Set();
  return function clay(root, { tile = 0.55, k = 1, tone = 0.16, rough = 0.55, unscaled = false, skip = () => false } = {}) {
    root.traverse((o) => { if (!o.isMesh || skip(o)) return; for (const m of [].concat(o.material)) { if (done.has(m) || !m.isMeshStandardMaterial || m.transparent || m.metalness > 0.3 || Object.hasOwn(m, 'onBeforeCompile')) continue; done.add(m);
      const U = { clT: { value: tex }, clP: { value: new THREE.Vector4(1 / tile, k, tone, (done.size * 0.37) % 1) } }; m.roughness = Math.max(rough, Math.min(m.roughness, 0.8)); m.metalness = Math.min(m.metalness, 0.05);
      m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vClP, vClN; varying mat3 vClR;').replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec3 cs = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vClR = mat3(modelViewMatrix[0].xyz / cs.x, modelViewMatrix[1].xyz / cs.y, modelViewMatrix[2].xyz / cs.z); vClP = position${unscaled ? '' : ' * cs'}; vClN = normal / cs; }`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vClP, vClN; varying mat3 vClR; uniform sampler2D clT; uniform vec4 clP;')
          .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 clW = pow(abs(normalize(vClN)), vec3(5.0)); clW /= clW.x + clW.y + clW.z; vec3 clQ = vClP * clP.x + clP.w * vec3(1.0, 1.7, 2.3);
          vec3 clA = texture2D(clT, clQ.zy).rgb - 0.5, clB = texture2D(clT, clQ.xz + 0.31).rgb - 0.5, clC = texture2D(clT, clQ.xy + 0.67).rgb - 0.5;
          vec3 clG = clW.x * vec3(0.0, clA.g, clA.r) + clW.y * vec3(clB.r, 0.0, clB.g) + clW.z * vec3(clC.r, clC.g, 0.0); diffuseColor.rgb *= 1.0 + clP.z * dot(clW, vec3(clA.b, clB.b, clC.b)) * 2.0;`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 gv = vClR * clG * 1.25; gv -= dot(gv, normal) * normal; normal = normalize(normal - clP.y * gv); }`); };
      m.customProgramCacheKey = () => 'clay' + unscaled; m.needsUpdate = true; } }); }; }
