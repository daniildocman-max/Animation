// Models + water shader for «Тонущий авто».
//  * WATER: one set of uniforms shared by every material (patchWater): volumetric water tint computed from the exact path of the view ray
//    inside the river (surface y = wave, section plane z = ZC). No «curtain» mesh → nothing to z-fight or flicker.
//  * river bed / banks heightfield, section face, wavy surface with a hole for the car cabin, guard rail, ducks, hammer, belt ribbon, sunken boat.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
import * as TX from '../tex.js';
import { CAR } from './train_models.js';

export const ZC = 1.62, ROAD = 1.5;

// ================= water =================
export const WU = { uT: { value: 0 }, uA: { value: 1 }, uCut: { value: 1 }, uZC: { value: ZC }, uCabin: { value: 0 }, uCarInv: { value: new THREE.Matrix4() }, uK: { value: 0.1 }, uLW: { value: 1 },
  uTop: { value: new THREE.Color(0x1fa6b8) }, uDeep: { value: new THREE.Color(0x0a4470) } };
export const wave = (x, z) => WU.uA.value * (0.045 * Math.sin(1.3 * x + 0.4 * z - 1.9 * WU.uT.value) + 0.03 * Math.sin(0.7 * x - 1.1 * z + 1.4 * WU.uT.value + 1.3) + 0.014 * Math.sin(2.9 * x + 2.1 * z - 3.3 * WU.uT.value));
const G_WAVE = `uniform float uT, uA;
  float wv(vec2 p){ return uA*(0.045*sin(1.3*p.x+0.4*p.y-1.9*uT)+0.03*sin(0.7*p.x-1.1*p.y+1.4*uT+1.3)+0.014*sin(2.9*p.x+2.1*p.y-3.3*uT)); }
  vec2 wvd(vec2 p){ float a=0.045*cos(1.3*p.x+0.4*p.y-1.9*uT), b=0.03*cos(0.7*p.x-1.1*p.y+1.4*uT+1.3), c=0.014*cos(2.9*p.x+2.1*p.y-3.3*uT); return uA*vec2(1.3*a+0.7*b+2.9*c, 0.4*a-1.1*b+2.1*c); }`;
const wsX = (y) => 1.38 - 0.5 * (y - 1.0) / (CAR.roof - 1.0), rgX = (y) => -1.45 - 0.17 * (y - 1.0) / (CAR.roof - 1.02);
export { wsX, rgX };
const G_CAR = `uniform mat4 uCarInv;
  float cabin(vec3 q){ float x1 = q.y < 1.0 ? 1.02 : 1.38-0.58*(q.y-1.0), x0 = q.y < 1.0 ? -1.45 : -1.45-0.2*(q.y-1.0); return (abs(q.z)<0.938 && q.y>0.36 && q.y<1.88 && q.x>x0 && q.x<x1) ? 1.0 : 0.0; }
  float body(vec3 q){ return (abs(q.z)<0.95 && q.y>0.28 && q.y<1.0 && abs(q.x)<2.18) ? 1.0 : 0.0; }`;
// kind: 'surface' | 'line' | 'bubble' | undefined ; userData.clip = cut away everything in front of the section plane
export function patchWater(m) {
  if (m.userData.wp || m.isShaderMaterial || m.isSpriteMaterial) return; m.userData.wp = true; const kind = m.userData.kind, clip = !!m.userData.clip;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, WU);
    const vis = kind === 'surface' || kind === 'line';
    s.vertexShader = 'varying vec3 vWP;\n' + (vis ? G_WAVE + '\nuniform float uLW;\n' : '') + s.vertexShader;
    if (vis) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n { vec2 dh = wvd(position.xz); objectNormal = normalize(vec3(-dh.x*2.2, 1.0, -dh.y*2.2)); }').replace('#include <begin_vertex>', '#include <begin_vertex>\n ' + (kind === 'line' ? 'transformed.y = position.y * uLW + wv(position.xz);' : 'transformed.y += wv(position.xz);'));
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp4 = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp4 = instanceMatrix * wp4;
      #endif
      vWP = (modelMatrix * wp4).xyz; }`);
    s.fragmentShader = `varying vec3 vWP; uniform float uCut, uZC, uCabin, uK; uniform vec3 uTop, uDeep;\n${G_WAVE}\n${G_CAR}\n` + s.fragmentShader;
    let head = ''; if (clip) head += ' if (uCut > 0.5 && vWP.z > uZC + 0.0005) discard;';
    if (kind === 'surface') head += ' { vec3 q = (uCarInv*vec4(vWP,1.0)).xyz; if (cabin(q) > 0.5 || body(q) > 0.5) discard; }';
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + head);
    if (kind === 'surface') s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float cr = smoothstep(0.03, 0.12, wv(vWP.xz)/max(uA,0.6)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75,0.97,1.0), cr*0.35);
        vec3 q = (uCarInv*vec4(vWP,1.0)).xyz; vec2 dd = vec2(abs(q.x)-2.2, abs(q.z)-0.97); float sd = length(max(dd,0.0)); float in_ = step(0.0,q.y)*step(q.y,1.95);
        float n = 0.09+0.05*sin(q.x*9.0+uT*2.0)+0.03*sin(q.x*23.0-uT*3.0+q.z*7.0); float fo = (1.0-uCabin)*in_*smoothstep(n+0.03, n-0.03, sd); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), fo*0.85); diffuseColor.a = max(diffuseColor.a, fo*0.9);
        if (cameraPosition.y < vWP.y) { diffuseColor.a = 0.55; diffuseColor.rgb = vec3(0.55,0.92,0.95); } }`);
    if (kind === 'bubble') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ float nv = abs(dot(normalize(normal), normalize(vViewPosition))); diffuseColor.a = mix(0.95, 0.22, smoothstep(0.15, 0.75, nv)); outgoingLight = mix(outgoingLight, vec3(0.95,1.0,1.0), 0.55); }\n#include <opaque_fragment>`);
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `#include <fog_fragment>
      { vec3 C = cameraPosition, D = vWP - C; float L = length(D); float t0 = 0.0, t1 = 1.0, lvl = 0.0, face = 0.0; bool cut = uCut > 0.5 && C.z > uZC; bool any_ = true;
        if (cut) { if (vWP.z >= uZC - 0.0005) any_ = false; else { t0 = (C.z-uZC)/(C.z-vWP.z); vec3 E = C + D*t0; lvl = wv(vec2(E.x,uZC)); if (E.y < lvl) face = 1.0; } }
        float a = C.y-lvl, b = vWP.y-lvl; if (cut) { a = C.y + D.y*t0 - lvl; }
        if (a > 0.0 && b > 0.0) any_ = false; else if (a > 0.0) t0 = mix(t0, 1.0, a/(a-b)); else if (b > 0.0) t1 = mix(t0, 1.0, a/(a-b));
        if (uCabin > 0.5 && cabin((uCarInv*vec4(vWP,1.0)).xyz) > 0.5) any_ = false;
        if (any_) { float d = max(0.0, t1-t0)*L; float my = min(0.0, C.y + D.y*0.5*(t0+t1)); vec3 wc = mix(uTop, uDeep, clamp(-my/5.5, 0.0, 1.0));
          float up = clamp(-vWP.y*2.0, 0.0, 1.0); vec2 cp = vWP.xz*1.7 + vWP.y*0.4; float ca = sin(cp.x*2.1+uT*1.3+sin(cp.y*1.7+uT))*sin(cp.y*2.3-uT*1.1+sin(cp.x*1.9-uT*0.8)); ca = pow(max(0.0, 1.0-abs(ca)*2.2), 3.0);
          gl_FragColor.rgb *= 1.0 + 0.55*ca*up*exp(vWP.y*0.18);
          float f = 1.0-(1.0-0.13*face)*exp(-uK*d); gl_FragColor.rgb = mix(gl_FragColor.rgb, wc, f); } }`);
  };
  m.customProgramCacheKey = () => 'wp_' + kind + clip; m.needsUpdate = true;
}

// ================= terrain =================
const xcOf = (z) => { const m = smooth((Math.abs(z) - 26) / 60); return -7 + m * 14 * Math.sin(z * 0.022); };
export function H(x, z) {
  const u = x - xcOf(z); const bed = -6.2 + 0.18 * Math.sin(x * 1.1 + z * 0.7) + 0.12 * Math.sin(z * 1.7 - x * 0.5);
  if (u > 0) { const top = ROAD + 5 * smooth((x - 45) / 90) * smooth((Math.abs(z) - 14) / 40); return u < 4.5 ? bed : lerp(bed, top, smooth((u - 4.5) / 4.1)); }
  if (u > -5) return bed; if (u > -9.5) return lerp(bed, 0.12, smooth((-u - 5) / 4.5)); if (u > -13) return lerp(0.12, 0.62, (-u - 9.5) / 3.5);
  return 0.62 + 9 * smooth((-u - 16) / 90) + 0.25 * Math.sin(x * 0.4 + z * 0.3) * smooth((-u - 14) / 8);
}
const axis = (a, b, s0, dense0, dense1, grow = 1.35, maxS = 45) => { const o = []; for (let v = dense0; v <= dense1 + 1e-6; v += s0) o.push(v); let s = s0, v = dense1; while (v < b) { s = Math.min(maxS, s * grow); v += s; o.push(v); } s = s0; v = dense0; while (v > a) { s = Math.min(maxS, s * grow); v -= s; o.unshift(v); } return o; };
const cMud = new THREE.Color(0xb08a5a), cSand = new THREE.Color(0xf0d8a0), cGrass = new THREE.Color(0x7fb04a), cBed = new THREE.Color(0xc8b078);
const tCol = (y, x, z) => { const c = new THREE.Color(); if (y < -0.4) c.copy(cBed).lerp(cMud, 0.35 + 0.35 * Math.sin(x * 0.9 + z * 1.3)); else c.copy(cMud).lerp(cSand, smooth((y + 0.4) / 0.5)); const g = smooth((y - (x > -7 ? 0.45 : 0.45)) / 0.3 + 0.2 * Math.sin(x * 1.9 + z * 2.3)); return c.lerp(cGrass, clamp(g)); };
export function makeTerrain() {
  const xs = axis(-900, 900, 0.45, -24, 4), zs0 = axis(-900, ZC, 0.5, -22, ZC - 0.12).filter((z) => z < ZC - 0.1), zs = [...zs0, ZC, ...axis(ZC, 260, 0.5, ZC + 0.5, 24).filter((z) => z >= ZC + 0.5)];
  const nx = xs.length, nz = zs.length; const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = xs[i], z = zs[j], y = H(x, z); pos.set([x, y, z], k * 3); uv.set([x / 3, z / 3], k * 2); const c = tCol(y, x, z); col.set([c.r, c.g, c.b], k * 3); if (i < nx - 1 && j < nz - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const t = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e8e8e8'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 9000; i++) { const v = 175 + r() * 80; c.fillStyle = `rgba(${v},${v},${v},0.5)`; c.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 4); } });
  const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.95 }); m.userData.clip = true; const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o;
}
// earth section at z = ZC (visible only in the cutaway shots)
export function makeSection() {
  const g0 = new THREE.Group(); const x0 = -60, x1 = 60, n = 480; const pos = [], col = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), top = H(x, ZC); const rows = [[top, tCol(top, x, ZC)], [top - 0.22, tCol(top, x, ZC).multiplyScalar(0.72)], [top - 0.24, new THREE.Color(0xa8784a)], [-16, new THREE.Color(0x5a3a26)]];
    for (const [y, c] of rows) { pos.push(x, y, ZC); uv.push(x / 2.5, y / 2.5); col.push(c.r, c.g, c.b); } if (i < n) { const a = i * 4; for (let k = 0; k < 3; k++) idx.push(a + k, a + k + 1, a + k + 4, a + k + 1, a + k + 5, a + k + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const tS = TX.soil(7, '#e0c8a8'); g0.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tS.map, vertexColors: true, roughness: 0.95 })));
  const r = rng(14); const st = [0xc8b8a0, 0x9a8f84, 0xb0a08c].map((c) => sm(c, { roughness: 0.9 }));
  for (let i = 0; i < 150; i++) { const x = -22 + r() * 34, y = H(x, ZC) - 0.5 - r() * 3.4; const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + r() * 0.12, 1), st[i % 3]); s.position.set(x, y, ZC - 0.01); s.scale.set(1, 0.75, 0.35); g0.add(s); }
  return g0;
}
export function makeSurface() {
  const xs = axis(-60, 60, 0.32, -18, 3, 1.3, 6), zs = axis(-420, 120, 0.4, -14, 12, 1.25, 12); const nx = xs.length, nz = zs.length, pos = [], idx = [], nor = [];
  for (const z of zs) for (const x of xs) { pos.push(x, 0, z); nor.push(0, 1, 0); }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.MeshStandardMaterial({ color: 0x35b4cc, roughness: 0.36, metalness: 0.0, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }); m.userData = { kind: 'surface', clip: true };
  const o = new THREE.Mesh(g, m); o.renderOrder = 5; o.frustumCulled = false; return o;
}
export function makeSurfaceLine() { // bright water line on the section plane, drawn as a strip standing in the plane
  let a = -18, b = 4; for (let x = -7; x < 6; x += 0.02) if (H(x, ZC) > 0) { b = x; break; } for (let x = -7; x > -24; x -= 0.02) if (H(x, ZC) > 0) { a = x; break; }
  const n = 260, pos = [], nor = [], idx = []; for (let i = 0; i <= n; i++) { const x = lerp(a, b, i / n); pos.push(x, 0.022, ZC + 0.004, x, -0.022, ZC + 0.004); nor.push(0, 0, 1, 0, 0, 1); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ color: 0xf0ffff, side: THREE.DoubleSide, fog: true }); m.userData.kind = 'line'; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}

// ================= road + guard rail =================
export const RAILX = 2.35;
export function makeRoads() {
  const g = new THREE.Group();
  const asp = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#5b5e66'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 5000; i++) { const v = 66 + r() * 60; c.fillStyle = `rgba(${v},${v},${v + 5},0.5)`; c.fillRect(r() * w, r() * h, 2, 2); } });
  const am = new THREE.MeshStandardMaterial({ map: asp, roughness: 0.95 }); am.userData.clip = true; const wm = sm(0xf6f2e4, { roughness: 0.7 }); wm.userData.clip = true;
  const plane = (x0, x1, z0, z1, mat, y, st = 6) => { const p = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.max(1, Math.round((x1 - x0) / st)), Math.max(1, Math.round((z1 - z0) / st))); p.rotateX(-Math.PI / 2); p.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const a = p.attributes.position, u = p.attributes.uv; for (let i = 0; i < a.count; i++) u.setXY(i, a.getX(i) / 4, a.getZ(i) / 4); const o = new THREE.Mesh(p, mat); o.receiveShadow = true; g.add(o); return o; };
  plane(9.2, 120, -3, 3, am, ROAD + 0.03); plane(2.9, 9.2, -200, 60, am, ROAD + 0.03);
  for (let x = 12; x < 118; x += 4) plane(x, x + 2, -0.08, 0.08, wm, ROAD + 0.055);
  for (let z = -190; z < 58; z += 4) if (Math.abs(z + 1) > 4) plane(5.97, 6.13, z, z + 2, wm, ROAD + 0.055);
  for (const s of [-1, 1]) plane(10, 118, s * 2.75 - 0.05, s * 2.75 + 0.05, wm, ROAD + 0.055);
  return g;
}
export function makeRail() { // striped W-beam; the middle part (|z| < 1.8) is separate and gets knocked out
  const g = new THREE.Group(); const post = sm(0xd8dce0, { roughness: 0.5 }), wh = sm(0xf6f4ee, { roughness: 0.5 }), red = sm(0xe23a2a, { roughness: 0.5 }); for (const m of [post, wh, red]) m.userData.clip = true;
  const seg = (par, z0, z1, i, zo = 0) => { box(par, 0.07, 0.3, z1 - z0 - 0.004, i % 2 ? wh : red, 0, 0.62, (z0 + z1) / 2 - zo, 0.02); };
  const S = 0.9; for (let i = -70; i < 40; i++) { const z0 = i * S, z1 = z0 + S; if (z0 >= -1.81 && z1 <= 1.81) continue; seg(g, z0, z1, i + 100); if (i % 2 === 0) box(g, 0.1, 0.8, 0.1, post, 0.09, 0.36, z0 + 0.45, 0.02); }
  g.position.set(RAILX, ROAD, 0); shadowAll(g);
  const mats = [wh.clone(), red.clone()]; mats.forEach((m) => (m.userData = {})); const broken = [];
  for (const s of [-1, 1]) { const b = new THREE.Group(); for (let k = 0; k < 2; k++) box(b, 0.07, 0.3, S - 0.004, mats[(k + (s > 0 ? 0 : 0)) % 2], 0, 0, (k - 0.5) * S, 0.02); shadowAll(b); b.userData.home = V3(RAILX, ROAD + 0.62, s * S); broken.push(b); }
  return { rail: g, broken };
}
// roadside sign «крутой поворот» (easter-egg plate below)
export function makeSign() {
  const g = new THREE.Group(); cyl(g, 0.05, 0.05, 2.6, metal(0xb8bcc2, 0.5), 0, 1.3, 0, 12);
  const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e23a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2, 46); c.lineTo(w - 42, h - 38); c.lineTo(42, h - 38); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(108, 200); c.quadraticCurveTo(108, 150, 140, 145); c.stroke(); c.fillStyle = '#111'; c.beginPath(); c.moveTo(168, 143); c.lineTo(136, 122); c.lineTo(138, 166); c.fill(); });
  const s = new THREE.Shape(); s.moveTo(-0.5, -0.4); s.lineTo(0.5, -0.4); s.lineTo(0, 0.45); s.closePath(); const sg = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); const uv = sg.attributes.uv, p = sg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + 0.5, (p.getY(i) + 0.4) / 0.85);
  const tri = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); tri.position.set(0, 2.55, 0.055); g.add(tri);
  shadowAll(g); g.traverse((o) => { if (o.isMesh) o.material.userData.clip = true; }); return g;
}

// ================= ducks =================
export function makeDuck(baby = false) {
  const g = new THREE.Group(); const body = sm(baby ? 0xffd84a : 0xf6f2e8, { roughness: 0.6 }), headM = sm(baby ? 0xffd84a : 0x2f8a4a, { roughness: 0.5 }), beak = sm(0xff8a1f, { roughness: 0.5 }), dk = sm(0x141414, { roughness: 0.2 }), wing = sm(baby ? 0xf2c030 : 0xc8b8a0, { roughness: 0.6 });
  const S = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, par = g) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); par.add(o); return o; };
  S(0.17, body, 0, 0.17, 0, 0.85, 0.78, 1.25); const tail = S(0.08, body, 0, 0.24, -0.2, 0.7, 0.7, 1.1); tail.rotation.x = 0.7;
  const wings = []; for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 0.135, 0.22, 0.02); g.add(w); S(0.12, wing, s * 0.015, -0.03, -0.03, 0.28, 0.6, 1.1, w); wings.push(w); }
  const head = new THREE.Group(); head.position.set(0, 0.3, 0.14); g.add(head); if (!baby) { S(0.07, headM, 0, 0.02, 0, 0.9, 1.3, 0.9, head); S(0.075, sm(0xffffff), 0, -0.05, -0.005, 0.95, 0.3, 0.95, head); }
  S(0.1, headM, 0, 0.13, 0.02, 1, 1, 1, head); const b1 = S(0.055, beak, 0, 0.115, 0.13, 0.9, 0.32, 1.2, head); const b2 = S(0.05, beak, 0, 0.095, 0.12, 0.85, 0.25, 1.1, head);
  for (const s of [-1, 1]) { S(0.024, sm(0xffffff), s * 0.06, 0.16, 0.088, 1, 1.1, 0.7, head); S(0.014, dk, s * 0.063, 0.162, 0.106, 1, 1.1, 0.7, head); }
  const feet = []; for (const s of [-1, 1]) { const f = new THREE.Group(); f.position.set(s * 0.06, 0.06, 0); g.add(f); S(0.045, beak, 0, -0.05, 0.03, 0.9, 0.3, 1.3, f); feet.push(f); }
  shadowAll(g); g.userData = { head, wings, feet, b2 }; if (baby) g.scale.setScalar(0.62); return g;
}

// ================= emergency hammer: handle along +y from the hand, head at the top pointing to -z =================
export function makeHammer() {
  const g = new THREE.Group(); const red = sm(0xff5a1f, { roughness: 0.45 }), dk = sm(0x22242a, { roughness: 0.7 }), st = metal(0xdfe4ea, 0.2);
  cyl(g, 0.024, 0.028, 0.26, red, 0, 0.07, 0, 14); for (let i = 0; i < 4; i++) cyl(g, 0.03, 0.03, 0.012, dk, 0, -0.03 + i * 0.03, 0, 14);
  const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.09, 8, 14), red); h.rotation.x = Math.PI / 2; h.position.y = 0.215; g.add(h);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.06, 14), st); c.rotation.x = s * Math.PI / 2; c.position.set(0, 0.215, s * 0.105); g.add(c); }
  shadowAll(g); return g;
}
// ribbon lying on the elliptic torso of Char3D (spine space): list of [x, y] → strip of width w, offset off the body
export function torsoRibbon(pts, w, mat, off = 0.016) {
  const n = 40, pos = [], idx = []; const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V3(x, y, 0))); const R = (y) => lerp(0.235, 0.2, clamp((y - 0.02) / 0.62));
  const z = (x, y) => { const r = R(y); const q = Math.sqrt(Math.max(0, 1 - Math.min(1, (x / r) ** 2))); return Math.max(0.0, q * r * 0.72) + off; };
  for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n); const nx = -t.y, ny = t.x; for (const [s, o] of [[-1, 0], [-0.7, 0.006], [0.7, 0.006], [1, 0]]) { const x = p.x + nx * s * w / 2, y = p.y + ny * s * w / 2; pos.push(x, y, z(x, y) + o); }
    if (i < n) for (let k = 0; k < 3; k++) { const a = i * 4 + k; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true;
  m.userData.show = (k) => { m.visible = k > 0.01; g.setDrawRange(0, Math.max(1, Math.round(k * n)) * 18); const q = Math.max(0, Math.round(k * n)); return V3((pos[q * 12] + pos[q * 12 + 9]) / 2, (pos[q * 12 + 1] + pos[q * 12 + 10]) / 2, (pos[q * 12 + 5]) + 0.012); }; return m;
}
// sunken rowing boat with the easter egg on its side
export function makeSunkenBoat() {
  const g = new THREE.Group(); const N = 24, prof = 9, pos = [], idx = [], uv = []; const L = 3.4;
  for (let i = 0; i <= N; i++) { const u = i / N, x = (u - 0.5) * L; const w = 0.62 * Math.pow(Math.sin(Math.PI * clamp(u * 0.86 + 0.14 * (1 - u))), 0.65) + 0.02; for (let j = 0; j <= prof; j++) { const a = -Math.PI / 2 + (j / prof) * Math.PI; pos.push(x, 0.62 - 0.6 * Math.cos(a) ** 0.8 + 0.18 * Math.abs(u - 0.5) ** 2 * 4, Math.sin(a) * w); uv.push(u, j / prof); if (i < N && j < prof) { const k = i * (prof + 1) + j; idx.push(k, k + 1, k + prof + 1, k + 1, k + prof + 2, k + prof + 1); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const t = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#9a6a3c'; c.fillRect(0, 0, w, h); const r = rng(8); for (let y = 0; y < h; y += 52) { c.fillStyle = `rgba(60,34,14,${0.25 + r() * 0.2})`; c.fillRect(0, y, w, 6); } for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(80,140,70,0.35)'; c.beginPath(); c.arc(r() * w, r() * h, 6 + r() * 22, 0, 7); c.fill(); } c.fillStyle = '#fff6dc'; c.font = '800 104px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w * 0.5, h * 0.13, w * 0.62); });
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide })));
  for (const x of [-0.6, 0.5]) box(g, 0.24, 0.05, 1.05, sm(0x7a5230), x, 0.5, 0, 0.02); shadowAll(g); return g;
}
// water arrows (pressure)
export function makeArrow(col = 0x2aa8ff) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.4, emissive: col, emissiveIntensity: 0.25 }); const a = cyl(g, 0.045, 0.045, 0.24, m, 0, 0, 0.2, 16); a.rotation.x = Math.PI / 2; const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 20), m); c.rotation.x = -Math.PI / 2; c.position.z = 0.08; g.add(c); return g; } // tip at the origin, points to -z
