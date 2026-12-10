// Models for «Убежище в тыкве»: giant pumpkin with cut-away (clip plane z = 0 in pumpkin space, flesh-coloured back faces,
// wall-thickness ribbon), lid with stem, wooden staves / iron plates lining (shell patches), mud shader, field pumpkins,
// crow, scarecrow, campfire + cauldron, tent, rifle, hammer, auger, ladle, autumn trees, fence, haystack, barn.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };
export { makeKnife, makePail, makeCrate } from './snowman_models.js';

// ---------- pumpkin surface ----------
// phi: 0 (top) .. PI (bottom), theta around y. Lobe peaks at theta = 0 and PI (the cut plane z = 0 goes through lobes).
export function pumpkinShape(R = 1, HY = 0.75, lobes = 10, groove = 0.085) {
  const raw = (ph, th) => { const L = 1 - groove * (1 - Math.pow(Math.abs(Math.cos(lobes / 2 * th)), 0.55));
    const s = Math.sin(ph), c = Math.cos(ph); const r = R * L * s * (1 + 0.05 * c);
    const y = HY * c - 0.2 * HY * Math.exp(-((ph / 0.36) ** 2)) + 0.13 * HY * Math.exp(-(((Math.PI - ph) / 0.4) ** 2));
    return [r * Math.cos(th), y, -r * Math.sin(th)]; };
  let ymin = 1e9; for (let i = 0; i <= 200; i++) ymin = Math.min(ymin, raw(Math.PI * i / 200, 0)[1]);
  const f = (ph, th) => { const p = raw(ph, th); return V3(p[0], p[1] - ymin, p[2]); };
  f.yc = HY - ymin * 0 - (HY + ymin) / 2 + 0; f.ymid = (raw(0.0001, 0)[1] - ymin) / 2; f.top = raw(0, 0)[1] - ymin; f.R = R; f.HY = HY; f.lobes = lobes;
  f.groove = (th) => 1 - Math.pow(Math.abs(Math.cos(lobes / 2 * th)), 0.55);
  // horizontal radius of the outer wall at height y along direction theta
  f.rAt = (y, th = 0) => { let best = 0; for (let i = 1; i < 400; i++) { const p = f(Math.PI * i / 400, th); if (Math.abs(p.y - y) < 0.02) best = Math.max(best, Math.hypot(p.x, p.z)); } return best; };
  return f;
}
const skinBump = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(3);
  for (let i = 0; i < 260; i++) { const x = r() * w; g.strokeStyle = `rgba(${r() > 0.5 ? 200 : 60},${r() > 0.5 ? 200 : 60},${r() > 0.5 ? 200 : 60},0.18)`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 30, h * 0.3, x + (r() - 0.5) * 30, h * 0.7, x + (r() - 0.5) * 20, h); g.stroke(); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'; g.fillRect(r() * w, r() * h, 2, 2); } }, [4, 1], false);
const skinMap = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let i = 0; i < 160; i++) { const x = r() * w; g.strokeStyle = `rgba(${r() > 0.5 ? '255,230,160' : '200,120,40'},0.22)`; g.lineWidth = 2 + r() * 6; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 40, h * 0.3, x + (r() - 0.5) * 40, h * 0.7, x, h); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,240,200,0.25)'; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 6, 2 + r() * 3, r() * 3, 0, 7); g.fill(); } }, [4, 1]);
let SKIN = null; const skinTex = () => SKIN || (SKIN = { map: skinMap(), bump: skinBump() });

// skin material: vertex-coloured orange outside, flesh inside (back faces), optional mud / rot and clipping
export function pumpkinMat(U = null, clip = null) {
  const T = skinTex();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: T.map, bumpMap: T.bump, bumpScale: 1.4, roughness: 0.42, side: U ? THREE.DoubleSide : THREE.FrontSide });
  if (clip) { m.clippingPlanes = clip; m.clipShadows = true; }
  if (U) { m.onBeforeCompile = (sh) => { sh.uniforms.mud = U.mud; sh.uniforms.ph = U.ph;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLP; uniform float mud, ph;
      float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fb(vec3 p){ return vn(p)*0.55 + vn(p*2.1)*0.28 + vn(p*4.3)*0.17; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float MK = 0.0;
      if (!gl_FrontFacing) { float fib = fb(vLP*vec3(9.0,2.5,9.0)); diffuseColor.rgb = mix(vec3(1.0,0.62,0.16), vec3(1.0,0.78,0.35), fib) * 0.95; }
      else if (mud > 0.001) { float n = fb(vLP*2.6); float topk = clamp((vLP.y - ph*0.15)/ph, 0.0, 1.0); MK = smoothstep(0.0, 0.08, mud*1.75 - (1.0-topk)*0.9 - n*0.55);
        float n2 = fb(vLP*7.0); vec3 mc = mix(vec3(0.24,0.16,0.08), vec3(0.36,0.25,0.12), n2); mc = mix(mc, vec3(0.22,0.2,0.07), smoothstep(0.62,0.8,n)*0.4); diffuseColor.rgb = mix(diffuseColor.rgb, mc, MK); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, MK); if (!gl_FrontFacing) roughnessFactor = 0.75;'); };
    m.customProgramCacheKey = () => 'pumpkinMud'; }
  return m;
}
// grid geometry over the surface: phi [p0,p1], theta [t0,t1], scaled about the centre line (x,z) by s
function surfGeo(f, p0, p1, t0, t1, np, nt, s = 1, colorize = true) {
  const pos = [], uv = [], col = [], idx = []; const c = new THREE.Color();
  for (let j = 0; j <= np; j++) for (let i = 0; i <= nt; i++) { const ph = p0 + (p1 - p0) * j / np, th = t0 + (t1 - t0) * i / nt; const p = f(ph, th);
    const yc = f.ymid; pos.push(p.x * s, yc + (p.y - yc) * s, p.z * s); uv.push(i / nt * (t1 - t0) / (Math.PI * 2) * f.lobes / 2.5, 1 - ph / Math.PI);
    if (colorize) { const gk = f.groove(th); c.setRGB(1.0, 0.48, 0.07).lerp(new THREE.Color(0.75, 0.32, 0.04), gk * 0.75).lerp(new THREE.Color(0.95, 0.72, 0.2), Math.max(0, (ph - 2.3) / 0.85) * 0.55).lerp(new THREE.Color(0.55, 0.42, 0.12), Math.max(0, 0.5 - ph) * 0.9); col.push(c.r, c.g, c.b); } }
  for (let j = 0; j < np; j++) for (let i = 0; i < nt; i++) { const a = j * (nt + 1) + i, b = a + 1, d = a + nt + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colorize) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // weld the theta seam normals
  if (Math.abs(t1 - t0 - Math.PI * 2) < 1e-6) { const n = g.attributes.normal; for (let j = 0; j <= np; j++) { const a = j * (nt + 1), b = a + nt; const v = V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  return g;
}
// closed slab between scales s0 (outer) and s1 (inner) — staves, plates
export function shellPatch(f, p0, p1, t0, t1, s0, s1, np = 12, nt = 4) {
  const A = surfGeo(f, p0, p1, t0, t1, np, nt, s0, false), B = surfGeo(f, p0, p1, t0, t1, np, nt, s1, false);
  const pa = A.attributes.position, pb = B.attributes.position, ua = A.attributes.uv; const pos = [], uv = [], idx = [];
  const N = pa.count; for (let k = 0; k < N; k++) { pos.push(pb.getX(k), pb.getY(k), pb.getZ(k)); uv.push(k % (nt + 1) / nt, Math.floor(k / (nt + 1)) / np); }
  for (let k = 0; k < N; k++) { pos.push(pa.getX(k), pa.getY(k), pa.getZ(k)); uv.push(k % (nt + 1) / nt, Math.floor(k / (nt + 1)) / np); }
  const I = (i, j) => j * (nt + 1) + i;
  for (let j = 0; j < np; j++) for (let i = 0; i < nt; i++) { const a = I(i, j), b = I(i + 1, j), d = I(i, j + 1), e = I(i + 1, j + 1); idx.push(a, b, d, b, e, d); idx.push(N + a, N + d, N + b, N + b, N + d, N + e); }
  const edge = (list) => { for (let k = 0; k < list.length - 1; k++) { const a = list[k], b = list[k + 1]; idx.push(a, N + a, b, b, N + a, N + b); } };
  const rows = (j) => Array.from({ length: nt + 1 }, (_, i) => I(i, j)), cols = (i) => Array.from({ length: np + 1 }, (_, j) => I(i, j));
  edge(rows(0)); edge(rows(np).reverse()); edge(cols(0).reverse()); edge(cols(nt));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const ng = g.toNonIndexed(); ng.computeVertexNormals(); return ng;
}
// flat ribbon (wall thickness) along the cut z = 0: outline points of the outer surface, inner = scaled by s
function cutRibbon(f, p0, p1, s, n = 60) {
  const pts = []; for (let k = 0; k <= n; k++) pts.push(f(p0 + (p1 - p0) * k / n, 0)); for (let k = n; k >= 0; k--) pts.push(f(p0 + (p1 - p0) * k / n, Math.PI));
  const pos = [], idx = []; const yc = f.ymid;
  pts.forEach((p) => { pos.push(p.x, p.y, 0, p.x * s, yc + (p.y - yc) * s, 0); });
  for (let k = 0; k < pts.length - 1; k++) { const a = k * 2; if (k === n) continue; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const stemMat = () => sm(0x6a7a2a, { roughness: 0.8 });
function makeStem(h = 0.32, r = 0.09, seed = 1) {
  const g = new THREE.Group(); const curve = new THREE.CatmullRomCurve3([V3(0, -0.05, 0), V3(0, h * 0.5, 0), V3(0.05 + hash(seed) * 0.05, h * 0.9, 0.02), V3(0.14, h * 1.05, 0.04)]);
  const tube = new THREE.TubeGeometry(curve, 16, r, 10); const p = tube.attributes.position; // flare at the base + ridges
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 + Math.max(0, 0.12 - y) * 5; const a = Math.atan2(p.getZ(i), p.getX(i)); const rr = 1 + 0.12 * Math.cos(a * 6); p.setX(i, p.getX(i) * k * rr); p.setZ(i, p.getZ(i) * k * rr); }
  tube.computeVertexNormals(); const m = new THREE.Mesh(tube, stemMat()); g.add(m);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 12), sm(0x9aa05a)); cap.position.copy(curve.getPoint(1)); cap.lookAt(curve.getPoint(1).add(curve.getTangent(1))); g.add(cap); g.userData.tip = cap;
  shadowAll(g); return g;
}

// giant pumpkin (main) or field pumpkin. opts: { R, HY, seed, U (mud uniforms → double-sided), clip (planes), lid }
export function makePumpkin(o = {}) {
  const R = o.R ?? 1, HY = o.HY ?? 0.72 * R; const f = pumpkinShape(R, HY, o.lobes ?? 10, o.groove ?? 0.085);
  const g = new THREE.Group(); const mat = pumpkinMat(o.U || null, o.clip || null); const PL = o.lid ? 0.36 : 0;
  const shell = new THREE.Mesh(surfGeo(f, PL || 0.0001, Math.PI - 0.0001, 0, Math.PI * 2, o.U ? 56 : 28, o.U ? 100 : 60), mat); shell.castShadow = true; shell.receiveShadow = true; g.add(shell);
  g.userData = { f, mat, shell, R, HY, top: f.top };
  if (o.lid) { const lid = new THREE.Group(); const lm = new THREE.Mesh(surfGeo(f, 0.0001, PL, 0, Math.PI * 2, 10, 100), mat); lm.castShadow = true; lm.receiveShadow = true;
    const piv = f(PL, 0); const top = f(0.0001, 0); lid.position.set(0, top.y - 0.05, 0); lm.position.set(0, -(top.y - 0.05), 0); lid.add(lm);
    const st = makeStem(0.42, 0.11, o.seed || 1); st.position.set(0, top.y - (top.y - 0.05), 0); lid.add(st); g.add(lid);
    // cut ribbons
    const fl = new THREE.MeshStandardMaterial({ color: 0xffa83a, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
    const rib = new THREE.Mesh(cutRibbon(f, PL, Math.PI - 0.0001, 0.93), fl); g.add(rib); const lrib = new THREE.Mesh(cutRibbon(f, 0.0001, PL, 0.93, 12), fl); lrib.position.copy(lm.position); lid.add(lrib);
    // rim of the opening (lid seam), dark line
    const seam = new THREE.Mesh(new THREE.TorusGeometry(Math.hypot(piv.x, piv.z) * 0.99, 0.012, 6, 64), sm(0x6a2a04)); seam.rotation.x = Math.PI / 2; seam.position.y = piv.y; if (o.clip) seam.material.clippingPlanes = o.clip; g.add(seam);
    Object.assign(g.userData, { lid, lidMesh: lm, stem: st, rib, lrib, fleshMat: fl, PL, seam }); }
  else { const st = makeStem(0.2 + hash(o.seed || 3) * 0.15, 0.05 + R * 0.03, o.seed || 3); st.scale.setScalar(R / 0.8 * 0.8); st.position.y = f.top - 0.02 * R; st.rotation.y = hash((o.seed || 3) + 7) * 6; g.add(st); g.userData.stem = st; }
  return g;
}

// ---------- crow ----------
export function makeCrow() {
  const g = new THREE.Group(); const bm = sm(0x1c1c26, { roughness: 0.45 }); const body = new THREE.Group(); g.add(body);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), bm); b.scale.set(0.85, 0.85, 1.35); b.position.set(0, 0.2, 0); body.add(b);
  const head = new THREE.Group(); head.position.set(0, 0.32, 0.14); body.add(head); head.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), bm));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 10), sm(0x4a4a52, { roughness: 0.3 })); beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.01, 0.12); head.add(beak);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), sm(0xffffff)); e.position.set(s * 0.05, 0.025, 0.055); head.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), sm(0x080808)); p.position.set(s * 0.06, 0.03, 0.075); head.add(p);
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), bm); br.position.set(s * 0.05, 0.06, 0.06); br.rotation.z = -s * 0.4; head.add(br); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), bm); tail.rotation.x = -Math.PI / 2 - 0.3; tail.scale.set(1, 1, 0.25); tail.position.set(0, 0.17, -0.22); body.add(tail);
  const wings = []; const ws = new THREE.Shape(); ws.moveTo(0, 0); ws.quadraticCurveTo(0.12, 0.05, 0.32, 0.0); ws.lineTo(0.28, -0.06); ws.lineTo(0.22, -0.04); ws.lineTo(0.18, -0.1); ws.lineTo(0.12, -0.08); ws.lineTo(0.06, -0.14); ws.quadraticCurveTo(0.0, -0.12, 0, 0);
  for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * 0.09, 0.25, 0.02); const w = new THREE.Mesh(new THREE.ShapeGeometry(ws), new THREE.MeshStandardMaterial({ color: 0x1c1c26, side: THREE.DoubleSide, roughness: 0.5 })); w.rotation.x = -Math.PI / 2; w.scale.x = s; piv.add(w); body.add(piv); wings.push(piv); }
  const legs = []; for (const s of [-1, 1]) { const l = cyl(g, 0.008, 0.008, 0.12, sm(0x8a6a3a), s * 0.04, 0.06, 0.02, 5); legs.push(l); }
  g.userData = { body, head, wings, legs }; shadowAll(g); return g;
}
// ---------- scarecrow (origin at the ground) ----------
export function makeScarecrow() {
  const g = new THREE.Group(); const wood = sm(0x8a6238, { roughness: 0.9 });
  cyl(g, 0.045, 0.05, 2.2, wood, 0, 1.1, 0, 10); box(g, 1.5, 0.07, 0.07, wood, 0, 1.55, 0);
  const plaid = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c0392b'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(40,20,20,0.45)'; for (let i = 0; i < 8; i++) { c.fillRect(i * 32, 0, 10, h); c.fillRect(0, i * 32, w, 10); } c.fillStyle = 'rgba(255,220,120,0.35)'; for (let i = 0; i < 8; i++) { c.fillRect(i * 32 + 20, 0, 3, h); c.fillRect(0, i * 32 + 20, w, 3); } }, [2, 2]);
  const sh = new THREE.MeshStandardMaterial({ map: plaid, roughness: 0.9 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.7, 14), sh); torso.position.y = 1.3; torso.scale.z = 0.7; g.add(torso);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.62, 10), sh); a.rotation.z = Math.PI / 2; a.position.set(s * 0.45, 1.55, 0); g.add(a); }
  const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.2, 0.35, 14), sm(0x3a5a8a, { roughness: 0.9 })); pants.position.y = 0.85; pants.scale.z = 0.7; g.add(pants);
  const patch = box(g, 0.12, 0.12, 0.02, sm(0xe8c84a), 0.08, 1.4, 0.15); patch.rotation.z = 0.3;
  const straw = sm(0xe8c45a, { roughness: 0.95 }); const r = rng(5);
  const tuft = (x, y, z, ax, n = 7, L = 0.18) => { for (let i = 0; i < n; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.02, L, 4), straw); c.position.set(x, y, z); c.rotation.set((r() - 0.5) * 0.9, 0, ax + (r() - 0.5) * 0.9); g.add(c); } };
  tuft(-0.78, 1.55, 0, Math.PI / 2); tuft(0.78, 1.55, 0, -Math.PI / 2); tuft(0, 1.66, 0.05, 0, 9, 0.14); tuft(0.05, 0.66, 0, Math.PI, 8, 0.2); tuft(-0.08, 0.66, 0, Math.PI, 8, 0.2);
  const face = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#c8a46a'; c.fillRect(0, 0, w, h); const rr = rng(2); for (let i = 0; i < 400; i++) { c.strokeStyle = 'rgba(90,60,20,0.25)'; c.lineWidth = 2; const x = rr() * w, y = rr() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6, y); c.stroke(); }
    c.fillStyle = '#1a1a1a'; for (const x of [w * 0.4, w * 0.6]) { c.beginPath(); c.arc(x, h * 0.42, 20, 0, 7); c.fill(); c.strokeStyle = '#1a1a1a'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 22, h * 0.3); c.lineTo(x + 22, h * 0.36); c.stroke(); }
    c.strokeStyle = '#1a1a1a'; c.lineWidth = 7; c.beginPath(); c.moveTo(w * 0.36, h * 0.66); c.quadraticCurveTo(w * 0.5, h * 0.82, w * 0.64, h * 0.66); c.stroke(); for (let i = 0; i < 6; i++) { const x = w * 0.38 + i * w * 0.05; c.beginPath(); c.moveTo(x, h * 0.66); c.lineTo(x + 4, h * 0.79); c.stroke(); }
    c.fillStyle = '#c83a2a'; c.beginPath(); c.arc(w * 0.5, h * 0.55, 14, 0, 7); c.fill(); });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), new THREE.MeshStandardMaterial({ map: face, roughness: 0.95 })); head.rotation.y = -Math.PI / 2; head.position.y = 1.95; head.scale.set(1, 1.1, 0.95); g.add(head);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 16), sm(0x9a7a4a)); rope.rotation.x = Math.PI / 2; rope.position.y = 1.72; g.add(rope);
  const hat = new THREE.Group(); cyl(hat, 0.42, 0.42, 0.03, straw, 0, 0, 0, 24); cyl(hat, 0.2, 0.24, 0.24, straw, 0, 0.13, 0, 18); cyl(hat, 0.245, 0.245, 0.06, sm(0xc0392b), 0, 0.04, 0, 18); hat.position.y = 2.17; hat.rotation.z = 0.12; g.add(hat);
  for (const s of [-1, 1]) { const crowIcon = null; void crowIcon; void s; }
  shadowAll(g); return g;
}
// ---------- camp ----------
export function makeCampfire() {
  const g = new THREE.Group(); const st = sm(0x8a8478, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), st); s.position.set(Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42); s.rotation.set(i, i * 2, 0); g.add(s); }
  const lw = sm(0x5a3a22, { roughness: 0.9 }); for (let i = 0; i < 4; i++) { const l = cyl(g, 0.05, 0.05, 0.6, lw, 0, 0.12, 0, 8); l.rotation.set(Math.PI / 2 - 0.35, i * Math.PI / 2, 0); }
  const flames = []; const fm = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.92, toneMapped: false, depthWrite: false });
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.12 - i * 0.012, 0.5 - i * 0.04, 8), fm(i < 2 ? 0xff7a1a : i < 4 ? 0xffb02a : 0xffe07a)); f.position.set((hash(i) - 0.5) * 0.15, 0.3, (hash(i + 3) - 0.5) * 0.15); g.add(f); flames.push(f); }
  // tripod + cauldron
  const tm = metal(0x2a2a2a, 0.5); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const l = cyl(g, 0.018, 0.018, 1.5, tm, Math.cos(a) * 0.3, 0.7, Math.sin(a) * 0.3, 6); l.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38); }
  const pot = new THREE.Group(); const pm = metal(0x1e1e22, 0.55); const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 14, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), pm); bowl.material.side = THREE.DoubleSide; pot.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 8, 28), pm); rim.rotation.x = Math.PI / 2; rim.position.y = 0.08; pot.add(rim);
  const soup = new THREE.Mesh(new THREE.CircleGeometry(0.3, 28), sm(0xf08a1a, { roughness: 0.35 })); soup.rotation.x = -Math.PI / 2; soup.position.y = 0.06; pot.add(soup);
  const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 20, Math.PI), tm); hdl.position.y = 0.08; pot.add(hdl); pot.position.y = 0.72; g.add(pot);
  g.userData = { flames, pot, soup }; shadowAll(g); flames.forEach((f) => (f.castShadow = false)); return g;
}
export function makeTent() { const g = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(-1.1, 0); s.lineTo(1.1, 0); s.lineTo(0, 1.45); s.closePath();
  const t = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false }), sm(0x5a6a3a, { roughness: 0.95 })); t.position.z = -1.1; g.add(t);
  const door = new THREE.Shape(); door.moveTo(-0.45, 0); door.lineTo(0.45, 0); door.lineTo(0, 0.95); door.closePath(); const d = new THREE.Mesh(new THREE.ShapeGeometry(door), sm(0x2a3220)); d.position.z = 1.105; g.add(d); shadowAll(g); return g; }
export function makeLog(L = 1.2) { const g = new THREE.Group(); const l = cyl(g, 0.16, 0.17, L, sm(0x6a4a2a, { roughness: 0.95 }), 0, 0.16, 0, 14); l.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.155, 14), sm(0xc8a06a)); e.position.set(s * (L / 2 + 0.002), 0.16, 0); e.rotation.y = s * Math.PI / 2; g.add(e); } shadowAll(g); return g; }
// ---------- hand props (grip at origin, working end along -y) ----------
export function makeRifle() { const g = new THREE.Group(); const wd = sm(0x6a4220, { roughness: 0.6 }), mt = metal(0x2a2a2e, 0.4);
  box(g, 0.05, 0.36, 0.08, wd, 0, 0.16, -0.01, 0.015); box(g, 0.045, 0.42, 0.06, wd, 0, -0.22, 0.0, 0.012); cyl(g, 0.013, 0.013, 0.5, mt, 0, -0.62, 0.012, 8); box(g, 0.035, 0.12, 0.05, mt, 0, -0.02, 0.02); const muzzle = new THREE.Group(); muzzle.position.set(0, -0.88, 0.012); g.add(muzzle); g.userData.muzzle = muzzle; shadowAll(g); return g; }
export function makeHammer() { const g = new THREE.Group(); cyl(g, 0.016, 0.018, 0.34, sm(0xc8904a), 0, -0.08, 0, 8); box(g, 0.05, 0.05, 0.16, metal(0x5a5a62, 0.35), 0, -0.24, 0.02, 0.01); shadowAll(g); return g; }
export function makeAuger() { const g = new THREE.Group(); cyl(g, 0.018, 0.018, 0.26, sm(0xc8904a), 0, 0, 0, 8).rotation.z = Math.PI / 2; const sh = cyl(g, 0.012, 0.012, 0.5, metal(0x8a8a92, 0.3), 0, -0.25, 0, 8);
  const sp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => V3(Math.cos(i * 0.9) * 0.025, -0.3 - i * 0.008, Math.sin(i * 0.9) * 0.025))), 60, 0.007, 5), metal(0x9a9aa2, 0.25)); g.add(sp); void sh; shadowAll(g); return g; }
export function makeLadle() { const g = new THREE.Group(); cyl(g, 0.012, 0.012, 0.45, metal(0x8a8a90, 0.3), 0, -0.12, 0, 8); const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), metal(0x9a9aa0, 0.3)); b.material.side = THREE.DoubleSide; b.position.set(0, -0.36, 0.04); g.add(b); shadowAll(g); return g; }
export function makeBowl() { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), sm(0xe8e0d0)); b.material.side = THREE.DoubleSide; g.add(b); const s = new THREE.Mesh(new THREE.CircleGeometry(0.082, 16), sm(0xf08a1a, { roughness: 0.3 })); s.rotation.x = -Math.PI / 2; s.position.y = -0.02; g.add(s); shadowAll(g); return g; }
// ---------- scenery ----------
export function makeAutumnTree(h = 4, seed = 1) { const g = new THREE.Group(); const r = rng(seed * 31 + 5);
  const tr = cyl(g, 0.12 * h / 4, 0.2 * h / 4, h * 0.55, sm(0x5a3a24, { roughness: 0.95 }), 0, h * 0.275, 0, 8); void tr;
  const cols = [0xe8862a, 0xf0b02a, 0xd85a1e, 0xe8a03a, 0xc8a02a]; const cm = sm(cols[seed % cols.length], { roughness: 0.9, flatShading: true }), cm2 = sm(cols[(seed + 2) % cols.length], { roughness: 0.9, flatShading: true });
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(h * (0.2 + r() * 0.1), 1), i % 2 ? cm : cm2); s.position.set((r() - 0.5) * h * 0.4, h * (0.62 + r() * 0.25), (r() - 0.5) * h * 0.3); g.add(s); }
  shadowAll(g); return g; }
export function makeHay() { const g = new THREE.Group(); const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e0b850'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 600; i++) { c.strokeStyle = r() > 0.5 ? 'rgba(160,110,30,0.5)' : 'rgba(255,230,140,0.5)'; c.lineWidth = 2; const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 8); c.stroke(); } }, [2, 1]);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.0, 24), m); c.rotation.z = Math.PI / 2; c.position.y = 0.6; g.add(c); shadowAll(g); return g; }
export function makeBarn() { const g = new THREE.Group(); const red = sm(0xb03a2a, { roughness: 0.85 }), wh = sm(0xf0ead8);
  box(g, 5, 3, 4, red, 0, 1.5, 0); const s = new THREE.Shape(); s.moveTo(-2.7, 0); s.lineTo(2.7, 0); s.lineTo(0, 1.8); s.closePath(); const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 4.3, bevelEnabled: false }), sm(0x5a3a2a)); roof.position.set(0, 3, -2.15); g.add(roof);
  box(g, 1.8, 2.2, 0.08, red, 0, 1.1, 2.02); for (const r of [0.85, -0.85]) { const b = box(g, 0.12, 2.6, 0.04, wh, 0, 1.1, 2.08); b.rotation.z = r; } box(g, 1.9, 0.12, 0.06, wh, 0, 2.25, 2.07); box(g, 0.12, 2.3, 0.06, wh, -0.95, 1.1, 2.07); box(g, 0.12, 2.3, 0.06, wh, 0.95, 1.1, 2.07);
  shadowAll(g); return g; }
export function makeFence(len = 10, seed = 1) { const g = new THREE.Group(); const w = sm(0x9a7448, { roughness: 0.9 }); const r = rng(seed);
  for (let x = 0; x <= len; x += 1.25) { const p = box(g, 0.1, 1.0 + r() * 0.1, 0.1, w, x, 0.5, 0); p.rotation.z = (r() - 0.5) * 0.08; } for (const y of [0.35, 0.75]) { const b = box(g, len + 0.3, 0.09, 0.05, w, len / 2, y, 0.06); b.rotation.z = (r() - 0.5) * 0.02; } shadowAll(g); return g; }
// leaf (big lobed pumpkin leaf), flat, facing +y
export function leafGeo() { const s = new THREE.Shape(); const n = 40; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; const r = 0.5 + 0.12 * Math.cos(a * 5) + 0.05 * Math.cos(a * 11); const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.9; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const g = new THREE.ShapeGeometry(s, 3); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.12 * (1 - (x * x + z * z) * 2) * 0.5 + Math.abs(x) * 0.08); } g.computeVertexNormals(); return g; }
