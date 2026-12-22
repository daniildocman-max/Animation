// Модели ролика «Гора» (стиль 4): гора-воксели в разрезе (задняя и передняя половины), «мировая» фактура скалы (заглушки
// копания сливаются с породой без швов), заснеженные блочные ели, еловые ветки под снегом, кирка, алебарда, палатка, знамя.
import * as THREE from 'three';
import { rng, hash, lerp, clamp, canvasTex } from '../lib.js';
import { block } from '../blocky.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, box, cyl, shadowAll };

// ---------- раскладка (плоскость разреза z = 0, земля y = 0, шаг сетки 0.3) ----------
export const HOLES = {
  IN: { x: [-4.8, -1.8], y: [0, 1.5], zd: 1.2 },      // старый лаз (слева, к лагерю)
  CAVE: { x: [-1.8, 1.8], y: [0, 2.4], zd: 2.4 },     // пещера
  CH: { x: [0.9, 1.2], y: [2.4, 5.1], zd: 0.6 },      // дымоход вверх
  CREV: { x: [1.2, 3.6], y: [4.8, 5.1], zd: 0.6 },    // расщелина на другую сторону
  OUT: { x: [1.8, 5.4], y: [0, 1.5], zd: 1.2 },       // новый выход (справа, к лесу)
};
const PROF = [[-4.8, 2.4], [-4.2, 2.7], [-3.0, 4.5], [-1.8, 6.3], [-0.6, 8.7], [0.3, 9.6], [1.2, 8.4], [2.4, 6.9], [3.59, 6.0], [3.61, 4.5], [4.2, 4.2], [4.8, 2.7], [5.4, 2.4]];
export function heightAt(cx, cz) { // высота столбика горы, центр ячейки 0.6 × 0.6
  if (cx < -4.8 || cx > 5.4) return 0;
  let h = 0; for (let i = 0; i < PROF.length - 1; i++) if (cx >= PROF[i][0] && cx <= PROF[i + 1][0]) h = lerp(PROF[i][1], PROF[i + 1][1], (cx - PROF[i][0]) / (PROF[i + 1][0] - PROF[i][0]));
  const az = Math.abs(cz); h -= Math.max(0, az - 1.2) * (cz > 0 ? 1.55 : 1.0);
  if (az > 1.2 || (cx > -3.6 && cx < 2.4)) h += (hash(cx * 3.1 + cz * 7.7) - 0.5) * 0.9;
  return Math.max(0, Math.round(h / 0.3) * 0.3);
}

// ---------- скала: фактура по мировым координатам ----------
const rockTex = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#a7a3a6'; g.fillRect(0, 0, w, h); const r = rng(77);
  const wrap = (x, y, bw, bh, f) => { for (const dx of [0, -w]) for (const dy of [0, -h]) f(x + dx, y + dy, bw, bh); };
  for (let i = 0; i < 150; i++) { const bw = 70 + r() * 170, bh = 40 + r() * 100; g.fillStyle = ['#b4b0b2', '#9a969c', '#aeaab0', '#a09a9c', '#bab4b2'][i % 5]; g.globalAlpha = 0.6; wrap(r() * w, r() * h, bw, bh, (x, y, a, b) => { g.beginPath(); g.roundRect(x, y, a, b, 16); g.fill(); }); }
  g.globalAlpha = 1; for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(50,45,60,0.16)'; g.fillRect(r() * w, r() * h, 3 + r() * 6, 3 + r() * 4); }
  g.lineCap = 'round'; for (let i = 0; i < 26; i++) { let x = r() * w, y = r() * h; g.strokeStyle = 'rgba(62,56,70,0.6)'; g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 80; y += 16 + r() * 34; g.lineTo(x, y); } g.stroke(); }
});
let _rock; export function rockMat() { if (_rock) return _rock; const T = rockTex(); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.anisotropy = 8;
  const m = _rock = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  m.onBeforeCompile = (s) => { s.uniforms.rockT = { value: T };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockT; varying vec3 vWP; varying vec3 vWN;').replace('#include <map_fragment>', `
      vec3 wn = abs(normalize(vWN)); vec2 rq = wn.y > 0.6 ? vWP.xz : (wn.x > 0.6 ? vWP.zy : vWP.xy);
      vec3 rc = texture2D(rockT, rq / 3.0).rgb; float ly = vWP.y + 0.18 * sin(vWP.x * 1.3) + 0.1 * sin(vWP.x * 3.1 + 1.0);
      float band = smoothstep(0.42, 0.5, abs(fract(ly / 1.7) - 0.5)); vec3 tintA = mix(vec3(1.12, 0.98, 0.92), vec3(0.92, 1.0, 1.2), clamp(ly / 8.0, 0.0, 1.0));
      diffuseColor.rgb *= rc * tintA * mix(1.0, 0.8, band);`); };
  return m; }

// воксельная гора: back (z < 0, с полостями) и front (z > 0, сплошная, сжимается по z — «крышка» разреза)
export function makeMountain(snowM) {
  const S = 0.3, nx = 34, ny = 36, X0 = -4.8; const inHole = (x, y, z) => { if (z > 0) return false; for (const k in HOLES) { const h = HOLES[k]; if (x > h.x[0] && x < h.x[1] && y > h.y[0] && y < h.y[1] && -z < h.zd) return true; } return false; };
  const cell = (v) => (Math.floor(v / 0.6 + 1e-6) + 0.5) * 0.6; const solid = (x, y, z) => y > 0 && y < heightAt(cell(x), cell(z)) - 0.01 && !inHole(x, y, z);
  const build = (z0, nz, cutFace) => { const pos = [], nor = [], idx = [];
    const quad = (c, n, u, v) => { const b = pos.length / 3; for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(c[0] + (u[0] * a + v[0] * d) * S / 2, c[1] + (u[1] * a + v[1] * d) * S / 2, c[2] + (u[2] * a + v[2] * d) * S / 2); nor.push(...n); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const D = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const x = X0 + (i + 0.5) * S, y = (j + 0.5) * S, z = z0 + (k + 0.5) * S; if (!solid(x, y, z)) continue;
      for (const [n, u, v] of D) { const zz = z + n[2] * S; const cut = (z < 0) !== (zz < 0); if (!cut && solid(x + n[0] * S, y + n[1] * S, zz)) continue; quad([x + n[0] * S / 2, y + n[1] * S / 2, z + n[2] * S / 2], n, u, v); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, rockMat()); m.castShadow = m.receiveShadow = true; const G = new THREE.Group(); G.add(m);
    // снежные шапки на всех ступенях + валуны на стенках
    const caps = [], rocks = []; const r = rng(z0 < 0 ? 5 : 9);
    for (let cx = -4.5; cx < 5.4; cx += 0.6) for (let cz = z0 + 0.3; cz < z0 + nz * S; cz += 0.6) { const h = heightAt(cx, cz); if (h < 0.2) continue; caps.push([cx, h + 0.05, cz, 0.85 + r() * 0.5]);
      for (const [dx, dz] of [[-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.6]]) { const h2 = heightAt(cx + dx, cz + dz); if (h - h2 < 0.5 || r() > 0.62) continue; const y = h2 + r() * (h - h2 - 0.3) + 0.12; const zc = cz + dz * 0.5;
        if (Math.abs(zc) < 0.4 || (Math.abs(zc) < 1.8 && (cx + dx < -4.7 || cx + dx > 5.3)) || (Math.abs(zc) < 1.4 && cx > 3 && y > 4.2 && y < 5.6)) continue; rocks.push([cx + dx * 0.46, y, zc, 0.26 + r() * 0.26, r()]); } }
    const ci = new THREE.InstancedMesh(block(0.66, 0.2, 0.66, 0.075), snowM, caps.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); caps.forEach((c, i) => ci.setMatrixAt(i, m4.compose(V3(c[0], c[1], c[2]), q, V3(1, c[3], Math.abs(c[2]) < 0.31 ? 0.91 : 1)))); ci.castShadow = ci.receiveShadow = true; G.add(ci);
    const ri = new THREE.InstancedMesh(block(1, 1, 1, 0.2), sm(0xffffff, { roughness: 0.95 }), rocks.length), rs = new THREE.InstancedMesh(block(1, 0.3, 1, 0.12), snowM, rocks.length); const col = new THREE.Color();
    rocks.forEach((c, i) => { q.setFromEuler(new THREE.Euler(0, (c[4] - 0.5) * 0.7, 0)); ri.setMatrixAt(i, m4.compose(V3(c[0], c[1], c[2]), q, V3(c[3], c[3], c[3]))); ri.setColorAt(i, col.setHSL(0.66, 0.06, 0.42 + c[4] * 0.14)); rs.setMatrixAt(i, m4.compose(V3(c[0], c[1] + c[3] * 0.52, c[2]), q, V3(c[3] * 1.02, c[3] * 0.8, c[3] * 1.02))); });
    for (const o of [ri, rs]) { o.castShadow = o.receiveShadow = true; G.add(o); } return G; };
  return { back: build(-7.2, 24), front: build(0, 14) };
}

// заснеженная блочная ель
export function makeFir(h, seed, snowM) {
  const g = new THREE.Group(); const r = rng(seed * 17 + 3); const tw = h * 0.06; const tr = new THREE.Mesh(block(tw, h * 0.3, tw, tw * 0.2), sm(0x6a4426, { roughness: 0.9 })); tr.position.y = h * 0.15; g.add(tr);
  const n = 5; for (let i = 0; i < n; i++) { const u = i / (n - 1), w = h * lerp(0.42, 0.1, u), hh = h * 0.16, y = h * (0.2 + i * 0.155); const c = new THREE.Mesh(block(w, hh, w, Math.min(w, hh) * 0.22), sm(new THREE.Color(0x2f7a45).offsetHSL(0, 0, (r() - 0.5) * 0.05).getHex(), { roughness: 0.85 })); c.position.y = y + hh / 2; c.rotation.y = (r() - 0.5) * 0.6; g.add(c);
    const s = new THREE.Mesh(block(w * 0.88, hh * 0.36, w * 0.88, hh * 0.15), snowM); s.position.y = y + hh * 1.02; s.rotation.y = c.rotation.y; g.add(s); }
  shadowAll(g); return g;
}
// еловая ветка: растёт вдоль +y, длина L
export function makeBranch(L, seed) {
  const g = new THREE.Group(); const r = rng(seed * 31 + 1); box(g, 0.035, L, 0.035, sm(0x6a4020), 0, L / 2, 0);
  for (let i = 0; i < 8; i++) { const u = i / 7, y = L * (0.12 + u * 0.8), w = lerp(0.34, 0.12, u); const m = sm(new THREE.Color(0x2c8a48).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.09).getHex(), { roughness: 0.8 });
    for (const s of [-1, 1]) { const b = box(g, 0.05, w, 0.07, m, 0, y + w * 0.32, s * w * 0.36); b.rotation.x = s * 0.85; } }
  box(g, 0.055, 0.2, 0.08, sm(0x3aa058), 0, L, 0); shadowAll(g); return g;
}
export function makePickaxe() { // рукоять вдоль +y, зубья вдоль z (плоскость удара)
  const g = new THREE.Group(); box(g, 0.045, 0.8, 0.045, sm(0x9a6a3a), 0, 0.26, 0); const M = metal(0x9aa4b2, 0.35);
  box(g, 0.08, 0.09, 0.16, M, 0, 0.62, 0); for (const s of [-1, 1]) { const b = box(g, 0.055, 0.065, 0.24, M, 0, 0.6, s * 0.18); b.rotation.x = s * 0.25; } shadowAll(g); return g; }
export function makeHalberd() { // древко вдоль +y, хват у 0
  const g = new THREE.Group(); box(g, 0.045, 1.9, 0.045, sm(0x7a4a28), 0, 0.25, 0); const M = metal(0xd2dae6, 0.3, { metalness: 0.45 });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 4), M); tip.position.y = 1.35; g.add(tip); box(g, 0.03, 0.2, 0.22, M, 0, 1.06, 0.12); box(g, 0.03, 0.09, 0.14, M, 0, 1.08, -0.09); box(g, 0.07, 0.07, 0.07, sm(0xe8b830), 0, 0.92, 0); shadowAll(g); return g; }
export function makeSword() { const g = new THREE.Group(); box(g, 0.06, 0.66, 0.025, sm(0x6a3a22), 0, -0.38, 0); box(g, 0.065, 0.06, 0.03, sm(0xe8b830), 0, -0.7, 0); box(g, 0.22, 0.045, 0.05, sm(0xe8b830), 0, -0.02, 0); box(g, 0.04, 0.16, 0.04, sm(0x3a2416), 0, 0.08, 0); box(g, 0.07, 0.06, 0.06, sm(0xe8b830), 0, 0.18, 0); shadowAll(g); return g; }
export const crown = (g, S, x, y, col = '#ffd21f') => { g.save(); g.translate(x, y); g.fillStyle = col; g.beginPath(); g.moveTo(-S, S * 0.6); g.lineTo(-S, -S * 0.5); g.lineTo(-S * 0.5, 0); g.lineTo(0, -S * 0.8); g.lineTo(S * 0.5, 0); g.lineTo(S, -S * 0.5); g.lineTo(S, S * 0.6); g.closePath(); g.fill(); g.restore(); };
export function makeBanner() { const g = new THREE.Group(); box(g, 0.06, 2.9, 0.06, sm(0x7a4a28), 0, 1.45, 0); box(g, 0.9, 0.05, 0.05, sm(0x7a4a28), 0.35, 2.75, 0);
  const T = canvasTex(256, 384, (c, w, h) => { c.fillStyle = '#c8202a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2b81f'; c.fillRect(0, 0, w, 16); c.fillRect(0, h - 26, w, 26); crown(c, 74, w / 2, h * 0.45); });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.15, 8, 10), new THREE.MeshStandardMaterial({ map: T, side: THREE.DoubleSide, roughness: 0.8 })); f.position.set(0.4, 2.15, 0.02); g.add(f); box(g, 0.12, 0.12, 0.12, sm(0xf2b81f), 0, 2.95, 0); shadowAll(g);
  const p0 = f.geometry.attributes.position.array.slice(); g.userData.wave = (t) => { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p0[i * 3 + 1]; p.setZ(i, Math.sin(t * 5 + y * 4 + p0[i * 3] * 3) * 0.06 * (0.6 - y)); } p.needsUpdate = true; }; return g; }
export function makeTent() { const g = new THREE.Group(); const M = [sm(0xd83a34, { side: THREE.DoubleSide }), sm(0xf4ead2, { side: THREE.DoubleSide })];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const b = box(g, 0.44, 2.05, 0.06, M[i % 2], -0.88 + i * 0.44, 0.83, s * 0.62); b.rotation.x = -s * 0.63; }
  box(g, 2.4, 0.08, 0.08, sm(0x7a4a28), 0, 1.68, 0); const e = new THREE.Shape(); e.moveTo(-1.15, 0); e.lineTo(1.15, 0); e.lineTo(0, 1.6); e.closePath(); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(e), sm(0x5a2420, { side: THREE.DoubleSide })); m.rotation.y = Math.PI / 2; m.position.x = s * 0.98; g.add(m); } shadowAll(g); return g; }
export function makeLog(L = 0.9) { const g = new THREE.Group(); box(g, L, 0.3, 0.3, sm(0x7a4e2c, { roughness: 0.9 }), 0, 0.15, 0); for (const s of [-1, 1]) box(g, 0.02, 0.22, 0.22, sm(0xdab078), s * L / 2, 0.15, 0); shadowAll(g); return g; }
export function makeSign() { const g = new THREE.Group(); for (const s of [-1, 1]) box(g, 0.09, 1.5, 0.09, sm(0x7a4a28), s * 0.55, 0.75, -0.06);
  const T = canvasTex(1024, 400, (c, w, h) => { c.fillStyle = '#e8b872'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#e0ac64' : '#f0c684'; c.fillRect(0, i * h / 4, w, h / 4 - 5); } c.fillStyle = '#4a2a12'; c.font = '800 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 8, w * 0.92); });
  box(g, 1.5, 0.6, 0.08, sm(0x9a6a38), 0, 1.3, 0); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.53), new THREE.MeshStandardMaterial({ map: T, roughness: 0.8 })); p.position.set(0, 1.3, 0.047); g.add(p); shadowAll(g); return g; }
export function makeMug() { const g = new THREE.Group(); box(g, 0.13, 0.15, 0.13, sm(0xc88a4a), 0, 0, 0); box(g, 0.1, 0.02, 0.1, sm(0x5a2a12), 0, 0.075, 0); box(g, 0.03, 0.09, 0.04, sm(0xc88a4a), 0.08, 0, 0); shadowAll(g); return g; }
