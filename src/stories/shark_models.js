// Models for «Акула во дворе»: bendable shark with a jaw, mangal + skewers, coral reef, wet (underwater) material patch,
// water surface / section curtain, concrete blocks, glass panels, steel ladder, glass bridge, hose, fishing rod, chef apron.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, hash, rng, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- layout ----------
// ground y = 0, section plane z = ZC; pool |x| < P, z in [ZB, ZC], bottom -D; island / dry room: outer |x| < OW, z > OB; inner |x| < IW, z > IB
export const L = { P: 4.8, ZB: -6.8, ZC: 1.4, D: 4.2, OW: 1.8, IW: 1.6, OB: -2.2, IB: -2.0, RF: -3.5, WL: -0.28, TOP: 0.45 };

// ---------- wet patch: everything below the water level inside the pool gets blue depth fog + caustics ----------
export const WET = { uLvl: { value: -99 }, uT: { value: 0 }, uDusk: { value: 0 } };
const CAUST = `float caust(vec2 uv, float t){ vec2 p = mod(uv*6.2831, 6.2831) - 250.0; vec2 i = p; float c = 1.0; for (int n = 0; n < 4; n++) { float tt = t * (1.0 - 3.5 / float(n + 1)); i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x)); c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / 0.005), p.y / (cos(i.y + tt) / 0.005))); } c /= 4.0; c = 1.17 - pow(c, 1.4); return pow(abs(c), 8.0); }`;
export function wetify(m, k0 = 0.05) {
  if (m.userData.wet) return m; m.userData.wet = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, WET);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPw;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vWPw = (modelMatrix * wq).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPw; uniform float uLvl, uT, uDusk; ${CAUST}`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if (vWPw.y < uLvl && abs(vWPw.x) < ${(L.P + 0.03).toFixed(2)} && vWPw.z > ${(L.ZB - 0.03).toFixed(2)} && vWPw.z < ${(L.ZC - 0.008).toFixed(3)} && !(abs(vWPw.x) < ${(L.OW - 0.02).toFixed(2)} && vWPw.z > ${(L.OB + 0.02).toFixed(2)})) {
        float dep = uLvl - vWPw.y; float ds = min(length(vWPw - cameraPosition), ${L.ZC.toFixed(1)} - vWPw.z + 1.2);
        float ca = min(caust(vWPw.xz * 0.22 + vWPw.y * 0.08, uT * 0.55 + 23.0), 1.6);
        vec3 wc = mix(vec3(0.03, 0.5, 0.76), vec3(0.01, 0.17, 0.44), clamp(dep / 4.6, 0.0, 1.0)); wc = mix(wc, wc * vec3(0.55, 0.85, 1.15), uDusk);
        gl_FragColor.rgb *= vec3(0.72, 0.98, 1.08) * (0.95 + ca * 0.55 * exp(-dep * 0.18));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, wc, 1.0 - exp(-(ds * 0.075 + ${k0.toFixed(3)}))); }`);
  };
  m.customProgramCacheKey = () => 'wet' + k0; m.needsUpdate = true; return m;
}
export const wetAll = (g) => { g.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.isMeshStandardMaterial) wetify(m); }); }); return g; };

// ---------- soil / concrete boxes with world UVs ----------
export function worldBox(x0, x1, y0, y1, z0, z1, scale = 2.6, shade = true) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, 1, Math.max(1, Math.round((y1 - y0) / 1.5)), 1); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
    const k = shade ? lerp(1.1, 0.5, clamp(-y / 13)) : 1; col.set([k, k * 0.98, k * 0.95], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

// ================= SHARK (faces +z, length ≈ 2.2, origin in the middle of the body) =================
const HZ = 0.46; // jaw hinge z
const PROF = [[-1.12, 0.035, 0.05, 0.02], [-0.92, 0.06, 0.075, 0.01], [-0.55, 0.15, 0.17, 0], [-0.1, 0.27, 0.285, 0], [0.3, 0.315, 0.32, 0], [0.6, 0.3, 0.285, 0.01], [0.82, 0.235, 0.2, 0.03], [0.98, 0.14, 0.115, 0.055], [1.07, 0.03, 0.03, 0.07]];
function prof(z) { let i = 0; while (i < PROF.length - 2 && PROF[i + 1][0] < z) i++; const a = PROF[i], b = PROF[i + 1]; const u = clamp((z - a[0]) / (b[0] - a[0])); const p0 = PROF[Math.max(0, i - 1)], p3 = PROF[Math.min(PROF.length - 1, i + 2)];
  return [1, 2, 3].map((k) => { const v = 0.5 * (2 * a[k] + (b[k] - p0[k]) * u + (2 * p0[k] - 5 * a[k] + 4 * b[k] - p3[k]) * u * u + (3 * a[k] - p0[k] - 3 * b[k] + p3[k]) * u * u * u); return k < 3 ? Math.max(0.012, v) : v; }); }
const GREY = new THREE.Color(0x5c7f9e), GREY2 = new THREE.Color(0x466a8a), BELLY = new THREE.Color(0xf2f6f6), RED = new THREE.Color(0xa82c34);
function tint(g, c) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const clean = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); return q; };
function loft(nz, na, fn) { const pos = [], uv = [], col = [], idx = []; for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) { const r = fn(i / nz, j / na); pos.push(r[0], r[1], r[2]); col.push(r[3].r, r[3].g, r[3].b); uv.push(j / na * 2, i / nz * 2); }
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function finGeo(pts, th = 0.03) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -th / 2); return g; }
const palateY = (z) => { const u = smooth(clamp((z - (HZ - 0.06)) / 0.1)); return lerp(-0.36, -0.075 + (z - HZ) * 0.05, u); };
let _teethU, _teethL;
function teeth(upper) { const list = []; const zs = []; for (let k = 0; k < 7; k++) zs.push(HZ + 0.1 + k * 0.055); const z1 = upper ? 0.9 : 0.83;
  const add = (x, y, z, h, a) => { const c = new THREE.ConeGeometry(0.024, h, 7); c.translate(0, h / 2, 0); if (upper) c.rotateX(Math.PI); c.translate(x, y, z); list.push(c); };
  for (const z of upper ? zs : zs.slice(0, 5)) for (const s of [-1, 1]) { /* the lower jaw is shorter: teeth 6-7 would hang in the air */ const w = prof(z)[0] * (upper ? 0.86 : 0.76); add(s * w, upper ? palateY(z) + 0.012 : -0.005, upper ? z : z - HZ, 0.085); }
  const w1 = prof(z1)[0] * (upper ? 0.8 : 0.72); for (let k = -2; k <= 2; k++) add(k / 2.6 * w1, upper ? palateY(z1) + 0.012 : -0.005, (upper ? z1 : z1 - HZ) + (1 - (k / 2.6) ** 2) * 0.03, 0.09);
  return mergeGeometries(list); }

let _bodyGeo; const bodyGeo = () => { if (_bodyGeo) return _bodyGeo; const parts = [];
  const c = new THREE.Color();
  parts.push(clean(loft(56, 36, (u, v) => { const z = lerp(-1.12, 1.07, u); const [rx, ry, yc] = prof(z); const a = -Math.PI / 2 + v * Math.PI * 2; let x = Math.cos(a) * rx, y = yc + Math.sin(a) * ry; const py = palateY(z); let red = false; if (y < py) { y = py; red = z > HZ - 0.03; }
    const line = -0.02 + 0.035 * Math.sin(z * 5) - clamp(-z - 0.2) * 0.02; const k = smooth(clamp((y - yc - line * 1) / 0.05 + 0.5)); c.copy(BELLY).lerp(GREY, k).lerp(GREY2, clamp((y - yc) / ry - 0.5) * 0.9); if (red) c.copy(RED); if (u >= 1 || u <= 0) { x = 0; y = yc; } /* closed ends: no hole in the nose */ return [x, y, z, c.clone()]; })));
  // dorsal
  { const g = finGeo([[-0.3, 0], [-0.1, 0.12, -0.12, 0.44], [0.02, 0.28, 0.3, 0]]); g.rotateY(-Math.PI / 2); g.translate(0, 0.27, 0.02); parts.push(clean(tint(g, GREY2))); }
  { const g = finGeo([[-0.09, 0], [-0.03, 0.04, -0.06, 0.12], [0.0, 0.08, 0.08, 0]], 0.015); g.rotateY(-Math.PI / 2); g.translate(0, 0.11, -0.66); parts.push(clean(tint(g, GREY2))); }
  // tail: vertical crescent
  { const g = finGeo([[0.14, 0.02], [-0.02, 0.12, -0.36, 0.5], [-0.2, 0.14, -0.13, 0.0], [-0.17, -0.12, -0.26, -0.3], [-0.02, -0.12, 0.14, -0.02]]); g.rotateY(-Math.PI / 2); g.translate(0, 0.02, -1.1); parts.push(clean(tint(g, GREY2))); }
  // pectorals
  for (const s of [-1, 1]) { const g = finGeo([[-0.16, 0], [-0.22, 0.2, -0.26, 0.42], [0.02, 0.3, 0.16, 0]], 0.02); g.rotateY(-Math.PI / 2); g.rotateZ(-s * 1.95); g.translate(s * 0.24, -0.12, 0.22); parts.push(clean(tint(g, GREY2))); }
  _bodyGeo = mergeGeometries(parts); return _bodyGeo; };

export function makeShark(o = {}) {
  const g = new THREE.Group(); const geo = bodyGeo().clone(); const base = geo.attributes.position.array.slice(), bn = geo.attributes.normal.array.slice();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }); const mesh = new THREE.Mesh(geo, skin); mesh.frustumCulled = false; g.add(mesh);
  // lower jaw
  const jaw = new THREE.Group(); jaw.position.set(0, -0.085, HZ); g.add(jaw);
  { const c = new THREE.Color(); const jg = loft(16, 28, (u, v) => { const z = lerp(-0.1, 0.44, Math.pow(u, 0.8)); const pr = prof(z + HZ); const w = pr[0] * 0.93 * (u >= 1 ? 0 : u > 0.97 ? 0.35 : u > 0.9 ? 0.75 : 1); const h = Math.max(0.03, (pr[1] - pr[2]) - 0.1) * (u > 0.97 ? 0.4 : 1); const a = v * Math.PI * 2; const x = Math.cos(a) * w; const sy = Math.sin(a); const y = sy < 0 ? sy * h : -sy * 0.03; c.copy(sy < 0 ? BELLY : RED); return [x, y, z, c.clone()]; }); // the winding is fixed by DoubleSide
    const m = new THREE.Mesh(jg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide })); jaw.add(m);
    const tg = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 12), sm(0xf07a80, { roughness: 0.35 })); tg.scale.set(0.95, 0.28, 1.6); tg.position.set(0, -0.012, 0.14); jaw.add(tg);
    const tm = sm(0xffffff, { roughness: 0.25 }); jaw.add(new THREE.Mesh(_teethL || (_teethL = teeth(false)), tm)); g.add(new THREE.Mesh(_teethU || (_teethU = teeth(true)), tm)); }
  // throat
  { const th = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), sm(0x4a0c12, { roughness: 0.8 })); th.scale.set(1.05, 0.62, 0.35); th.position.set(0, -0.13, HZ - 0.02); g.add(th); g.userData.throat = th; }
  // eyes + brows
  const brows = []; for (const s of [-1, 1]) { const e = new THREE.Group(); const w = new THREE.Mesh(new THREE.SphereGeometry(0.082, 20, 14), sm(0xffffff, { roughness: 0.2 })); e.add(w); const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), sm(0x0c0c10, { roughness: 0.15 })); p.position.set(s * 0.032, 0.004, 0.044); e.add(p); const hl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(s * 0.055, 0.032, 0.082); e.add(hl);
    e.position.set(s * 0.195, 0.115, 0.7); g.add(e); const b = new THREE.Mesh(RB(0.15, 0.036, 0.06, 0.015), sm(0x2e4a64)); b.position.set(s * 0.2, 0.21, 0.72); g.add(b); brows.push(b); }
  // gills, nostrils
  for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.12, 4, 8), sm(0x2e4a64)); const z = 0.36 - k * 0.055; m.position.set(s * (prof(z)[0] * 0.985), 0.02, z); m.rotation.x = -0.25; g.add(m); } const n = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), sm(0x1a2a3a)); n.position.set(s * 0.075, 0.105, 0.99); g.add(n); }
  // collar with a gold tag
  const collar = new THREE.Group(); { const t = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.03, 10, 40), sm(o.collar ?? 0xe8302a, { roughness: 0.5 })); t.position.z = 0.16; t.scale.set(0.99, 1.0, 1.3); collar.add(t); const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.6, roughness: 0.3, emissive: 0x4a3000, emissiveIntensity: 0.5 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + 0.4; const b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), gold); b.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.16); collar.add(b); }
    const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24), gold); tag.rotation.x = Math.PI / 2; tag.position.set(0, -0.43, 0.2); collar.add(tag); } collar.visible = !!o.collar; g.add(collar);
  shadowAll(g); wetAll(g);
  const P = geo.attributes.position, N = geo.attributes.normal;
  // t: time, o: { jaw 0..1, curv: signed 1/m, amp, sad }
  g.userData.anim = (t, { jaw: j = 0.12, curv = 0, amp = 1, freq = 1.5, sad = 0 } = {}) => {
    const w = t * freq * Math.PI * 2; for (let i = 0; i < P.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2]; const q = clamp((0.45 - z) / 1.6); const A = 0.2 * amp * q * q; const ph = w + z * 2.6; const zc = Math.min(0, z - 0.3) ; // the head stays rigid (jaw, eyes)
      const dx = A * Math.sin(ph) + curv * zc * zc * 0.5; const th = clamp(curv * zc + (A * 2.6 * Math.cos(ph) - 0.25 * amp * q * Math.sin(ph)), -1.2, 1.2); const c = Math.cos(th), s = Math.sin(th);
      P.array[i * 3] = dx + x * c; P.array[i * 3 + 1] = y; P.array[i * 3 + 2] = z - x * s * 0.9; const nx = bn[i * 3], nz = bn[i * 3 + 2]; N.array[i * 3] = nx * c + nz * s; N.array[i * 3 + 2] = nz * c - nx * s; N.array[i * 3 + 1] = bn[i * 3 + 1]; }
    P.needsUpdate = true; N.needsUpdate = true; jaw.rotation.x = 0.04 + j * 0.95; brows.forEach((b, k) => { const s = k ? 1 : -1; b.rotation.set(0.1, s * 0.25, s * lerp(0.42, -0.5, sad)); b.position.y = lerp(0.2, 0.225, sad); }); };
  g.userData.jaw = jaw; g.userData.collar = collar; g.userData.anim(0); return g;
}

// ================= MANGAL + SKEWERS =================
export function makeSkewer() { // along +z from the handle (origin) to the tip
  const g = new THREE.Group(); const st = metal(0xc8ccd0, 0.25); const rod = cyl(g, 0.011, 0.011, 0.82, st, 0, 0, 0.36, 8); rod.rotation.x = Math.PI / 2; const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 8, 18), st); ring.position.z = -0.08; ring.rotation.x = Math.PI / 2; g.add(ring);
  const meat = sm(0x9a4f26, { roughness: 0.4 }), meat2 = sm(0x7e3a1a, { roughness: 0.4 }), tom = sm(0xe8341f, { roughness: 0.3 }), pep = sm(0x5ab83a, { roughness: 0.35 }), on = sm(0xf6ead2, { roughness: 0.4 }); const bits = [];
  const seq = ['m', 'o', 'm', 't', 'm', 'p', 'm']; let z = 0.2; seq.forEach((k, i) => { let m; if (k === 'm') { m = new THREE.Mesh(RB(0.115, 0.105, 0.095, 0.03), i % 4 ? meat2 : meat); z += 0.048; } else if (k === 't') { m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), tom); z += 0.04; } else { m = new THREE.Mesh(RB(0.1, 0.1, 0.022, 0.01), k === 'o' ? on : pep); z += 0.016; } m.position.z = z; m.rotation.z = i * 0.6; z += k === 'm' ? 0.05 : k === 't' ? 0.042 : 0.016; g.add(m); bits.push(m); });
  shadowAll(g); g.userData.bits = bits; return g; }
export function makeMangal() { // top edge at y = 0.72, long side along x
  const g = new THREE.Group(); const b = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.5, metalness: 0.45 }), b2 = new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.6, metalness: 0.4 });
  for (const s of [-1, 1]) { box(g, 1.15, 0.2, 0.03, b, 0, 0.62, s * 0.2, 0.01); box(g, 0.03, 0.2, 0.4, b, s * 0.56, 0.62, 0, 0.01); const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.013, 8, 16, Math.PI), metal(0xc8ccd0)); h.rotation.set(0, Math.PI / 2, -s * Math.PI / 2); h.rotation.order = 'YXZ'; h.position.set(s * 0.575, 0.63, 0); g.add(h); }
  box(g, 1.12, 0.03, 0.4, b2, 0, 0.53, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = cyl(g, 0.018, 0.022, 0.56, b2, sx * 0.52, 0.27, sz * 0.17, 8); l.rotation.set(sz * -0.08, 0, sx * 0.08); }
  const coals = []; const r = rng(5); for (let i = 0; i < 46; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035 + r() * 0.02, 0), new THREE.MeshStandardMaterial({ color: 0x2a1a16, emissive: 0xff4a10, emissiveIntensity: 1, roughness: 1 })); m.position.set((r() - 0.5) * 1.02, 0.565 + r() * 0.03, (r() - 0.5) * 0.32); m.rotation.set(r() * 3, r() * 3, 0); g.add(m); coals.push(m); }
  const sk = []; for (let i = 0; i < 5; i++) { const s = makeSkewer(); s.position.set(-0.42 + i * 0.21, 0.745, -0.42); g.add(s); sk.push(s); }
  shadowAll(g); g.userData = { coals, sk, glow: (t) => coals.forEach((c, i) => (c.material.emissiveIntensity = 0.7 + 0.6 * Math.sin(t * 3 + i * 1.7) * Math.sin(t * 1.3 + i))) }; return g; }

// ================= CORAL REEF =================
export function makeCoral(kind, seed, s = 1) {
  const g = new THREE.Group(); const r = rng(seed * 77 + 5); const cols = [0xff5a8a, 0xff8a3a, 0xb06aff, 0xffd23a, 0x3ae0c0, 0xff4a4a, 0x6ad05a]; const m = sm(cols[seed % 7], { roughness: 0.55 });
  if (kind === 0) { const br = (p, dir, len, rad, d) => { const e = p.clone().addScaledVector(dir, len); const c = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 4, 9), m); c.position.copy(p).lerp(e, 0.5); c.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); g.add(c); if (d > 0) for (let k = 0; k < (d > 1 ? 3 : 2); k++) br(e, dir.clone().add(V3((r() - 0.5) * 1.5, 0.35, (r() - 0.5) * 1.5)).normalize(), len * 0.78, rad * 0.78, d - 1); }; for (let k = 0; k < 3; k++) br(V3((r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.1), V3((r() - 0.5) * 1.1, 1, (r() - 0.5) * 1.1).normalize(), 0.26, 0.052, 2); }
  else if (kind === 1) { const geo = new THREE.SphereGeometry(0.34, 40, 26, 0, 6.2832, 0, 1.75); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const q = 1 + 0.05 * Math.sin(v.x * 34 + Math.sin(v.y * 22 + v.z * 16) * 2.2) + 0.03 * Math.sin(v.z * 30); v.multiplyScalar(q); p.setXYZ(i, v.x, v.y * 0.85, v.z); } geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, m)); }
  else if (kind === 2) { for (let k = 0; k < 6; k++) { const h = 0.3 + r() * 0.5, a = k * 1.05, d = k ? 0.13 : 0; const t = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.055, 0], [0.075, h * 0.7], [0.1, h], [0.075, h + 0.012], [0.05, h - 0.03], [0.045, h * 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 16), m); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); t.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22); g.add(t); } }
  else if (kind === 3) { cyl(g, 0.05, 0.08, 0.3, m, 0, 0.15, 0, 10); for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42 - k * 0.09, 0.2 - k * 0.04, 0.07, 22), m); t.position.set((r() - 0.5) * 0.16, 0.3 + k * 0.14, (r() - 0.5) * 0.12); t.rotation.set((r() - 0.5) * 0.2, 0, (r() - 0.5) * 0.2); g.add(t); } }
  else { const ten = []; const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12), sm(0xffa0c0)); b.scale.y = 0.6; g.add(b); for (let k = 0; k < 26; k++) { const a = k * 2.4, d = Math.sqrt(k / 26) * 0.17; const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.2, 4, 8), m); c.geometry.translate(0, 0.12, 0); c.position.set(Math.cos(a) * d, 0.08, Math.sin(a) * d); c.rotation.set(Math.sin(a) * d * 4, 0, -Math.cos(a) * d * 4); g.add(c); ten.push([c, c.rotation.x, c.rotation.z]); } g.userData.sway = (t) => ten.forEach(([c, rx, rz], i) => c.rotation.set(rx + Math.sin(t * 2 + i) * 0.15, 0, rz + Math.cos(t * 1.7 + i) * 0.15)); }
  g.scale.setScalar(s); shadowAll(g); return wetAll(g);
}
export function makeReefRock(s, seed) { const geo = new THREE.IcosahedronGeometry(s, 3); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(1 + 0.13 * Math.sin(v.x * 5 / s * 0.6 + seed) * Math.sin(v.y * 4 / s * 0.6) + 0.07 * Math.sin(v.z * 9 / s * 0.6 + seed * 2)); p.setXYZ(i, v.x, v.y * 0.62, v.z); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, sm(0x8a7f86, { roughness: 0.9 })); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); return wetAll(g); }

// ================= CONSTRUCTION =================
// a wall slab made of blocks, so that it can fall apart; ax: 'x' (side wall at x0..x1) or 'z' (back wall)
export function makeBlockWall(x0, x1, y0, y1, z0, z1, ax, mat, na = 4, nb = 5) { const g = new THREE.Group(); const cells = []; const N = ax === 'x' ? [1, nb, na] : [na, nb, 1];
  for (let i = 0; i < N[0]; i++) for (let j = 0; j < N[1]; j++) for (let k = 0; k < N[2]; k++) { const a = [lerp(x0, x1, i / N[0]), lerp(y0, y1, j / N[1]), lerp(z0, z1, k / N[2])], b = [lerp(x0, x1, (i + 1) / N[0]), lerp(y0, y1, (j + 1) / N[1]), lerp(z0, z1, (k + 1) / N[2])]; const c = [0, 1, 2].map((q) => (a[q] + b[q]) / 2);
    const geo = worldBox(a[0], b[0], a[1], b[1], a[2], b[2], 2.2, false); geo.translate(-c[0], -c[1], -c[2]); const m = new THREE.Mesh(geo, mat); m.position.set(...c); m.castShadow = m.receiveShadow = true; m.userData = { c: V3(...c), h: hash(i * 3.3 + j * 7.7 + k * 5.1 + x0), row: j / N[1] }; g.add(m); cells.push(m); }
  g.userData.cells = cells; return g; }
export function glassMat(op = 0.05, col = 0xe4f6fa) { return new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }); } // matte highlight: no white sun spot on the pane
const gleamU = { uG: { value: -1 } }; export const GLEAM = gleamU;
const FRAME = new THREE.MeshStandardMaterial({ color: 0xc3ccd3, metalness: 0.4, roughness: 0.36 });
// clear pane in a slim brushed-steel frame. Wall: rails, corner posts and (back wall only) thin mullions, soft still reflections (a bright sweep only when GLEAM.uG passes 0..2).
// deck: true — a bridge segment: tinted slab on two steel beams with a cross-piece
export function makeGlass(w, h, d, { deck = false } = {}) { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat(deck ? 0.5 : 0.05, deck ? 0xa8e0ea : 0xe4f6fa)); m.renderOrder = 7; g.add(m);
  if (deck) { for (const s of [-1, 1]) box(g, w + 0.02, 0.035, 0.05, FRAME, 0, -h / 2 - 0.015, s * (d / 2 - 0.05)); box(g, 0.03, 0.03, d - 0.08, FRAME, w / 2, -h / 2 - 0.015, 0); shadowAll(g); m.castShadow = false; return g; }
  const ax = w < d ? 'x' : 'z', len = ax === 'x' ? d : w, th = (ax === 'x' ? w : d) + 0.03; const bar = (l, hh, u, y, t = th) => (ax === 'x' ? box(g, t, hh, l, FRAME, 0, y, u) : box(g, l, hh, t, FRAME, u, y, 0));
  bar(len, 0.065, 0, h / 2 - 0.0325, th + 0.03); bar(len, 0.1, 0, -h / 2 + 0.05, th + 0.03); for (const s of [-1, 1]) bar(0.065, h, s * (len / 2 - 0.0325), 0); const n = ax === 'x' ? 1 : 3; for (let i = 1; i < n; i++) bar(0.035, h - 0.1, (i / n - 0.5) * len, 0, th * 0.75);
  g.traverse((o) => { if (o.isMesh && o !== m) o.castShadow = true; });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...gleamU, uN: { value: n } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uG, uN; varying vec2 vU; float band(float q, float c, float w){ return smoothstep(w, w*0.6, abs(q-c)); } void main(){ float q = vU.x*0.7 + vU.y; float a = smoothstep(0.10,0.0,abs(q-uG))*0.4; float p = fract(vU.x*uN)*0.30 + vU.y; float st = (band(p,0.86,0.075) + band(p,1.0,0.022)*0.8) * 0.085 * smoothstep(0.55,0.8,vU.y); gl_FragColor = vec4(vec3(0.9,0.98,1.0)*(a+st), a+st); }' })); if (ax === 'x') pl.rotation.y = Math.PI / 2; pl.renderOrder = 8; g.add(pl);
  return g; }
export function makeSteelLadder(h) { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.55, roughness: 0.25 }); for (const s of [-1, 1]) cyl(g, 0.028, 0.028, h, m, 0, h / 2, s * 0.24, 12); for (let y = 0.22; y < h - 0.1; y += 0.28) { const r = cyl(g, 0.02, 0.02, 0.48, m, 0, y, 0, 10); r.rotation.x = Math.PI / 2; } shadowAll(g); return g; }
export function makeHoseTube(pts, r = 0.045, col = 0x2fae5a) { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 10), sm(col, { roughness: 0.45 })); m.castShadow = true; return m; }
export function makeSledge() { const g = new THREE.Group(); const h = cyl(g, 0.02, 0.024, 0.85, sm(0xa8703a), 0, 0, 0.34, 10); h.rotation.x = Math.PI / 2; box(g, 0.14, 0.3, 0.14, metal(0x5a626a, 0.4), 0, 0, 0.76, 0.02); shadowAll(g); return g; }
export function makeRod() { // handle at the origin, tip along +z; bendable
  const g = new THREE.Group(); const grip = cyl(g, 0.024, 0.028, 0.3, sm(0x2a2a2e), 0, 0, 0, 10); grip.rotation.x = Math.PI / 2; const reel = cyl(g, 0.05, 0.05, 0.05, metal(0xd8a03a), 0, -0.06, 0.12, 16); reel.rotation.z = Math.PI / 2; const N = 14, segs = []; const mat = sm(0xe8302a, { roughness: 0.3 }), mat2 = sm(0xf6f2ea);
  for (let i = 0; i < N; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * (1 - i / N * 0.75), 0.016 * (1 - (i - 1) / N * 0.75), 1, 8), i % 4 === 3 ? mat2 : mat); g.add(c); segs.push(c); }
  const up = V3(0, 1, 0); g.userData.bend = (dir, k) => { const at = (u) => V3(0, 0, 0.15 + u * 1.55).addScaledVector(dir, k * u * u); for (let i = 0; i < N; i++) { const a = at(i / N), b = at((i + 1) / N); const d = b.clone().sub(a); segs[i].position.copy(a).lerp(b, 0.5); segs[i].scale.y = d.length() * 1.04; segs[i].quaternion.setFromUnitVectors(up, d.normalize()); } g.userData.tip = at(1); }; g.userData.bend(V3(0, -1, 0), 0.1); shadowAll(g); return g; }
export function makeTable() { const g = new THREE.Group(); const w = sm(0xb8783c, { roughness: 0.7 }); box(g, 0.8, 0.05, 0.5, w, 0, 0.62, 0, 0.015); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.05, 0.6, 0.05, w, sx * 0.34, 0.3, sz * 0.19); 
  const pl = cyl(g, 0.16, 0.12, 0.025, sm(0xffffff, { roughness: 0.3 }), -0.18, 0.66, 0, 28); for (let k = 0; k < 6; k++) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), sm(k % 2 ? 0xe8341f : 0x5ab83a)); t.position.set(-0.18 + Math.cos(k) * 0.075, 0.7, Math.sin(k) * 0.075); g.add(t); } for (const [x, c] of [[0.12, 0xffa21f], [0.27, 0xe8302a]]) { cyl(g, 0.045, 0.045, 0.16, new THREE.MeshStandardMaterial({ color: c, roughness: 0.15 }), x, 0.73, 0.05, 18); const st = cyl(g, 0.006, 0.006, 0.14, sm(0xffffff), x + 0.02, 0.86, 0.05, 6); st.rotation.z = -0.2; } shadowAll(g); return g; }

// chef apron «ПОДПИШИСЬ» + chef hat for Char3D
export function dressChef(ch) { const t = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#fbf7ee'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8302a'; c.lineWidth = 26; c.strokeRect(30, 30, w - 60, h - 60); c.fillStyle = '#e8302a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 128px Mont, sans-serif'; c.fillText('ПОДПИШИСЬ', w / 2, h * 0.44, w * 0.82); c.font = '900 84px Mont, sans-serif'; c.fillText('ШЕФ', w / 2, h * 0.24);
    c.lineWidth = 20; c.lineCap = 'round'; c.beginPath(); c.moveTo(w * 0.22, h * 0.72); c.lineTo(w * 0.78, h * 0.72); c.stroke(); c.fillStyle = '#8a4422'; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(w * (0.3 + i * 0.1), h * 0.665, w * 0.075, h * 0.11, 20); c.fill(); } });
  const am = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, side: THREE.DoubleSide }); const ap = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.252, 0.56, 32, 1, true, -1.0, 2.0), am); ap.scale.z = 0.8; ap.position.y = 0.27; ch.spine.add(ap);
  const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.3, 0.34, 32, 1, true, -1.3, 2.6), sm(0xfbf7ee, { side: THREE.DoubleSide })); sk.scale.z = 0.82; sk.position.y = -0.13; ch.hips.add(sk); const belt = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.017, 8, 40), sm(0xe8302a)); belt.rotation.x = Math.PI / 2; belt.scale.set(1.0, 0.8, 1); belt.position.y = 0.035; ch.hips.add(belt);
  // flat straps: from the bib over the shoulders, crossed on the back, down to the belt with a bow
  const red = sm(0xe8302a, { side: THREE.DoubleSide }); const rad = (y) => lerp(0.235, 0.2, clamp((y - 0.02) / 0.62)); const back = (x, y, o = 0.008) => V3(x, y, -0.72 * Math.sqrt(Math.max(0, rad(y) ** 2 - x * x)) - o);
  for (const s of [-1, 1]) { const pts = [V3(s * 0.125, 0.52, 0.152), V3(s * 0.12, 0.6, 0.137), V3(s * 0.118, 0.645, 0.112), V3(s * 0.115, 0.655, 0.06), V3(s * 0.112, 0.655, -0.06), V3(s * 0.11, 0.645, -0.122)]; for (let k = 1; k <= 8; k++) { const u = k / 8; pts.push(back(s * lerp(0.108, -0.1, u), lerp(0.61, -0.03, u), s > 0 ? 0.009 : 0.014)); }
    const cv = new THREE.CatmullRomCurve3(pts), n = 60, W = 0.019, H = 0.005, pos = [], idx = []; for (let k = 0; k <= n; k++) { const p = cv.getPoint(k / n), tg = cv.getTangent(k / n); const out = V3(p.x * 0.5, Math.max(0, p.y - 0.62) * 8, p.z).normalize(); const sd = tg.clone().cross(out).normalize(), nr = sd.clone().cross(tg).normalize(); for (const [a, b] of [[-W, -H], [W, -H], [W, H], [-W, H]]) { const q = p.clone().addScaledVector(sd, a).addScaledVector(nr, b); pos.push(q.x, q.y, q.z); } }
    for (let k = 0; k < n; k++) for (let e = 0; e < 4; e++) { const a = k * 4 + e, b = k * 4 + (e + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); } let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); const st = new THREE.Mesh(g, red); st.castShadow = true; ch.spine.add(st);
    const lp = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.013, 8, 22), red); lp.scale.set(1.25, 0.75, 1); lp.position.set(s * 0.055, 0.045, -0.212); lp.rotation.z = s * 0.35; ch.hips.add(lp); const tl = new THREE.Mesh(RB(0.026, 0.13, 0.01, 0.004), red); tl.position.set(s * 0.03, -0.035, -0.212); tl.rotation.z = s * 0.3; ch.hips.add(tl); }
  const kn = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 10), red); kn.position.set(0, 0.035, -0.216); ch.hips.add(kn);
  shadowAll(ap); sk.castShadow = true; return { ap, sk }; }

// ================= WATER =================
export const waveY = (x, z, t) => 0.028 * Math.sin(1.9 * x + 0.8 * z - 2.1 * t) + 0.02 * Math.sin(2.7 * z - 1.3 * x - 1.7 * t + 1) + 0.012 * Math.sin(4.6 * x + 3.1 * z - 3.3 * t);
const WGL = 'float wv(vec2 q, float t){ return 0.028*sin(1.9*q.x+0.8*q.y-2.1*t)+0.02*sin(2.7*q.y-1.3*q.x-1.7*t+1.0)+0.012*sin(4.6*q.x+3.1*q.y-3.3*t); }';
export function makeWaterSurface(z0, z1) { // follows WET.uLvl; the island rectangle is cut out
  const g = new THREE.PlaneGeometry(L.P * 2, z1 - z0, 90, Math.round((z1 - z0) * 9)); g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.0, transparent: true, side: THREE.DoubleSide, depthWrite: false }); const U = { uOp: { value: 0.86 }, uFins: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) } }; m.userData.U = U;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, WET, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uLvl, uT; varying vec3 vWPw; ${WGL}`).replace('#include <beginnormal_vertex>', `vec3 objectNormal; { float e = 0.03; vec2 q = position.xz; float h0 = wv(q, uT); objectNormal = normalize(vec3(-(wv(q+vec2(e,0.),uT)-h0)/e*1.6, 1.0, -(wv(q+vec2(0.,e),uT)-h0)/e*1.6)); }`).replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, uLvl + wv(position.xz, uT), position.z); vWPw = transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPw; uniform float uT, uOp, uDusk; uniform vec4 uFins[6]; ${CAUST}`).replace('#include <color_fragment>', `#include <color_fragment>
      if (abs(vWPw.x) < ${L.OW.toFixed(2)} && vWPw.z > ${L.OB.toFixed(2)} && vWPw.z < ${L.ZC.toFixed(2)}) discard;
      float ca = min(caust(vWPw.xz * 0.2, uT * 0.6 + 23.0), 1.4); float ed = min(min(${L.P.toFixed(2)} - abs(vWPw.x), min(vWPw.z - ${L.ZB.toFixed(2)}, 4.2 - vWPw.z)), max(max(abs(vWPw.x) - ${L.OW.toFixed(2)}, ${L.OB.toFixed(2)} - vWPw.z), vWPw.z - ${L.ZC.toFixed(2)}));
      float foam = smoothstep(0.1, 0.02, ed + 0.03 * sin(vWPw.x * 9.0 + vWPw.z * 7.0 + uT * 2.0)); // edge foam
      for (int i = 0; i < 6; i++) { vec4 f = uFins[i]; if (f.w <= 0.0) continue; vec2 d = vWPw.xz - f.xy; vec2 dir = vec2(sin(f.z), cos(f.z)); float a = -dot(d, dir), b = abs(dot(d, vec2(dir.y, -dir.x))); // V-shaped wake behind the fin
        float w = smoothstep(0.07, 0.0, abs(b - 0.05 - a * 0.28)) * smoothstep(-0.12, 0.05, a) * smoothstep(1.5, 0.1, a); float r = length(d); foam = max(foam, f.w * (w * 0.85 + smoothstep(0.17, 0.05, r) * 0.5)); }
      vec3 wcol = mix(vec3(0.02, 0.34, 0.46), vec3(0.25, 0.85, 0.88), clamp(ca * 0.55, 0.0, 1.0)); wcol = mix(wcol, wcol * vec3(0.5, 0.75, 1.1), uDusk); diffuseColor.rgb = mix(wcol, vec3(0.93, 1.0, 1.0), foam); diffuseColor.a = mix(uOp, 0.96, foam);`); };
  const w = new THREE.Mesh(g, m); w.renderOrder = 4; w.frustumCulled = false; w.receiveShadow = true; return w; }
export function makeCurtain() { // the cut face of the water at z = ZC
  const g = new THREE.Group(); const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uLvl: WET.uLvl, uT: WET.uT, uDusk: WET.uDusk }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform float uLvl, uT, uDusk; ${WGL} void main(){ float top = uLvl + wv(vP.xy * vec2(1.0,0.0) + vec2(0.0, ${L.ZC.toFixed(1)}), uT); if (vP.y > top || uLvl < ${(-L.D + 0.05).toFixed(2)}) discard; float d = top - vP.y; vec3 c = mix(vec3(0.16,0.72,0.86), vec3(0.01,0.16,0.42), clamp(d/4.4,0.0,1.0)); c *= mix(vec3(1.0), vec3(0.6,0.85,1.1), uDusk); float a = mix(0.2, 0.3, clamp(d/4.0,0.0,1.0)); float ln = smoothstep(0.055, 0.035, d); gl_FragColor = vec4(mix(c, vec3(0.85,1.0,1.0), ln), max(a, ln*0.9)); }` });
  for (const s of [-1, 1]) { const p = new THREE.PlaneGeometry(L.P - L.OW, L.D + 0.2, 1, 1); p.translate(s * (L.P + L.OW) / 2, -L.D / 2 + 0.1, L.ZC); const m = new THREE.Mesh(p, mat); m.renderOrder = 6; g.add(m); } return g; }
