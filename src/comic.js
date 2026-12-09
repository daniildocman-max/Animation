// «Стиль 2» — комикс. Включается в любой истории: applyComic(...) после постройки сцены и композера,
// а HUD — hud.enableComic() (см. src/hud2d.js). В историях флаг берётся из ?style=2 (или ?look=comic).
// Что делает: все Standard/Phong/Lambert-материалы → MeshToonMaterial (3 ступени света, цвета насыщеннее),
// чёрные контуры «inverted hull» (толщина постоянна на экране), выключает bloom и tone mapping,
// добавляет последний проход: растровые точки в тенях, лёгкая постеризация, бумага, тёплый оттенок.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const COMIC_STYLE = () => { const q = new URLSearchParams(location.search); return q.get('style') === '2' || q.get('look') === 'comic'; };

// opts: { scene, people: [Char3D], renderer, composer, bloom?, W, H, skip?: [textures to drop, e.g. clay tone], ink?: 0.0045, sat?: 1.35 }
export function applyComic({ scene, people = [], renderer, composer, bloom, W, H, skip = [], ink = 0.0045, sat = 1.35 }) {
  const grad = new THREE.DataTexture(new Uint8Array([80, 80, 80, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const inkM = new THREE.MeshBasicMaterial({ color: 0x141414, side: THREE.BackSide, fog: false });
  inkM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); vec3 nrm = normalize(normalMatrix * normal); mvPosition.xyz += nrm * (${ink.toFixed(5)} * -mvPosition.z); gl_Position = projectionMatrix * mvPosition;`); };
  const defOBC = THREE.Material.prototype.onBeforeCompile; const cache = new Map(); const faces = new Set(people.map((p) => p.faceMesh)); const hulls = []; const drop = new Set(skip);
  scene.traverse((o) => {
    if (!o.isMesh || faces.has(o)) return; const m = o.material;
    // shader materials and materials patched with onBeforeCompile (soil strata, water…) keep their own look
    if (Array.isArray(m) || !m || m.isShaderMaterial || m.onBeforeCompile !== defOBC || !(m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial)) return;
    let n = cache.get(m);
    if (!n) { const c = m.color.clone(); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * 1.3), hsl.l);
      n = new THREE.MeshToonMaterial({ color: c, map: drop.has(m.map) ? null : m.map, gradientMap: grad, transparent: m.transparent, opacity: m.opacity, side: m.side, vertexColors: m.vertexColors, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, alphaTest: m.alphaTest, depthWrite: m.depthWrite, alphaMap: m.alphaMap });
      cache.set(m, n); }
    o.material = n; const t = o.geometry.type;
    if (!o.isInstancedMesh && !m.transparent && t !== 'PlaneGeometry' && t !== 'ShapeGeometry' && o.geometry.attributes.normal) hulls.push(o);
  });
  for (const o of hulls) { const h = new THREE.Mesh(o.geometry, inkM); h.castShadow = false; h.receiveShadow = false; o.add(h); }
  if (bloom) bloom.enabled = false; renderer.toneMapping = THREE.NoToneMapping;
  const half = new ShaderPass({ uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(W, H) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); vec2 p = vUv * res; mat2 r = mat2(0.707,-0.707,0.707,0.707); vec2 q = r * p / (9.0 * res.x / 1080.0); vec2 f = fract(q) - 0.5;
        float dr = clamp((0.6 - l) * 1.3, 0.0, 0.75); float d = smoothstep(dr, dr - 0.08, length(f)); c = mix(c, c * 0.35, d * step(0.02, dr));
        c = floor(c * 6.0 + 0.5) / 6.0 * 0.5 + c * 0.5; c = mix(vec3(dot(c, vec3(0.333))), c, ${sat.toFixed(2)}); c = c * 1.1 + 0.015; c *= mix(0.94, 1.0, h(floor(p / 2.0))); c *= vec3(1.02, 1.0, 0.93); gl_FragColor = vec4(c, 1.0); }` });
  composer.addPass(half); return half;
}
