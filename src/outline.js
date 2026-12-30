// Мягкая обводка по контуру предметов и рисунка текстур (экранный проход, без «комикса»: материалы и свет не меняются).
// Подключение: const ol = addOutline(composer, cam, W, H) СРАЗУ после RenderPass; рендерить с --ss 2 (сглаживание линий).
//  - контур и рёбра предметов: лапласиан 1/z (на плоскости он равен нулю — наклонные поверхности не пачкаются);
//  - контур рисунка: перепад цветового тона (не яркости — тени не обводятся).
// ol.uniforms: ink (сила 0..1), tex (сила линий на текстурах), wd (толщина, px кадра 1080), far (дальше линии гаснут).
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export function addOutline(composer, cam, W, H, { ink = 0.9, tex = 0.5, wd = 2.2, far = 14 } = {}) {
  for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType); rt.dispose(); }
  const p = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, scale: { value: W / 1080 }, nf: { value: new THREE.Vector2() },
      ink: { value: ink }, tex: { value: tex }, wd: { value: wd }, far: { value: far } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform highp sampler2D tDepth; uniform vec2 px, nf; uniform float scale, ink, tex, wd, far; varying vec2 vUv;
      float iz(vec2 o){ return (nf.y - texture2D(tDepth, vUv + o).r * (nf.y - nf.x)) / (nf.x * nf.y); }
      vec3 hue(vec2 o){ vec3 c = sqrt(clamp(texture2D(tDiffuse, vUv + o).rgb, 0.0, 1.0)); return c / (c.r + c.g + c.b + 0.35); }
      void main(){ vec4 src = texture2D(tDiffuse, vUv); vec2 r = px * wd * scale, d = r * 0.707;
        float c = iz(vec2(0.0)), a1 = iz(vec2(r.x, 0.0)), a2 = iz(vec2(-r.x, 0.0)), b1 = iz(vec2(0.0, r.y)), b2 = iz(vec2(0.0, -r.y));
        float e1 = iz(d), e2 = iz(-d), f1 = iz(vec2(d.x, -d.y)), f2 = iz(vec2(-d.x, d.y));
        float m = max(c, max(max(max(a1, a2), max(b1, b2)), max(max(e1, e2), max(f1, f2))));
        float l = max(max(abs(a1 + a2 - 2.0 * c), abs(b1 + b2 - 2.0 * c)), max(abs(e1 + e2 - 2.0 * c), abs(f1 + f2 - 2.0 * c))) / max(m, 1e-6);
        float e = 0.45 * smoothstep(0.003, 0.009, l) + 0.55 * smoothstep(0.014, 0.045, l);
        vec3 h1 = hue(vec2(r.x, 0.0)) - hue(vec2(-r.x, 0.0)), h2 = hue(vec2(0.0, r.y)) - hue(vec2(0.0, -r.y));
        float k = smoothstep(0.08, 0.2, sqrt(dot(h1, h1) + dot(h2, h2)));
        float z = 1.0 / max(m, 1e-6), fade = 1.0 - smoothstep(far * 0.45, far, z);
        float o = clamp(max(e * ink, k * tex), 0.0, 1.0) * fade;
        gl_FragColor = vec4(mix(src.rgb, src.rgb * vec3(0.10, 0.07, 0.06), o), src.a); }` });
  const base = p.render;
  p.render = function (renderer, writeBuffer, readBuffer, ...rest) { this.uniforms.tDepth.value = readBuffer.depthTexture; this.uniforms.nf.value.set(cam.near, cam.far); base.call(this, renderer, writeBuffer, readBuffer, ...rest); };
  composer.addPass(p); return p;
}

// Сглаживание самих моделей: у шаров, цилиндров, торов и икосфер под root увеличивает число граней (с обводкой гранёный силуэт заметен).
// Форма, сдвиг/масштаб геометрии и UV сохраняются; изменённые вручную, flatShading и гранёные намеренно (≤ 6 граней) не трогает.
export function smoothGeometry(root, seg = 64) {
  const cache = new Map(), V = THREE.Vector3; let n = 0;
  const up = (v, min) => Math.max(v, min);
  const make = {
    SphereGeometry: (p) => p.widthSegments > 6 && p.widthSegments < seg && [new THREE.SphereGeometry(...Object.values(p)), new THREE.SphereGeometry(p.radius, seg, up(p.heightSegments, seg / 2), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength)],
    CylinderGeometry: (p) => p.radialSegments > 6 && p.radialSegments < seg && [new THREE.CylinderGeometry(...Object.values(p)), new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, seg, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength)],
    TorusGeometry: (p) => p.tubularSegments > 6 && p.tubularSegments < seg && [new THREE.TorusGeometry(...Object.values(p)), new THREE.TorusGeometry(p.radius, p.tube, up(p.radialSegments, 20), seg, p.arc)],
    IcosahedronGeometry: (p) => p.detail > 0 && p.detail < 10 && [new THREE.IcosahedronGeometry(p.radius, p.detail), new THREE.IcosahedronGeometry(p.radius, 10)],
  };
  const conv = (g) => { const mk = make[g.type]; const r = mk && g.parameters && mk(g.parameters); if (!r) return null; const [old, fine] = r; const a = g.attributes.position, b = old.attributes.position; if (a.count !== b.count || Object.keys(g.morphAttributes).length || g.attributes.color) return null;
    g.computeBoundingBox(); old.computeBoundingBox(); const s = g.boundingBox.getSize(new V()).divide(old.boundingBox.getSize(new V())); const o = g.boundingBox.min.clone().sub(old.boundingBox.min.clone().multiply(s)); if (![s.x, s.y, s.z].every((v) => Number.isFinite(v) && v > 0)) return null;
    const tol = g.boundingBox.getSize(new V()).length() * 1e-3, v = new V(), w = new V(); for (let i = 0; i < a.count; i++) if (v.fromBufferAttribute(b, i).multiply(s).add(o).distanceTo(w.fromBufferAttribute(a, i)) > tol) return null;
    return fine.applyMatrix4(new THREE.Matrix4().makeScale(s.x, s.y, s.z).setPosition(o)); };
  root.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || (!Array.isArray(m.material) && m.material.flatShading)) return; if (!cache.has(m.geometry)) cache.set(m.geometry, conv(m.geometry)); const f = cache.get(m.geometry); if (f) { m.geometry = f; n++; } });
  return n;
}

// Мягкость картинки: последним проходом. blur — лёгкое смягчение резкости (доля), glow — широкое нежное свечение (доля); радиусы в px кадра 1080.
export function addSoften(composer, W, H, { blur = 0.55, r = 1.5, glow = 0.13, R = 20 } = {}) {
  const p = new ShaderPass({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H).multiplyScalar(W / 1080) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb, s = c * 2.0, w = c; float sw = 1.0;
        for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; s += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * px * ${r.toFixed(2)}).rgb; }
        for (int i = 0; i < 28; i++) { float f = (float(i) + 0.5) / 28.0, a = float(i) * 2.39996; float k = 1.0 - f * 0.7; w += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * px * ${R.toFixed(1)} * sqrt(f)).rgb * k; sw += k; }
        c = mix(c, s / 10.0, ${blur.toFixed(2)}); c = mix(c, w / sw, ${glow.toFixed(2)}); gl_FragColor = vec4(c, 1.0); }` });
  composer.addPass(p); return p;
}
