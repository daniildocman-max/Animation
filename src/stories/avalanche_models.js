// Models for «Спасение от лавины»: mountain slope (height field), snowy peaks, pines, hillock with a rock,
// avalanche (rolling front of plasticine snow balls + powder cloud + flowing body), skis «ПОДПИШИСЬ», poles,
// goggles, beanie, backpack, phone, rescuer gear (shovel, helmet), plasticine look for the characters.
import * as THREE from 'three';
import { rng, hash, canvasTex, clamp, lerp, smooth, noise1 } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, makePine, makeSpade, snowMap, snowBump } from './snowman_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll, makePine, makeSpade, snowMap, snowBump };

// ---------- slope: y = gh(x, z); downhill is +z ----------
export const SLOPE = 0.32;
export function gh(x, z) {
  return -SLOPE * z + Math.sin(x * 0.09 + 1.3) * 1.2 + Math.sin(z * 0.07 + x * 0.03) * 0.9 + Math.max(0, Math.abs(x) - 30) * 0.35 + Math.sin(x * 0.31) * Math.sin(z * 0.23) * 0.25;
}
export function makeSlope(snowM) {
  const g = new THREE.PlaneGeometry(320, 340, 200, 210); g.rotateX(-Math.PI / 2); g.translate(0, 0, -60);
  const p = g.attributes.position, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, gh(x, z)); uv.setXY(i, x / 6, z / 6);
    const k = 0.93 + 0.07 * noise1(x * 0.11 + z * 0.05); cols.set([k * 0.97, k * 0.985, k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, snowM); m.receiveShadow = true; return m;
}
// snowy rocky peak
export function makePeak(r, h, seed) {
  const g = new THREE.ConeGeometry(r, h, 56, 22); g.translate(0, h / 2, 0); const p = g.attributes.position; const rr = rng(seed); const ph = rr() * 10; const cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x); const k = y / h;
    const n = 1 + 0.18 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 7 + ph * 2) + 0.06 * Math.sin(a * 13 + k * 9); const rad = Math.hypot(x, z) * n;
    p.setX(i, Math.cos(a) * rad); p.setZ(i, Math.sin(a) * rad); p.setY(i, y + Math.sin(a * 5 + ph) * h * 0.03 * (1 - k));
    const snowLine = 0.38 + 0.12 * Math.sin(a * 6 + ph) + 0.08 * Math.sin(a * 17); const rock = k < snowLine && Math.sin(a * 9 + k * 14 + ph) > -0.2;
    const c = rock ? new THREE.Color(0x6f7888).lerp(new THREE.Color(0x4a5262), hash(i) * 0.5) : new THREE.Color(0xf6f9ff).lerp(new THREE.Color(0xc8d8ef), clamp(1 - k) * 0.5);
    cols.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })); return m;
}
export function makeRange(seed = 3) {
  const G = new THREE.Group(); const r = rng(seed);
  const P = [[-140, -260, 150, 150], [-30, -300, 190, 190], [90, -270, 160, 165], [210, -240, 140, 130], [-240, -220, 130, 120], [30, -210, 95, 95], [-90, -200, 90, 85], [150, -190, 85, 80], [320, -200, 140, 120], [-330, -180, 140, 110]];
  P.forEach(([x, z, rr, h], i) => { const m = makePeak(rr, h, seed * 10 + i); m.position.set(x, -40 + r() * 10, z); m.rotation.y = r() * 6; G.add(m); });
  return G;
}
// hillock with a boulder (uphill side faces -z)
export function makeHillock(snowM) {
  const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), snowM); s.scale.set(3.2, 1.9, 2.6); s.position.y = -0.35; g.add(s);
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 1), sm(0x6a7080, { flatShading: true, roughness: 0.9 })); rock.position.set(-0.9, 1.1, -0.7); rock.scale.set(1.2, 0.8, 1); g.add(rock);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), snowM); cap.position.set(-0.9, 1.45, -0.7); cap.scale.set(1.15, 0.6, 0.95); g.add(cap);
  const st = sm(0x7a8090, { flatShading: true, roughness: 0.9 }); for (const [x, y, z, r] of [[1.4, 0.9, 0.9, 0.45], [0.4, 1.35, 0.6, 0.35], [-1.9, 0.5, 1.2, 0.5]]) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), st); m.position.set(x, y, z); m.rotation.set(x, y, z); g.add(m); }
  const pn = makePine(2.2, 77); pn.position.set(0.9, 1.15, -0.4); g.add(pn);
  return shadowAll(g);
}

// ---------- equipment ----------
const skiTex = () => canvasTex(1024, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#1d6fe0'); gr.addColorStop(1, '#2a9af0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffd21f'; g.fillRect(0, h * 0.12, w, h * 0.1); g.fillRect(0, h * 0.78, w, h * 0.1); g.fillStyle = '#ffffff'; g.font = '900 64px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПОДПИШИСЬ', w * 0.5, h * 0.52); });
// ski: binding at origin, tip toward +z
export function makeSki() {
  const g = new THREE.Group(); const L = 1.75, W = 0.11; const t = skiTex(); t.rotation = Math.PI / 2; t.center.set(0.5, 0.5);
  const top = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }); const base = sm(0x1a1a24, { roughness: 0.5 });
  const b = new THREE.Mesh(RB(W, 0.035, L - 0.2, 0.012), [base, base, top, base, base, base]); b.position.set(0, -0.02, 0.05); g.add(b);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, 0.035, 16, 1, false, 0, Math.PI), base); tip.rotation.set(0, Math.PI / 2, 0); tip.scale.set(1, 1, 1);
  const tipG = new THREE.Group(); tipG.position.set(0, -0.02, 0.05 + (L - 0.2) / 2); tipG.rotation.x = -0.45; const tb = new THREE.Mesh(RB(W, 0.035, 0.22, 0.012), top); tb.position.z = 0.1; tipG.add(tb); g.add(tipG);
  box(g, 0.13, 0.06, 0.32, metal(0x2a2a2a, 0.4), 0, 0.02, 0.0, 0.015); box(g, 0.1, 0.05, 0.06, sm(0xe8302a), 0, 0.06, -0.17, 0.01);
  return shadowAll(g);
}
// ski pole: grip at origin, shaft along -y
export function makePole() {
  const g = new THREE.Group(); cyl(g, 0.012, 0.012, 1.15, metal(0xc8ccd4, 0.3), 0, -0.55, 0, 8); cyl(g, 0.026, 0.022, 0.16, sm(0x1a1a1a), 0, -0.02, 0, 10);
  const bs = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 14), sm(0x1a1a1a)); bs.rotation.x = Math.PI / 2; bs.position.y = -1.0; g.add(bs);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 8), metal(0x333333)); tip.rotation.x = Math.PI; tip.position.y = -1.14; g.add(tip); return shadowAll(g);
}
// beanie + goggles (head-local)
export function dressSkier(hero) {
  const beanie = sm(0x2f6ad8); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.335, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), beanie); dome.scale.set(1.03, 0.95, 1.03); dome.position.y = 0.36; hero.head.add(dome);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.05, 10, 30), sm(0xffffff)); band.rotation.x = Math.PI / 2; band.position.y = 0.38; band.scale.set(1.03, 1.03, 1); hero.head.add(band);
  const pp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), sm(0xffd21f)); pp.position.y = 0.7; hero.head.add(pp); hero.hair.scale.set(0.9, 0.75, 0.92);
  // goggles pushed up on the beanie
  const gg = new THREE.Group(); const strap = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.024, 8, 32), sm(0x1a1a1a)); strap.rotation.x = Math.PI / 2; gg.add(strap);
  const fr = new THREE.Mesh(RB(0.36, 0.12, 0.06, 0.04), sm(0xffffff, { roughness: 0.4 })); fr.position.set(0, 0, 0.33); gg.add(fr);
  const lens = new THREE.Mesh(RB(0.32, 0.09, 0.03, 0.035), new THREE.MeshPhysicalMaterial({ color: 0xff8a1a, roughness: 0.1, metalness: 0.3, clearcoat: 1, emissive: 0x401000 })); lens.position.set(0, 0, 0.36); gg.add(lens);
  gg.position.y = 0.56; gg.rotation.x = -0.32; hero.head.add(gg);
  // jacket stripes
  for (let i = 0; i < 2; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.022, 8, 24), sm(0xffffff)); rg.rotation.x = Math.PI / 2; rg.scale.set(1, 0.74, 1); rg.position.y = 0.42 + i * 0.07; hero.spine.add(rg); }
  return { goggles: gg };
}
export function makeBackpack() {
  const g = new THREE.Group(); box(g, 0.36, 0.42, 0.18, sm(0xffb02a), 0, 0, 0, 0.06); box(g, 0.3, 0.16, 0.06, sm(0xe89a1a), 0, -0.08, 0.1, 0.03);
  for (const x of [-0.12, 0.12]) box(g, 0.04, 0.46, 0.03, sm(0x2a2a2a), x, 0.02, -0.1, 0.01); return shadowAll(g);
}
export function makePhone(scrTex) {
  const g = new THREE.Group(); box(g, 0.085, 0.16, 0.014, sm(0x1a1a22, { roughness: 0.3 }), 0, 0, 0, 0.012);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.142), new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false })); s.position.z = 0.0075; g.add(s); return g;
}
export function makeRescuerGear(ch) {
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.37, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), sm(0xe8302a, { roughness: 0.35 })); hm.position.y = 0.4; hm.scale.set(1, 0.9, 1.02); ch.head.add(hm);
  const cross = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.fill(); g.fillStyle = '#e8302a'; g.fillRect(w * 0.4, h * 0.18, w * 0.2, h * 0.64); g.fillRect(w * 0.18, h * 0.4, w * 0.64, h * 0.2); });
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshStandardMaterial({ map: cross, roughness: 0.6 })); badge.position.set(0, 0.42, 0.168); ch.spine.add(badge);
  for (let i = 0; i < 2; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.02, 8, 24), sm(0xd8ff3a, { emissive: 0x303800 })); rg.rotation.x = Math.PI / 2; rg.scale.set(1, 0.74, 1); rg.position.y = 0.2 + i * 0.08; ch.spine.add(rg); }
  hm.castShadow = true;
}

// ---------- avalanche: rolling front of puffy balls ----------
export function makeAvalanche(mat, N = 240) {
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const im = new THREE.InstancedMesh(geo, mat, N); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  const r = rng(77); const B = [];
  for (let i = 0; i < N; i++) { const u = r(); const d = Math.pow(r(), 0.8); B.push({ u, d, hy: r(), rad: 1.0 + r() * 2.2, ph: r() * 6.28, sp: 0.6 + r() * 1.2, ax: V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize() }); }
  im.userData.B = B; return im;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
// st: { zF, x0, x1, H, depth, t, hill: {x, z, r} | null, scale }
export function updateAvalanche(im, st) {
  const B = im.userData.B; let n = 0;
  for (const b of B) {
    const x = lerp(st.x0, st.x1, b.u); const edge = smooth(clamp(Math.min(x - st.x0, st.x1 - x) / 6)); const dd = b.d * st.depth;
    let z = st.zF - dd + Math.sin(st.t * b.sp * 2 + b.ph) * 0.6; const front = 1 - b.d;
    const Hh = st.H * edge * (0.35 + 0.65 * Math.pow(clamp(1 - Math.abs(b.d - 0.22) * 1.3), 0.7));
    let y = b.hy * Hh + b.rad * 0.4 + Math.sin(st.t * b.sp * 3 + b.ph * 2) * 0.35;
    if (b.d < 0.12) y *= 0.55; // leading lip curls low
    let xx = x;
    if (st.hill) { const h = st.hill; const dz = z - h.z; const dx = x - h.x; if (dz > -h.r && Math.abs(dx) < h.r + 1.5 && y < h.top) { const pushK = smooth(clamp((dz + h.r) / h.r)); const side = dx === 0 ? 1 : Math.sign(dx); xx = h.x + side * lerp(Math.abs(dx), h.r + 0.5 + b.rad * 0.35, pushK); } }
    const sc = b.rad * (1 + 0.12 * Math.sin(st.t * b.sp * 4 + b.ph)) * (st.scale ?? 1) * (0.55 + 0.45 * edge) * (0.8 + 0.3 * front);
    _p.set(xx, gh(xx, z) + y, z); _q.setFromAxisAngle(b.ax, st.t * b.sp * 2.5 + b.ph); _s.set(sc, sc * 0.92, sc);
    _m.compose(_p, _q, _s); im.setMatrixAt(n++, _m);
  }
  im.count = n; im.instanceMatrix.needsUpdate = true;
}
// flowing body: a sheet laid over the slope from zTop to the front
export function makeFlowBody(mat, nx = 60, nz = 90) {
  const g = new THREE.PlaneGeometry(1, 1, nx, nz); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false;
  m.userData.base = Float32Array.from(g.attributes.position.array); return m;
}
export function updateFlowBody(m, st) {
  const g = m.geometry, p = g.attributes.position, b = m.userData.base, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = b[i * 3] + 0.5, v = b[i * 3 + 2] + 0.5; // v: 0 = top, 1 = front
    const x = lerp(st.x0 - 2, st.x1 + 2, u); const z = lerp(st.zTop, st.zF - 2, v); const edge = smooth(clamp(Math.min(x - st.x0 + 2, st.x1 + 2 - x) / 5));
    let th = st.th * edge * (0.8 + 0.2 * Math.sin(x * 0.4 + z * 0.3 - st.t * 6)) * (0.5 + 0.5 * smooth(clamp(v * 4)));
    if (st.hill) { const h = st.hill; const dz = z - h.z, dx = Math.abs(x - h.x); if (dz > -1 && dx < h.r + 1 - dz * 0.12) th *= smooth(clamp((dx - (h.r - 0.6 - dz * 0.12)) / 1.6)); }
    p.setXYZ(i, x, gh(x, z) + th - (edge < 0.02 ? 0.3 : 0), z); uv.setXY(i, x / 6, z / 6 - st.t * st.flow); }
  p.needsUpdate = true; uv.needsUpdate = true; g.computeVertexNormals();
}

// ---------- plasticine look ----------
export function plasticine(people) {
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
  const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || Array.isArray(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.isMeshBasicMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
  for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { clayBump, clayTone };
}
