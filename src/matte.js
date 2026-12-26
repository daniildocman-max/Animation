// Матовое сглаживание текстур (стиль 1, по желанию): пластилин «под мат» — без бликов, с мягкой фактурой и бархатным краем.
//  1) applyMatte(scene) — один раз, когда вся сцена собрана: материалы без блеска, рельеф мягче, карты слегка размыты,
//     по контуру форм — бархатная подсветка (как у матовой глины).
//  2) composer.addPass(makeMatteSmooth(W, H)) — после OutputPass, перед грейдингом: сглаживает мелкое зерно текстур,
//     не трогая края предметов (билатеральный фильтр), и чуть поднимает чёрное — матовая «бумажная» тональность.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const softCache = new Map();
function softTexture(t, px) { // размытая копия canvas-текстуры (повторы и цветовое пространство сохраняются)
  if (!t?.image?.getContext || t.userData.noMatte) return t;
  if (softCache.has(t)) return softCache.get(t);
  const src = t.image, c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d');
  g.filter = `blur(${px * src.width / 1024}px)`; g.drawImage(src, 0, 0);
  const n = t.clone(); n.source = new THREE.Source(c); n.anisotropy = 16; n.needsUpdate = true; softCache.set(t, n); return n;
}
function velvet(shader) { // мягкая светлая кромка: матовая поверхность рассеивает свет на скользящих углах
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
    `float mRim = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.6);
     outgoingLight = outgoingLight * (1.0 + 0.32 * mRim) + diffuseColor.rgb * 0.05 * mRim;
     #include <opaque_fragment>`);
}
export function applyMatte(root, { roughness = 0.96, bump = 0.32, blur = 1.6, skip = () => false } = {}) {
  const done = new Set();
  root.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) {
    if (!m.isMeshStandardMaterial || done.has(m) || m.userData.noMatte || skip(o, m)) continue; done.add(m);
    m.roughness = Math.max(m.roughness, roughness); m.metalness *= 0.15; if (m.isMeshPhysicalMaterial && !m.transparent) m.clearcoat = 0;
    if (m.bumpMap) { m.bumpScale *= bump; m.bumpMap = softTexture(m.bumpMap, blur * 1.6); }
    if (m.map && !m.transparent && !m.alphaTest) m.map = softTexture(m.map, blur);
    if (!m.transparent) m.onBeforeCompile = velvet; m.needsUpdate = true; } });
}
export function makeMatteSmooth(W, H, { amount = 0.85, lift = 0.022 } = {}) {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H).multiplyScalar(W / 1080 * 1.7) }, amount: { value: amount }, lift: { value: lift } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; uniform float amount, lift; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; vec3 s = c; float n = 1.0;
        for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, r = i < 5 ? 0.8 : 1.7; vec3 q = texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * r * px).rgb;
          vec3 d = q - c; float w = exp(-dot(d, d) * 160.0); s += q * w; n += w; }
        c = mix(c, s / n, amount); c = c * (1.0 - lift) + lift * vec3(1.0, 0.97, 0.92); gl_FragColor = vec4(c, 1.0); }` });
}
