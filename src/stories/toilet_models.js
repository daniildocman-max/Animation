// Модели ролика «Лайфхак Унитаз»: тюбик с отверстиями и пастой, шило, валик, унитаз-макет с окном в бачке, вода-шейдеры.
// Класс Труда, верстак, коврик, линейка — из hologram_models.js.
import * as THREE from 'three';
import { clamp, lerp, rng, smooth, canvasTex, roundRectShape } from '../lib.js';
import { V3, sm, mtl, box, cyl, sph, plainWood } from './hologram_models.js';

const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  vec3 pal(float x){ x = fract(x) * 4.0; vec3 a = vec3(1.0, 0.42, 0.68), b = vec3(1.0, 0.84, 0.32), c = vec3(0.32, 0.90, 0.62), d = vec3(0.62, 0.48, 1.0); return x < 1.0 ? mix(a, b, smoothstep(0.2, 0.8, x)) : x < 2.0 ? mix(b, c, smoothstep(0.2, 0.8, x - 1.0)) : x < 3.0 ? mix(c, d, smoothstep(0.2, 0.8, x - 2.0)) : mix(d, a, smoothstep(0.2, 0.8, x - 3.0)); } // цвета пасты
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }`;
const latheX = (p, pts, m, x, y) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 72), m); o.rotation.z = -Math.PI / 2; o.position.set(x, y, 0); o.castShadow = o.receiveShadow = true; p.add(o); return o; }; // ось вдоль +x

// ---------- тюбик: хвост в −x, колпачок в +x, низ на y = 0 ----------
export const TR = 0.42, TX0 = -1.25, TL = 2.3;
export function tubeSect(u, ur) { // полуширина и полувысота сечения; ur — докуда тюбик прокатан валиком
  const f = ur > 0 ? 1 - smooth((u - ur + 0.12) / 0.18) : 0, hh = Math.max(0.022, TR * Math.pow(Math.sin(clamp(u) * Math.PI / 2), 0.75));
  return [lerp(0.58, TR, smooth(u)) * (1 + 0.06 * f), Math.max(0.022, hh * lerp(1 + (ur > 0 ? 0.03 : 0), 0.34, f))]; }
export function tubePoint(u, th, ur, off = 0) { const [w, h] = tubeSect(u, ur); const n = V3(0, Math.cos(th) / h, Math.sin(th) / w).normalize(); return { p: V3(TX0 + TL * u, h + h * Math.cos(th), w * Math.sin(th)).addScaledVector(n, off), n }; }
// отверстия: шахматная сетка на верхней стороне; левое шило берёт левую половину, правое — правую
export const HOLES = []; for (let c = 0; c < 7; c++) for (let r = 0; r < 4; r++) HOLES.push({ u: 0.36 + c * 0.087, th: -0.78 + ((r % 4) + (c % 2 ? 0.5 : 0)) * 0.44, side: c < 4 ? 0 : 1 });
export const PASTE = [0xff4f93, 0xffc51f, 0x2fd08a, 0x9a62ff, 0xff7a2e];
export function makeTube() {
  const g = new THREE.Group(), NU = 90, NA = 72;
  const tex = canvasTex(2048, 2048, (c, w, h) => { // верх тюбика — середина холста по вертикали
    const b = c.createLinearGradient(0, 0, w, 0); b.addColorStop(0, '#1463c8'); b.addColorStop(1, '#1f8ae6'); c.fillStyle = b; c.fillRect(0, 0, w, h);
    const wave = (y, d, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.35, y - 150, w * 0.6, y + 150, w, y - 30); c.lineTo(w, y - 30 + d); c.bezierCurveTo(w * 0.6, y + 150 + d, w * 0.35, y - 150 + d, 0, y + d); c.fill(); };
    wave(1330, 95, '#e8362c'); wave(1425, 60, '#ffffff'); wave(1485, 70, '#36c9b0'); wave(590, 34, '#36c9b0');
    c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '900 300px Mont'; c.fillText('МЯТА', w * 0.53, 1090); c.font = '900 116px Mont'; c.fillText('ЗУБНАЯ ПАСТА', w * 0.53, 820);
  });
  const pos = new Float32Array((NU + 1) * (NA + 1) * 3), uv = [], idx = [];
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NA; j++) { uv.push(i / NU, 1 - j / NA); if (i < NU && j < NA) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const body = new THREE.Mesh(geo, sm(0xffffff, { map: tex, roughness: 0.32, side: THREE.DoubleSide })); body.castShadow = body.receiveShadow = true; g.add(body);
  box(g, 0.14, 0.06, 1.2, sm(0x0f4fa6, { roughness: 0.35 }), TX0 - 0.03, 0.03, 0, 0.025);
  latheX(g, [[TR, 0], [TR * 0.985, 0.03], [TR * 0.9, 0.07], [0.2, 0.17], [0.19, 0.24]], sm(0x1f8ae6, { roughness: 0.32 }), TX0 + TL, TR);
  latheX(g, [[0.001, 0.14], [0.27, 0.14], [0.285, 0.16], [0.255, 0.5], [0.23, 0.53], [0.001, 0.53]], sm(0xffffff, { roughness: 0.35 }), TX0 + TL, TR);
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; const r = cyl(g, 0.012, 0.014, 0.3, sm(0xe4ebf2, { roughness: 0.4 }), TX0 + TL + 0.33, TR + Math.cos(a) * 0.27, Math.sin(a) * 0.27, 10); r.rotation.z = -Math.PI / 2; r.castShadow = false; }
  const holeM = new THREE.MeshStandardMaterial({ color: 0x04142c, roughness: 0.9 }), rimM = sm(0x9fd0ff, { roughness: 0.35 });
  const N = HOLES.length, discs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.036, 28), holeM, N), rims = new THREE.InstancedMesh(new THREE.TorusGeometry(0.038, 0.0085, 12, 32), rimM, N); discs.frustumCulled = rims.frustumCulled = false; g.add(discs, rims);
  // «червячки» пасты: одна геометрия на все отверстия
  const RS = 26, RA = 24, wp = new Float32Array(N * (RS + 1) * RA * 3), wn = new Float32Array(wp.length), wi = [];
  for (let k = 0; k < N; k++) for (let i = 0; i < RS; i++) for (let j = 0; j < RA; j++) { const o = k * (RS + 1) * RA, a = o + i * RA + j, b = o + i * RA + (j + 1) % RA; wi.push(a, b, a + RA, b, b + RA, a + RA); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('normal', new THREE.BufferAttribute(wn, 3)); wg.setIndex(wi);
  { const col = [], c = new THREE.Color(); for (let k = 0; k < N; k++) for (let i = 0; i <= RS; i++) for (let j = 0; j < RA; j++) { c.setHex(PASTE[(k * 3 + (k >> 2)) % PASTE.length]); if ((j + 2 * (k % 5)) % 12 < 3) c.setHex(0xffffff); col.push(c.r, c.g, c.b); } wg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); } // цветная паста с белыми полосками
  const worms = new THREE.Mesh(wg, sm(0xffffff, { vertexColors: true, roughness: 0.28, side: THREE.DoubleSide })); worms.castShadow = worms.receiveShadow = true; worms.frustumCulled = false; g.add(worms);
  const R = rng(17), W = HOLES.map((h) => ({ ph: R() * 6.28, len: 0.27 + R() * 0.15, d: R() * 0.3, sp: R() > 0.5 ? 1 : -1 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = V3(0, 0, 1), key = {};
  // st: { ur, holes: [0..1 по каждому отверстию], paste 0..1, melt 0..1 }
  g.userData.set = (st) => {
    if (key.ur !== st.ur) { key.ur = st.ur; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NA; j++) { const { p } = tubePoint(i / NU, (j / NA) * Math.PI * 2 - Math.PI, st.ur); p.toArray(pos, (i * (NA + 1) + j) * 3); } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); }
    HOLES.forEach((h, k) => { const s = Math.max(1e-4, st.holes[k]), a = tubePoint(h.u, h.th, st.ur, 0.003); q.setFromUnitVectors(Z, a.n); m4.compose(a.p, q, V3(s, s, s)); discs.setMatrixAt(k, m4); rims.setMatrixAt(k, m4); }); discs.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
    worms.visible = st.paste > 0; if (!worms.visible) return;
    HOLES.forEach((h, k) => { const w = W[k], a = tubePoint(h.u, h.th, st.ur, -0.01), n = a.n, t1 = V3(1, 0, 0), t2 = n.clone().cross(t1); const down = V3(0, 0, Math.sign(h.th || 1) * Math.abs(Math.sin(h.th)));
      const gr = smooth(clamp((st.paste - w.d * 0.6) / (1 - w.d * 0.6))) * (1 - 0.5 * st.melt), rad = 0.04 * (1 - 0.45 * st.melt) * Math.min(1, gr * 12);
      const at = (s) => a.p.clone().addScaledVector(n, w.len * s * (1 - 0.18 * s)).addScaledVector(t1, 0.085 * s * Math.sin(5.5 * s * w.sp + w.ph)).addScaledVector(t2, 0.085 * s * Math.cos(5.5 * s * w.sp + w.ph)).addScaledVector(down, 0.12 * s * s);
      const sp = at(gr).distanceTo(at(Math.max(0, gr - 0.02))) / 0.02 || 1, cs = Math.min(gr, rad / sp), B = RS - 10; let X = t1.clone();
      for (let i = 0; i <= RS; i++) { const f = i <= B ? 0 : (i - B) / 10 * Math.PI / 2, tail = Math.sin(f), rr = rad * Math.cos(f), s = i <= B ? (gr - cs) * i / B : gr - cs + cs * tail; // полусфера на кончике
        const c = at(s), T = at(s + 0.01).sub(at(s - 0.01)).normalize(); X = X.addScaledVector(T, -X.dot(T)).normalize(); const Y = T.clone().cross(X);
        for (let j = 0; j < RA; j++) { const an = j / RA * Math.PI * 2, d = X.clone().multiplyScalar(Math.cos(an)).addScaledVector(Y, Math.sin(an)), o = (k * (RS + 1) * RA + i * RA + j) * 3; c.clone().addScaledVector(d, rr).toArray(wp, o); d.multiplyScalar(1 - tail).addScaledVector(T, tail).normalize().toArray(wn, o); } } });
    wg.attributes.position.needsUpdate = wg.attributes.normal.needsUpdate = true; };
  return g; }

export function makeAwl(col) { const g = new THREE.Group(); // остриё в 0, ручка по +y
  cyl(g, 0.026, 0.002, 0.62, mtl(0xd6dde6, 0.2), 0, 0.31, 0, 28); cyl(g, 0.06, 0.05, 0.1, mtl(0xf0c060, 0.3), 0, 0.64, 0, 32);
  const h = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0.68], [0.06, 0.68], [0.1, 0.78], [0.085, 0.95], [0.13, 1.2], [0.14, 1.36], [0.1, 1.5], [0.001, 1.54]].map(([a, b]) => new THREE.Vector2(a, b)), 56), sm(col, { roughness: 0.4 })); h.geometry.computeVertexNormals(); h.castShadow = true; g.add(h); return g; }
export const ROLL_R = 0.24;
export function makeRoller() { const g = new THREE.Group(), r = new THREE.Group(); // ось вдоль z
  const c = cyl(r, ROLL_R, ROLL_R, 1.5, plainWood(0xe2ad6a), 0, 0, 0, 72); c.rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const e = cyl(r, 0.17, 0.215, 0.05, plainWood(0xc98848), 0, 0, s * 0.77, 56); e.rotation.x = s * Math.PI / 2; const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.4, 12, 32), sm(0xe23b30, { roughness: 0.35 })); h.rotation.x = Math.PI / 2; h.position.z = s * 1.05; h.castShadow = true; r.add(h); box(r, 0.03, 0.03, 1.46, plainWood(0xb9773c), 0, ROLL_R - 0.006, 0, 0.012); }
  g.add(r); g.userData.r = r; return g; }

// ---------- унитаз-макет (низ на y = 0, чаша к +z, бачок сзади с окном-разрезом) ----------
export const RIM = 2.3, BZ = 0.35, CZ = -1.8, CW = 3.6, CD = 1.7, CY0 = 2.35, CY1 = 5.0, WY = 1.42, LV_HI = 4.35, LV_LO = 2.72;
const inner = (v, a, ins = 0) => { const k = 1 - 0.72 * v * v, rx = 0.95 * k - ins, rz = 1.2 * k - ins; return V3(rx * Math.sin(a), RIM - 0.05 - 1.1 * v + ins * 0.4, BZ - 0.15 * v + rz * Math.cos(a)); };
function loft(fn, NV, NA) { const p = [], uv = [], ix = []; for (let i = 0; i <= NV; i++) for (let j = 0; j <= NA; j++) { p.push(...fn(i / NV, j / NA * Math.PI * 2).toArray()); uv.push(j / NA, i / NV); if (i < NV && j < NA) { const a = i * (NA + 1) + j, b = a + NA + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= NV; i++) { const a = i * (NA + 1), b = a + NA, v = V3().fromBufferAttribute(n, a).add(V3().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g; }
export function makeToilet() {
  const g = new THREE.Group(), cer = sm(0xfbfdff, { roughness: 0.16, envMapIntensity: 1.3 }), blue = sm(0x3a9ad8, { roughness: 0.3 });
  const add = (geo, m, par = g) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  // внешняя сторона чаши: от основания через «талию» к ободу
  const K = [[0, 0.84, 1.16, 0], [0.1, 0.8, 1.12, 0], [0.75, 0.6, 0.92, 0], [1.25, 0.72, 1.02, 0.12], [1.8, 1.05, 1.32, 0.28], [2.1, 1.16, 1.44, 0.34], [2.26, 1.17, 1.45, BZ], [2.3, 1.12, 1.4, BZ], [2.3, 1.0, 1.26, BZ], [2.25, 0.95, 1.2, BZ]];
  const cv = new THREE.CatmullRomCurve3(K.map((k) => V3(k[1], k[0], k[2])), false, 'centripetal'), cz = new THREE.CatmullRomCurve3(K.map((k) => V3(k[1], k[0], k[3])), false, 'centripetal');
  add(loft((v, a) => { const q = cv.getPoint(v); return V3(q.x * Math.sin(a), q.y, cz.getPoint(v).z + q.z * Math.cos(a)); }, 90, 128), sm(0xfbfdff, { roughness: 0.16, envMapIntensity: 1.3, side: THREE.DoubleSide }));
  // внутренность чаши: налёт смывается (clean 0..1)
  const U = { t: { value: 0 }, clean: { value: 0 }, flow: { value: 0 }, mint: { value: 0 } };
  const inM = sm(0xe4f2ff, { roughness: 0.16, side: THREE.DoubleSide }); inM.onBeforeCompile = (s) => { s.uniforms.clean = U.clean; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; uniform float clean;\n' + NOISE).replace('#include <map_fragment>', `#include <map_fragment>
      { float an = vQ.x * 6.28318; vec2 c = vec2(cos(an), sin(an)); float st = fbm(c * 5.0 + vec2(0.0, vQ.y * 0.7)), sp = fbm(c * 3.0 + vQ.y * 5.0);
        float d = smoothstep(0.42, 0.68, st + 0.22 * vQ.y) * smoothstep(0.02, 0.2, vQ.y) * 0.75 + smoothstep(0.1, 0.0, abs(vQ.y - 0.72 + 0.05 * sp)) * 0.7 + smoothstep(0.55, 0.75, sp) * 0.45;
        float e = 0.55 * fract(vQ.x + 0.35 * vQ.y) + 0.4 * vQ.y + 0.18 * (sp - 0.5); d *= smoothstep(-0.06, 0.06, e - (clean * 1.25 - 0.13)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.27, 0.06), clamp(d, 0.0, 0.66)); }`); };
  const bowl = add(loft((v, a) => inner(v, a), 60, 128), inM); bowl.castShadow = bowl.receiveShadow = false; // без пятна солнца на дне — читалось как грязь
  const VS = 'varying vec2 vQ; varying vec3 vP; void main(){ vQ = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const flowM = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: `uniform float t, flow, mint; varying vec2 vQ; ${NOISE}
    void main(){ float an = vQ.x * 6.28318 + vQ.y * 1.6 - t * 1.2; vec2 c = vec2(cos(an), sin(an)); float s = fbm(c * 6.0 + vec2(0.0, vQ.y * 2.2 - t * 3.4)), f = fbm(c * 11.0 + vec2(3.0, vQ.y * 4.0 - t * 5.0));
      float front = smoothstep(0.0, 0.12, flow * 1.25 - vQ.y); float w = smoothstep(0.36, 0.62, s); vec3 col = mix(vec3(0.16, 0.62, 0.82), vec3(0.72, 0.97, 0.94), clamp(w * 0.8 + f * 0.45 * mint, 0.0, 1.0)); col = mix(col, pal(vQ.x + s * 0.8 + vQ.y * 0.5), 0.5 * mint); float foam = smoothstep(0.52, 0.66, f + 0.08 * mint); col = mix(col, vec3(0.93, 1.0, 0.98), foam);
      gl_FragColor = vec4(col, front * smoothstep(0.0, 0.25, flow) * (0.28 + 0.4 * w + 0.35 * foam)); }` });
  const flow = new THREE.Mesh(loft((v, a) => inner(v * 0.84, a, 0.022), 50, 128), flowM); flow.renderOrder = 3; g.add(flow);
  const kW = 1 - 0.72 * 0.8 * 0.8, poolG = new THREE.CircleGeometry(1, 96); poolG.rotateX(-Math.PI / 2); poolG.scale(0.95 * kW, 1, 1.2 * kW);
  const poolM = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: `uniform float t, flow, mint; varying vec3 vP; ${NOISE}
    void main(){ vec2 p = vP.xz / vec2(0.51, 0.65); float r = length(p), a = atan(p.y, p.x) + (1.0 - r) * 5.0 * flow + t * (0.25 + 5.0 * flow); vec2 q = vec2(cos(a), sin(a)) * r; float n = fbm(q * 3.2 + t * 0.15), k = pow(max(0.0, n * 1.7 - 0.45), 1.5);
      vec3 c = mix(vec3(0.10, 0.45, 0.62), vec3(0.30, 0.74, 0.84), n + 0.2 * r); c = mix(c, pal(n * 1.3 + r * 0.4), mint * 0.24); c = mix(c, vec3(0.92, 1.0, 0.98), clamp(k * (0.35 + 1.5 * flow), 0.0, 1.0)); c = mix(c, vec3(0.05, 0.25, 0.36), 0.75 * flow * smoothstep(0.28, 0.0, r)); gl_FragColor = vec4(c, 1.0); }` });
  const pool = new THREE.Mesh(poolG, poolM); pool.position.set(0, WY - 0.03, BZ - 0.12); g.add(pool);
  // сиденье
  const egg = (rx, rz) => { const s = []; for (let i = 0; i < 120; i++) { const a = i / 120 * Math.PI * 2; s.push(new THREE.Vector2(rx * Math.sin(a), -(rz * Math.cos(a)))); } return s; };
  { const s = new THREE.Shape(egg(1.16, 1.42)); s.holes.push(new THREE.Path(egg(0.88, 1.1))); const e = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 8, curveSegments: 1 }); e.rotateX(-Math.PI / 2); add(e, sm(0x3a9ad8, { roughness: 0.28 })).position.set(0, RIM + 0.06, BZ); for (const x of [-0.45, 0.45]) { const h = cyl(g, 0.07, 0.07, 0.3, mtl(0xd6dde6, 0.2), x, RIM + 0.1, -1.0, 32); h.rotation.z = Math.PI / 2; } }
  // ножка сзади и полка под бачком
  box(g, 1.3, 1.5, 1.75, cer, 0, 0.75, -1.68, 0.2); box(g, 2.0, 1.0, 1.7, cer, 0, 1.86, -1.77, 0.2); // не заходят внутрь чаши
  // бачок
  const H = CY1 - CY0, cy = (CY0 + CY1) / 2, w = 0.13, z0 = CZ - CD / 2, z1 = CZ + CD / 2; box(g, CW, w, CD, cer, 0, CY0 + w / 2, CZ, 0.06); box(g, CW, H, w, cer, 0, cy, z0 + w / 2, 0.06); for (const s of [-1, 1]) box(g, w, H, CD, cer, s * (CW / 2 - w / 2), cy, CZ, 0.06);
  { const s = roundRectShape(CW - 0.02, H, 0.12), h = roundRectShape(3.08, 2.12, 0.28); s.holes.push(new THREE.Path(h.getPoints(24).reverse())); const e = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 6, curveSegments: 20 }); add(e, cer).position.set(0, cy, z1 - 0.1);
    const pts = roundRectShape(3.02, 2.06, 0.26).getSpacedPoints(160).slice(0, -1).map((p) => V3(p.x, p.y, 0)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 320, 0.035, 14, true), blue).position.set(0, cy, z1 + 0.005);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.04, 2.08), new THREE.MeshStandardMaterial({ color: 0xe8f8ff, transparent: true, opacity: 0.07, roughness: 0.05, depthWrite: false })); gl.position.set(0, cy, z1 - 0.02); gl.renderOrder = 6; g.add(gl); }
  // механизм: клапан и поплавок
  const wh = sm(0xdfe8ee, { roughness: 0.4 }); cyl(g, 0.15, 0.2, 0.5, sm(0xe23b30, { roughness: 0.4 }), 0.55, CY0 + 0.38, CZ - 0.55); cyl(g, 0.12, 0.12, 2.0, wh, 0.55, CY0 + 1.2, CZ - 0.55); cyl(g, 0.045, 0.045, 2.2, wh, -1.35, CY0 + 1.2, CZ - 0.5, 24);
  const fl = new THREE.Group(); cyl(fl, 0.17, 0.17, 0.34, sm(0xf4b020, { roughness: 0.4 }), 0, 0, 0); fl.position.set(-1.35, 3, CZ - 0.5); g.add(fl);
  // вода бачка: задняя и передняя плоскости + поверхность; тюбик между ними
  const C = { t: U.t, lv: { value: LV_HI }, milk: { value: 0 }, amp: { value: 0.012 }, bk: { value: 0 }, tp: { value: V3(0, 3.1, 0) } };
  const FW = CW - 2 * w, by = CY0 + w, wall = (bk) => { const geo = new THREE.PlaneGeometry(FW, CY1 - by); geo.translate(0, (by + CY1) / 2, 0); const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...C, bk: { value: bk } }, transparent: true, depthWrite: false, vertexShader: VS, fragmentShader: `uniform float t, lv, milk, amp, bk; uniform vec3 tp; varying vec3 vP; ${NOISE}
    void main(){ vec2 p = vP.xy; float y = lv + amp * (sin(p.x * 5.0 + t * 6.0) + 0.6 * sin(p.x * 9.0 - t * 8.0)); if (p.y > y) discard; float d = (y - p.y);
      vec3 c = mix(vec3(0.34, 0.80, 0.90), vec3(0.06, 0.42, 0.66), clamp(d / 1.7, 0.0, 1.0)); float a = bk > 0.5 ? 0.88 : 0.2;
      vec2 q = p * vec2(1.5, 1.2) + bk * 7.0; vec2 wv = vec2(fbm(q + vec2(t * 0.22, 0.0)), fbm(q + vec2(4.0, -t * 0.28))); float n = fbm(q * 1.3 + wv * 2.4 + vec2(0.0, -t * 0.2));
      vec2 e = (p - tp.xy) / vec2(1.9, 1.25); float near = exp(-dot(e, e) * (2.6 - 1.9 * milk)); float m = clamp(smoothstep(0.34, 0.72, n) * near * milk * 1.7, 0.0, 1.0) + 0.22 * milk;
      vec3 tint = mix(pal(p.x * 0.42 + wv.x * 0.9 + 0.12 * t), vec3(1.0), 0.18); c = mix(c, pal(p.x * 0.3 + 0.35 * wv.y + 0.55), 0.3 * milk); c = mix(c, tint, clamp(m, 0.0, 0.62)); a = mix(a, bk > 0.5 ? 0.95 : 0.8, clamp(m * 0.8, 0.0, 1.0)); float s = smoothstep(0.045, 0.0, d); c = mix(c, vec3(0.86, 0.99, 1.0), s * 0.8); a = max(a, s * 0.7); gl_FragColor = vec4(c, a); }` })); m.renderOrder = bk ? 1 : 5; g.add(m); return m; };
  wall(1).position.z = z0 + w + 0.01; wall(0).position.z = z1 - w - 0.005;
  const sg = new THREE.PlaneGeometry(FW, CD - 2 * w, 1, 1); sg.rotateX(-Math.PI / 2); const surf = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: { ...C, rp: C.rp = { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: `uniform float t, milk, rp; varying vec3 vP; ${NOISE}
    void main(){ vec2 p = vP.xz; float n = fbm(p * 2.6 + vec2(t * 0.5, -t * 0.35)); float r = length(p * vec2(0.55, 1.0)); float w = sin(r * 22.0 - t * 16.0) * exp(-r * 1.6) * rp; vec3 c = mix(vec3(0.12, 0.55, 0.75), vec3(0.55, 0.92, 0.97), clamp(n * 1.1 + w * 0.5, 0.0, 1.0)); c = mix(c, pal(p.x * 0.3 + n), milk * 0.45); gl_FragColor = vec4(c, 0.62); }` })); surf.position.z = CZ; surf.renderOrder = 4; g.add(surf);
  // крышка с кнопкой
  const lid = new THREE.Group(); box(lid, CW + 0.18, 0.24, CD + 0.18, cer, 0, 0.12, 0, 0.1); cyl(lid, 0.42, 0.44, 0.06, mtl(0xc4ccd6, 0.22), 0, 0.26, 0, 72); const btn = cyl(lid, 0.34, 0.34, 0.1, mtl(0xe8eef4, 0.16), 0, 0.31, 0, 72); box(btn, 0.02, 0.012, 0.6, mtl(0x707a88), 0, 0.05, 0, 0.005); lid.position.set(0, CY1 + 0.01, CZ); g.add(lid);
  g.userData = { U, C, lid, btn, setLevel(lv) { C.lv.value = lv; surf.position.y = lv; fl.position.y = Math.min(lv, CY1 - 0.4); } }; g.userData.setLevel(LV_HI); return g; }

// брызги: капли по баллистике от точки
export function makeSplash(n = 80, seed = 5) { const r = rng(seed), m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: 0x9fe4f6, roughness: 0.06, transparent: true, opacity: 0.85 }), n); m.frustumCulled = false; m.castShadow = true;
  const P = Array.from({ length: n }, () => ({ x: (r() - 0.5) * 1.9, z: (r() - 0.5) * 0.5, vx: (r() - 0.5) * 1.5, vy: 2.6 + r() * 3.2, vz: (r() - 0.5) * 0.9, s: 0.018 + r() * 0.042 })), M4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  m.userData.set = (d, o) => { m.visible = d > 0 && d < 1.2; if (!m.visible) return; P.forEach((p, i) => { const y = p.vy * d - 6.5 * d * d, s = y < -0.02 ? 0 : p.s; M4.compose(V3(o.x + (p.x + p.vx * d) * 0.85, o.y + y, o.z + p.z + p.vz * d), q, V3(s, s, s)); m.setMatrixAt(i, M4); }); m.instanceMatrix.needsUpdate = true; }; return m; }
// листики мяты, кружащие над чашей
export function makeLeaves(n = 16) { const g = new THREE.Group(), r = rng(23), s = new THREE.Shape(); s.moveTo(0, -0.2); s.bezierCurveTo(0.17, -0.08, 0.13, 0.12, 0, 0.22); s.bezierCurveTo(-0.13, 0.12, -0.17, -0.08, 0, -0.2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 4, curveSegments: 20 }); const L = Array.from({ length: n }, (_, i) => { const o = new THREE.Group(), m = new THREE.Mesh(geo, sm([0x3fbf6a, 0x57d17c, 0x2fa858][i % 3], { roughness: 0.45 })); m.castShadow = true; o.add(m); box(o, 0.012, 0.34, 0.012, sm(0xc8f5cf), 0, 0, 0.022, 0.005); g.add(o); return { o, a: i / n * 6.28 + r(), h: r(), sp: 0.7 + r() * 0.5, R: 1.0 + r() * 0.55 }; });
  g.userData.set = (d) => { g.visible = d > 0; L.forEach((l) => { const k = clamp(d * 0.9 * l.sp - l.h * 0.5), e = 1 - Math.pow(1 - k, 2), a = l.a + d * 0.9 * l.sp; l.o.position.set(Math.cos(a) * l.R * (0.35 + 0.65 * e), 0.2 + e * (0.5 + l.h * 1.9) + 0.08 * Math.sin(d * 2 + l.a), Math.sin(a) * l.R * (0.35 + 0.65 * e)); l.o.rotation.set(d * 1.1 + l.a, d * 1.5 * l.sp, l.a * 3); l.o.scale.setScalar(Math.max(1e-4, smooth(k * 4)) * 0.95); }); }; return g; }

// ---------- доска: рисунок мелом «тюбик → бачок» ----------
export function drawBoard(tex, k, q, blank) { const c = tex.image, g = c.getContext('2d'), W = c.width, r = rng(5), H = c.height; g.globalAlpha = 1; g.setLineDash([]); g.fillStyle = '#235243'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { g.save(); g.translate(r() * W, r() * H); g.rotate(r() * 0.8 - 0.4); const l = g.createLinearGradient(0, -60, 0, 60); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,0.045)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(-280, -60, 560, 120); g.restore(); }
  if (!blank) { g.lineCap = g.lineJoin = 'round'; g.textAlign = 'center'; g.fillStyle = '#ffe27a'; g.font = '900 104px Mont'; g.fillText('Тема: УНИТАЗ', W / 2, 150);
    const st = (a, b, col, w, L, f) => { const u = clamp((k - a) / (b - a)); if (u <= 0) return; g.strokeStyle = col; g.lineWidth = w; g.setLineDash([L * u, L * 2]); g.beginPath(); f(); g.stroke(); g.setLineDash([]); };
    st(0, 0.35, '#eef6ee', 11, 1700, () => { g.roundRect(330, 500, 330, 230, 26); g.moveTo(310, 500); g.lineTo(680, 500); });
    st(0.2, 0.6, '#eef6ee', 11, 1900, () => { g.moveTo(400, 730); g.lineTo(860, 730); g.bezierCurveTo(860, 860, 760, 900, 700, 920); g.lineTo(720, 1020); g.lineTo(440, 1020); g.lineTo(450, 900); g.bezierCurveTo(400, 860, 400, 800, 400, 730); });
    st(0.4, 0.55, '#7fd8ff', 9, 420, () => { g.moveTo(345, 590); for (let i = 0; i <= 20; i++) g.lineTo(345 + i * 15, 590 + Math.sin(i * 1.3) * 9); });
    st(0.45, 0.75, '#ffb0a4', 11, 1100, () => { g.moveTo(690, 270); g.lineTo(960, 250); g.lineTo(960, 390); g.lineTo(690, 370); g.closePath(); g.roundRect(966, 285, 62, 70, 10); });
    if (k > 0.7) { g.fillStyle = '#ffb0a4'; for (let i = 0; i < 8; i++) if (k > 0.7 + i * 0.012) { g.beginPath(); g.arc(735 + (i % 4) * 56, 300 + (i >> 2) * 44, 9, 0, 7); g.fill(); } }
    st(0.78, 1, '#ffe27a', 13, 520, () => { g.moveTo(660, 310); g.bezierCurveTo(540, 300, 495, 340, 495, 460); g.moveTo(462, 425); g.lineTo(495, 465); g.lineTo(530, 425); });
    if (q > 0) { g.save(); g.translate(905, 610); g.scale(q, q); g.rotate(0.08); g.fillStyle = '#ffe27a'; g.font = '900 240px Mont'; g.fillText('?!', 0, 60); g.restore(); } }
  tex.needsUpdate = true; }
