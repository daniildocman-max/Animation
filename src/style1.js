// Общие улучшения ОСНОВНОГО СТИЛЯ (пластилин). Проверены на ролике «Скрепка выдала шпиона» (src/stories/clip.js).
//  1) Шапки, подогнанные по голове Char3D: без щелей между шапкой и головой и без волос сквозь шапку.
//     putHat(ch, 'pilotka' | 'furazhka', { color, hair })
//  2) Мягкое сжатие светов (без засвета, насыщенность сохраняется): composer.addPass(makeSoftHighlights())
//     последним проходом (после грейдинга). В крупных планах бумаги/белых предметов: setSoftHighlights(pass, true).
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { clamp, lerp, rng, canvasTex } from './lib.js';

const sm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
const metal = (c, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.7 });
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

// ---------- гладкие волосы-«шлем» (под шапку; у Char3D колючие волосы скрываются) ----------
let strandsT = null;
function strands() { if (strandsT) return strandsT; strandsT = canvasTex(256, 256, (g, w, h) => { const r = rng(61); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h; g.strokeStyle = r() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.3)'; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y + 8, x + (r() - 0.5) * 6, y + 14 + r() * 12); g.stroke(); } }, [3, 2]); return strandsT; }
export function makeSmoothHair(col, { front = 0.3, side = 0.5, back = 0.66, R = 0.314 } = {}) {
  const geo = new THREE.SphereGeometry(R, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.7); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const th = Math.acos(clamp(y / R, -1, 1)); const az = Math.atan2(x, z);
    const fr = Math.cos(az); const lim = Math.PI * (fr > 0 ? lerp(side, front, fr * fr) : lerp(side, back, fr * fr)); const tt = Math.min(th, lim); const rr = R * (th > lim ? 0.97 : 1);
    p.setXYZ(i, Math.sin(tt) * Math.sin(az) * rr, Math.cos(tt) * rr, Math.sin(tt) * Math.cos(az) * rr); }
  geo.computeVertexNormals(); geo.scale(1.0, 1.08, 0.97);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, map: strands(), roughness: 0.75 })); m.castShadow = true; m.receiveShadow = true; m.position.y = 0.3; return m; }

export function makeStar(r = 0.05, col = 0xd8241c) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelThickness: r * 0.08, bevelSize: r * 0.06, bevelSegments: 1 });
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.2, emissive: col, emissiveIntensity: 0.15 })); }

// ---------- пилотка: купол со смятым гребнем + отвороты, сужающиеся книзу ----------
export function makePilotka(col, { w = 0.285, l = 0.29, h = 0.18, top = 0.42, star = true } = {}) { const g = new THREE.Group(); const c = new THREE.Color(col);
  const geo = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const pinch = lerp(1, top, Math.pow(y, 1.6)); p.setXYZ(i, x * w * pinch, 0.055 + y * h + z * z * 0.07 * (0.4 + y), z * l); }
  geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, sm(c, { roughness: 0.8, side: THREE.DoubleSide })));
  const bg = new THREE.CylinderGeometry(1.0, 0.96, 1, 48, 1, true); bg.scale(w, 0.075, l); bg.translate(0, 0.035, 0);
  g.add(new THREE.Mesh(bg, sm(c.clone().multiplyScalar(0.88), { roughness: 0.8, side: THREE.DoubleSide })));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 64), sm(c.clone().multiplyScalar(0.7))); lip.rotation.x = Math.PI / 2; lip.scale.set(w, l, 1); lip.position.y = 0.072; g.add(lip);
  if (star) { const st = makeStar(0.036); st.position.set(0, 0.04, l + 0.008); st.rotation.x = 0.05; g.add(st); }
  shadowAll(g); return g; }

// ---------- фуражка: околыш, широкая тулья, лакированный козырёк, ремешок, звезда ----------
export function makeFurazhka(col, { R = 0.28, band = 0xb8281e, star = true } = {}) { const g = new THREE.Group(); const c = new THREE.Color(col);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(R, R - 0.01, 0.09, 48, 1, true), sm(band, { roughness: 0.6, side: THREE.DoubleSide })); b.position.y = 0.045; g.add(b);
  const prof = [[0.0, 0.2], [0.2, 0.2], [0.33, 0.19], [0.385, 0.165], [0.37, 0.12], [R, 0.09]].map(([x, y]) => new THREE.Vector2(x, y));
  const crown = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), sm(c, { roughness: 0.75, side: THREE.DoubleSide })); crown.scale.z = 1.06; g.add(crown);
  const pip = new THREE.Mesh(new THREE.TorusGeometry(0.376, 0.008, 6, 48), sm(band)); pip.rotation.x = Math.PI / 2; pip.position.y = 0.152; pip.scale.set(1, 1.06, 1); g.add(pip);
  const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.018, 32, 1, false, -Math.PI * 0.42, Math.PI * 0.84), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.18, metalness: 0.3 }));
  vis.scale.set(1, 1, 0.62); vis.position.set(0, 0.005, 0.12 + (R - 0.31) * 0.6); vis.rotation.x = 0.32; g.add(vis);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(R + 0.006, 0.008, 6, 32, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3 })); strap.rotation.set(Math.PI / 2, 0, Math.PI * 0.15); strap.position.y = 0.025; g.add(strap);
  for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), metal(0xc8a040, 0.3)); k.position.set(sx * (R - 0.04), 0.03, Math.sqrt(R * R - (R - 0.04) ** 2) + 0.012); g.add(k); }
  if (star) { const st = makeStar(0.042); st.position.set(0, 0.048, R + 0.006); g.add(st); }
  shadowAll(g); return g; }

// Посадка, проверенная расчётом (ни одна точка волос/головы не выходит сквозь шапку, щель у края ≤ 1,3–2,7 см модели)
// и кадрами со всех сторон. Не менять размеры/положение без повторной проверки.
const FIT = {
  pilotka: { make: makePilotka, pos: [0.01, 0.41, 0], rot: [0.04, 0, -0.05], hair: [0.97, 0.92, 0.97] },
  furazhka: { make: makeFurazhka, pos: [0, 0.425, 0], rot: [-0.2, 0, 0], hair: [0.98, 0.9, 0.98] }, // наклон назад — козырёк не закрывает глаза
};
// Надеть шапку на Char3D: скрыть колючие волосы, поставить гладкие (сжатые под шапкой) и шапку.
export function putHat(ch, kind, { color = '#8a8a5a', hair = ch.o?.hair || '#5a3a22', ...opts } = {}) {
  const f = FIT[kind]; if (!f) throw new Error('putHat: неизвестная шапка ' + kind);
  if (ch.hair) ch.hair.visible = false;
  ch.head.children.filter((m) => m.isMesh && m.geometry.type === 'ConeGeometry').forEach((m) => (m.visible = false));
  if (!ch.hairMesh) { ch.hairMesh = makeSmoothHair(hair); ch.head.add(ch.hairMesh); }
  ch.hairMesh.scale.set(...f.hair);
  const hat = f.make(color, opts); hat.position.set(...f.pos); hat.rotation.set(...f.rot); ch.head.add(hat); ch.hatMesh = hat; return hat;
}

// ---------- мягкое сжатие светов ----------
// Плавно сжимает только яркие места (выше knee) по максимальному каналу: соотношение R:G:B сохраняется,
// поэтому насыщенность не падает, а бумага/кожа/белое не «выбиваются» в плоское пятно.
export const SoftHighlightsShader = {
  uniforms: { tDiffuse: { value: null }, knee: { value: 0.72 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float knee; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float m = max(max(c.r, c.g), c.b);
      if (m > knee) { float nm = knee + (1.0 - knee) * (1.0 - exp(-(m - knee) / (1.0 - knee))) * 0.97; c *= nm / m; }
      gl_FragColor = vec4(c, 1.0); }`,
};
export const SOFT_KNEE = 0.72, SOFT_KNEE_INSERT = 0.6;
export function makeSoftHighlights(knee = SOFT_KNEE) { const p = new ShaderPass(SoftHighlightsShader); p.uniforms.knee.value = knee; return p; }
export function setSoftHighlights(pass, insert) { pass.uniforms.knee.value = insert ? SOFT_KNEE_INSERT : SOFT_KNEE; }
// Рекомендуемые уровни, без засвета: вспышки flash ≤ 0.2 (было 0.25–0.45), bloom 0.18 в сцене и 0.05 во вставках.
export const STYLE1_FLASH_MAX = 0.2, STYLE1_BLOOM = 0.18, STYLE1_BLOOM_INSERT = 0.05;
