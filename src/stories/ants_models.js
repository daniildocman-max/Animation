// Models for «Два муравейника»: macro world where the plasticine people are ant-sized — giant grass blades, bread crumbs,
// a sugar cube, a bottle cap with water, an apple, pebbles, clover, flowers, a matchbox «ПОДПИШИСЬ»; terrain with a hill;
// cutaway soil front with tunnels from an SDF (dig progress / collapse per element), tunnel back wall, water front + flood plane;
// pine-needle dome; ant outfit for Char3D: beanie with elbowed antennae, colony headband, hoodie (hood, pocket, drawstrings).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, hash, rng, canvasTex } from '../lib.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const sm = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
export const shadowAll = (g, recv = true) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = recv; } }); return g; };
const mk = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ================= terrain =================
export const HX = 16, HH = 4.0, RH = 9.5;             // hill centre x, height, radius (centre z = 0: the cut goes through it)
export const A1 = V3(-1.75, 0, -0.5);                  // colony 1 entrance (meadow)
export const DOME = { x: 16.1, y: HH, r: 1.45, h: 1.35 }; // colony 2 needle dome on the hill top
export const hillH = (x, z) => HH * sstep(1, 0.2, Math.hypot(x - HX, z) / RH);
export const moundH = (x, z) => { const r = Math.hypot(x - A1.x, (z - A1.z) * 1.1); return 0.22 * Math.exp(-Math.pow((r - 0.85) / 0.38, 2)); };
export const groundY = (x, z) => hillH(x, z) + moundH(x, z);
export const domeY = (x, k = 1) => { const u = (x - DOME.x) / DOME.r; return Math.abs(u) < 1 ? DOME.y + DOME.h * k * (1 - u * u) : -99; };
const GLSL_TOP = `
  float sst(float a, float b, float x){ float t = clamp((x-a)/(b-a), 0.0, 1.0); return t*t*(3.0-2.0*t); }
  float hillH(float x, float z){ return ${HH.toFixed(3)} * sst(1.0, 0.2, length(vec2(x - ${HX.toFixed(3)}, z)) / ${RH.toFixed(3)}); }
  float moundH(float x, float z){ float r = length(vec2(x - (${A1.x.toFixed(3)}), (z - (${A1.z.toFixed(3)})) * 1.1)); return 0.22 * exp(-pow((r - 0.85) / 0.38, 2.0)); }
  float domeY(float x){ float u = (x - ${DOME.x.toFixed(3)}) / ${DOME.r.toFixed(3)}; return abs(u) < 1.0 ? ${DOME.y.toFixed(3)} + ${DOME.h.toFixed(3)} * domeK * (1.0 - u*u) : -99.0; }
  float topY(float x){ return max(hillH(x, 0.0) + moundH(x, 0.0), domeY(x)); }
`;
// tunnel elements: capsules [ax, ay, bx, by, r] or ellipses [cx, cy, rx, ry] (type 1)
export const TUN = [
  { t: 0, a: [-1.7, 0.35, -3.3, -0.65], r: 0.72 },   // 0 entrance shaft
  { t: 0, a: [-3.3, -0.65, 0.4, -1.9], r: 0.72 },    // 1 long gallery
  { t: 0, a: [0.4, -1.9, -1.5, -3.0], r: 0.72 },     // 2 switchback down
  { t: 1, a: [-3.1, -2.82, 1.9, 0.9], r: 0.72 },   // 3 storage (stadium: cx, cy, half-w, half-h; r = corner)
  { t: 0, a: [-3.3, -0.65, -5.2, -1.2], r: 0.62 },  // 4
  { t: 1, a: [-6.0, -1.3, 0.85, 0.5], r: 0.48 },    // 5 rest chamber
  { t: 0, a: [12.0, 3.4, 15.0, 2.85], r: 0.7 },    // 6 hill shaft
  { t: 1, a: [16.6, 2.9, 1.7, 0.75], r: 0.55 },     // 7 hill storage
  { t: 0, a: [18.2, 2.5, 18.95, 2.85], r: 0.36 },   // 8
  { t: 1, a: [19.55, 2.88, 0.62, 0.36], r: 0.34 },  // 9 side room
  { t: 0, a: [15.3, 2.2, 14.45, 1.5], r: 0.34 },    // 10 shaft down from the storage
  { t: 1, a: [15.3, 1.45, 0.95, 0.45], r: 0.34 },   // 11 lower room (bedroom)
  { t: 0, a: [16.2, 1.25, 17.0, 1.25], r: 0.3 },    // 12
  { t: 1, a: [17.75, 1.45, 0.8, 0.45], r: 0.34 },   // 13 lower room (pantry)
];
// stadium (rounded box) floor / inside test, for piles and walking
export function stadFloor(e, x) { const [cx, cy, hx, hy] = e.a, rr = e.r; const dx = Math.max(0, Math.abs(x - cx) - (hx - rr)); return cy - (hy - rr) - Math.sqrt(Math.max(0, rr * rr - dx * dx)); }
export function stadSD(e, x, y) { const [cx, cy, hx, hy] = e.a, rr = e.r; const qx = Math.abs(x - cx) - (hx - rr), qy = Math.abs(y - cy) - (hy - rr); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr; }
export const NT = 14;
const GLSL_SDF = `
  uniform vec4 EA[${NT}]; uniform vec4 EB[${NT}];
  float tunSD(vec2 p){ float d = 1e5;
    for (int i = 0; i < ${NT}; i++) { vec4 a = EA[i]; vec4 b = EB[i]; if (b.y <= 0.001) continue; float di;
      if (b.z < 0.5) { vec2 A = a.xy, B = mix(a.xy, a.zw, b.y); vec2 pa = p - A, ba = B - A; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0); di = length(pa - ba * h) - b.x * b.w * min(1.0, b.y * 6.0); }
      else { vec2 r = vec2(a.z * b.y, a.w * b.w); vec2 c = vec2(a.x, a.y - a.w * (1.0 - b.w)); float rr = min(b.x, min(r.x, r.y)); vec2 q = abs(p - c) - (r - vec2(rr)); di = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr; }
      d = min(d, di); }
    return d; }
`;
export function tunnelUniforms() { const EA = [], EB = []; for (let i = 0; i < NT; i++) { EA.push(new THREE.Vector4()); EB.push(new THREE.Vector4(0, 0, 0, 1)); } TUN.forEach((e, i) => { EA[i].set(...e.a); EB[i].set(e.r, 0, e.t, 1); }); return { EA: { value: EA }, EB: { value: EB }, domeK: { value: 1 } }; }
// JS twin of tunSD (for character placement checks)
export function tunFloor(i, x) { const e = TUN[i]; if (e.t === 1) return e.a[1] - e.a[3]; const [ax, ay, bx, by] = e.a; const u = clamp((x - ax) / (bx - ax)); return lerp(ay, by, u) - e.r; }

// ================= textures =================
export function soilTex(seed = 7, base = '#8a5a38', rep = [1, 1]) { return canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.05 + r() * 0.12; g.fillStyle = ['#4a3020', '#b88a60', '#6a4a30', '#a07050'][i % 4]; const s = 2 + r() * 8; g.fillRect(r() * w, r() * h, s, s * (0.5 + r())); } g.globalAlpha = 1;
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rr = 6 + r() * 20; g.fillStyle = ['#8d7a66', '#6f6252', '#a39280', '#5a4a3a'][i % 4]; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; const q = rr * (0.7 + r() * 0.4); k ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.75) : g.moveTo(x + q, y); } g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x - rr * 0.3, y - rr * 0.45, rr * 0.5, rr * 0.18); }
  g.strokeStyle = 'rgba(60,35,18,0.55)'; for (let i = 0; i < 14; i++) { let x = r() * w, y = r() * h; g.lineWidth = 2 + r() * 4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 70; y += 10 + r() * 34; g.lineTo(x, y); } g.stroke(); } }, rep); }
function detailTex() { return canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 5000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(80,80,80,0.22)'; g.fillRect(r() * w, r() * h, 2 + r() * 3, 4 + r() * 7); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(60,60,60,0.12)'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 40, 10 + r() * 20, r() * 3, 0, 7); g.fill(); } }, [1, 1]); }

// ================= terrain surface =================
export function makeTerrain() {
  const W = 110, D = 70, NX = 330, NZ = 140; const g = new THREE.PlaneGeometry(W, D, NX, NZ); g.rotateX(-Math.PI / 2); g.translate(5, 0, -D / 2);
  const p = g.attributes.position, uv = g.attributes.uv; const col = new Float32Array(p.count * 3); const c = new THREE.Color(); const grass = new THREE.Color('#79a845'), grass2 = new THREE.Color('#5f9238'), dirt = new THREE.Color('#9a6a42'), hillC = new THREE.Color('#8aa64a');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const nz = sstep(0, -1.8, z); const n = (Math.sin(x * 0.7 + z * 0.3) * 0.5 + Math.sin(x * 1.7 - z * 1.1) * 0.25) * 0.06 * nz;
    const y = groundY(x, z) + n; p.setY(i, y); uv.setXY(i, x / 3, z / 3);
    c.copy(grass).lerp(grass2, 0.5 + 0.5 * Math.sin(x * 0.4 + z * 0.9) * Math.sin(z * 0.3)); const hk = clamp(hillH(x, z) / HH); c.lerp(hillC, hk * 0.6);
    const md = moundH(x, z) / 0.22; c.lerp(dirt, clamp(md * 1.6)); const rr = Math.hypot(x - A1.x, z - A1.z); if (rr < 0.55) c.lerp(dirt, 1);
    if (Math.hypot(x - DOME.x, z) < DOME.r + 0.35) c.lerp(new THREE.Color('#8a6a3a'), 0.85);
    col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: detailTex(), vertexColors: true, roughness: 0.9 })); m.receiveShadow = true; m.material.map.repeat.set(1, 1);
  // entrance hole (dark disc) of colony 1
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshBasicMaterial({ color: 0x1a0f08 })); hole.rotation.x = -Math.PI / 2; hole.scale.set(1, 0.8, 1); hole.position.set(A1.x - 0.05, groundY(A1.x, A1.z) + 0.02, A1.z - 0.05); m.add(hole);
  return m;
}

// ================= cutaway: soil front, tunnel back wall, water front =================
export function makeCut(U) {
  const X0 = -45, X1 = 55, N = 700;
  const strip = (zz, top) => { const g = new THREE.PlaneGeometry(X1 - X0, 1, N, 1); const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = X0 + (i % (N + 1)) / N * (X1 - X0); const isTop = i <= N; const y = isTop ? top(x) : -10; p.setXYZ(i, x, y, zz); uv.setXY(i, x / 4, y / 4); } g.computeVertexNormals(); return g; };
  const soil = soilTex(7, '#8a5a38'); soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
  const inject = (m, frag) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform float domeK;\n' + GLSL_TOP + GLSL_SDF).replace('#include <map_fragment>', '#include <map_fragment>\n' + frag); }; m.customProgramCacheKey = () => frag.length + 'cut'; return m; };
  // front face (z = 0): tunnels discarded, depth gradient, grass band, dome needles, dark rim around holes
  const front = new THREE.Mesh(strip(0, (x) => Math.max(groundY(x, 0), domeY(x))), inject(new THREE.MeshStandardMaterial({ map: soil, roughness: 0.95 }), `
    float d = tunSD(vWP.xy); if (d < 0.0) discard;
    float top = topY(vWP.x); float hy = hillH(vWP.x, 0.0) + moundH(vWP.x, 0.0); float depth = top - vWP.y;
    diffuseColor.rgb *= mix(1.0, 0.55, smoothstep(0.0, 8.0, depth));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.7, 0.62), smoothstep(-1.5, -6.0, vWP.y) * 0.6);
    if (vWP.y > hy + 0.01) { float st = 0.5 + 0.5 * sin(vWP.x * 40.0 + sin(vWP.y * 13.0) * 3.0); float st2 = 0.5 + 0.5 * sin(vWP.x * 23.0 - vWP.y * 31.0 + sin(vWP.x * 9.0) * 2.0); diffuseColor.rgb = mix(vec3(0.22, 0.11, 0.04), vec3(0.5, 0.28, 0.1), st * st2) * (0.85 + 0.15 * sin(vWP.y * 60.0 + vWP.x * 7.0)); }
    else if (depth < 0.16) diffuseColor.rgb = mix(vec3(0.33, 0.55, 0.2), diffuseColor.rgb, smoothstep(0.1, 0.16, depth));
    diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.0, 0.12, d));`));
  front.receiveShadow = true;
  // back wall of the tunnels (z = -1.05): lighter inside tunnels (tube shading), dark elsewhere (only visible through the holes)
  const back = new THREE.Mesh(strip(-1.05, (x) => Math.max(groundY(x, -1.05) - 0.03, domeY(x) - 0.1)), inject(new THREE.MeshStandardMaterial({ map: soil, roughness: 1 }), `
    float d = tunSD(vWP.xy); float k = d < 0.0 ? 0.55 + 0.45 * smoothstep(0.0, -0.45, d) : 0.32;
    diffuseColor.rgb *= vec3(0.78, 0.66, 0.56) * k;`));
  back.receiveShadow = true;
  // soil walls between the front face and the back wall: slices every 0.035 with the same tunnel SDF — seen from an angle the
  // tunnels are real 3D holes with walls, ceiling and floor (no hollow "groove" without texture)
  const walls = new THREE.Group(); const wm = inject(new THREE.MeshStandardMaterial({ map: soil, roughness: 1 }), `
    float d = tunSD(vWP.xy); if (d < 0.0) discard;
    float depthW = topY(vWP.x) - vWP.y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.32, 0.2), 0.5) * vec3(0.78, 0.66, 0.56) * mix(1.0, 0.7, smoothstep(0.0, 8.0, depthW)) * 0.62;`);
  for (let k = 1; k <= 29; k++) { const zz = -0.035 * k; const m = new THREE.Mesh(strip(zz, (x) => groundY(x, zz) - 0.02), wm); m.receiveShadow = true; walls.add(m); }
  return { front, back, walls, soil };
}
export function makeWaterFront(U) {
  const u = { ...U, wl: { value: -99 }, twl: { value: -99 }, time: { value: 0 }, mud: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vWP; uniform float wl, twl, time, mud, domeK; ${GLSL_TOP} ${GLSL_SDF}
      void main(){ float top = topY(vWP.x); float d = tunSD(vWP.xy);
        float lev = -99.0; if (vWP.y > top && vWP.y < wl) lev = wl; else if (d < 0.0 && vWP.y < twl && vWP.y < top) lev = twl; if (lev < -90.0) discard;
        float dep = lev - vWP.y; vec3 c = mix(vec3(0.42, 0.72, 0.92), vec3(0.12, 0.3, 0.55), smoothstep(0.0, 3.0, dep)); c = mix(c, vec3(0.45, 0.36, 0.24), mud);
        float wave = 0.03 * sin(vWP.x * 3.0 + time * 4.0) + 0.02 * sin(vWP.x * 7.0 - time * 6.0); float edge = smoothstep(0.07, 0.0, abs(dep - wave));
        c = mix(c, vec3(0.92, 0.98, 1.0), edge * 0.85); if (dep < wave) discard;
        float bub = step(0.985, fract(sin(dot(floor(vWP.xy * vec2(9.0, 9.0) + vec2(0.0, -time * 3.0)), vec2(12.9898, 78.233))) * 43758.5453)); c += bub * 0.25;
        gl_FragColor = vec4(c, 0.78); }` });
  const g = new THREE.PlaneGeometry(100, 20, 1, 1); g.translate(5, -6, 0.004); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; return { mesh, u };
}
export function makeFlood() {
  const g = new THREE.PlaneGeometry(100, 70, 60, 40); g.rotateX(-Math.PI / 2); g.translate(5, 0, -35);
  const m = new THREE.MeshStandardMaterial({ color: 0x5a9ac8, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.86, envMapIntensity: 1.4 });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = 2;
  mesh.userData.update = (t, wl, mud) => { mesh.visible = wl > -0.05; mesh.position.y = wl; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.04 * Math.sin(x * 1.3 + t * 3) * Math.sin(z * 1.1 - t * 2.4) * sstep(0, -1, z)); } p.needsUpdate = true; g.computeVertexNormals(); m.color.set(0x5a9ac8).lerp(new THREE.Color(0x8a7454), mud); };
  return mesh;
}

// ================= sky =================
export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color('#4a9ae8') }, mid: { value: new THREE.Color('#9fd0f5') }, bot: { value: new THREE.Color('#eaf6e2') }, storm: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, mid, bot; uniform float storm, time; varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float y = vP.y; vec3 c = y > 0.15 ? mix(mid, top, smoothstep(0.15, 0.7, y)) : mix(bot, mid, smoothstep(-0.05, 0.15, y));
        vec2 q = vP.xz / max(0.12, vP.y + 0.25) * 2.0 + vec2(time * 0.05, 0.0); float cl = n(q) * 0.55 + n(q * 2.3) * 0.3 + n(q * 5.1) * 0.15; float cov = mix(0.62, 0.3, storm);
        float k = smoothstep(cov, cov + 0.18, cl) * smoothstep(-0.02, 0.2, y); vec3 cc = mix(vec3(1.0), vec3(0.32, 0.34, 0.4), storm) * (0.85 + 0.15 * n(q * 3.0));
        c = mix(c, vec3(0.36, 0.4, 0.47), storm * 0.85); c = mix(c, cc, k * 0.9); gl_FragColor = vec4(c, 1.0); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), m); s.renderOrder = -10; return s;
}

// ================= props =================
// irregular lump (crumbs, pebbles): displaced icosphere with vertex colors
function lumpGeo(seed, r = 1, rough = 0.28, detail = 3) { const g = new THREE.IcosahedronGeometry(r, detail); const p = g.attributes.position; const v = V3();
  const f = (x, y, z) => Math.sin(x * 2.1 + seed) * Math.sin(y * 2.7 + seed * 1.7) * Math.sin(z * 2.3 + seed * 0.7) + 0.5 * Math.sin(x * 5.3 - seed) * Math.sin(y * 4.1 + seed) * Math.sin(z * 6.2);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + rough * f(v.x * 1.5, v.y * 1.5, v.z * 1.5); // flat broken face on one side
    let x = v.x * k, y = v.y * k * 0.78, z = v.z * k; if (x > 0.55) x = 0.55 + (x - 0.55) * 0.25; p.setXYZ(i, x * r, y * r, z * r); }
  g.computeVertexNormals(); return g; }
export function crumbGeo(seed) { const g = lumpGeo(seed, 1, 0.3, 3); const p = g.attributes.position, nrm = g.attributes.normal; const col = new Float32Array(p.count * 3); const crust = new THREE.Color('#c27a32'), crumb = new THREE.Color('#f2d79c'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); const inside = x > 0.5 ? 1 : 0; c.copy(crust).lerp(crumb, inside * 0.9 + 0.1 * Math.sin(i)); if (!inside) c.offsetHSL(0, 0, (hash(i) - 0.5) * 0.08); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; }
export const crumbBump = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#909090'; g.fillRect(0, 0, w, h); const r = rng(11); for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, rr = 2 + r() * 9; g.fillStyle = 'rgba(30,30,30,0.7)'; g.beginPath(); g.ellipse(x, y, rr, rr * 0.8, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(220,220,220,0.4)'; g.beginPath(); g.arc(x - rr * 0.3, y - rr * 0.3, rr * 0.4, 0, 7); g.fill(); } }, [2, 2], false);
export function makeCrumbMat() { return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, bumpMap: crumbBump(), bumpScale: 3 }); }
export function makeCrumb(seed, s = 0.4, mat) { const m = new THREE.Mesh(crumbGeo(seed), mat); m.scale.setScalar(s); m.castShadow = true; m.receiveShadow = true; return m; }
export function makePebble(seed, s = 1) { const g = lumpGeo(seed + 30, 1, 0.18, 3); const m = new THREE.Mesh(g, sm(new THREE.Color().setHSL(0.08, 0.06, 0.45 + hash(seed) * 0.2), { roughness: 0.8 })); m.scale.set(s, s * 0.7, s * 0.9); m.castShadow = true; m.receiveShadow = true; return m; }
export function makeSugar(s = 2.2) { const T = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 700; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(170,175,185,0.35)'; const q = 4 + r() * 10; g.fillRect(r() * w, r() * h, q, q); } });
  const m = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 4, s * 0.08), new THREE.MeshStandardMaterial({ map: T, roughness: 0.35, bumpMap: T, bumpScale: 2 })); m.castShadow = true; m.receiveShadow = true; return m; }
export function makeCap(R = 2.0, H = 0.95) { const g = new THREE.Group(); const red = new THREE.MeshStandardMaterial({ color: 0xd8342a, roughness: 0.3, metalness: 0.55 });
  const N = 60; const sh = new THREE.Shape(); for (let i = 0; i <= N * 2; i++) { const a = i / (N * 2) * Math.PI * 2; const rr = R * (i % 2 ? 1.0 : 1.04); sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const hole = new THREE.Path(); hole.absarc(0, 0, R - 0.12, 0, Math.PI * 2, true); sh.holes.push(hole);
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 4 }), red); wall.rotation.x = -Math.PI / 2; g.add(wall);
  const bottom = mk(new THREE.CylinderGeometry(R - 0.05, R - 0.05, 0.08, 48), new THREE.MeshStandardMaterial({ color: 0xe0e0e4, metalness: 0.6, roughness: 0.3 }), g, 0, 0.04, 0);
  const water = mk(new THREE.CylinderGeometry(R - 0.13, R - 0.13, 0.04, 48), new THREE.MeshStandardMaterial({ color: 0x6ab4e8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.8 }), g, 0, H * 0.78, 0); water.castShadow = false;
  g.userData.water = water; return shadowAll(g); }
export function makeApple(R = 4) { const g = new THREE.Group(); const T = canvasTex(512, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e8c040'); gr.addColorStop(0.35, '#d83a24'); gr.addColorStop(1, '#a8201a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 400; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,220,120,0.25)' : 'rgba(120,10,10,0.2)'; c.fillRect(r() * w, r() * h, 2, 10 + r() * 30); } });
  const geo = new THREE.SphereGeometry(R, 48, 32); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / R; const k = 1 - 0.18 * Math.exp(-Math.pow((y - 1) * 3, 2)) - 0.12 * Math.exp(-Math.pow((y + 1) * 3, 2)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * (1 - 0.1 * (Math.abs(y) > 0.9 ? 1 : 0)), p.getZ(i) * k); } geo.computeVertexNormals();
  mk(geo, new THREE.MeshStandardMaterial({ map: T, roughness: 0.35 }), g, 0, R * 0.95, 0); const st = mk(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 10), sm(0x5a3a1a), g, 0.2, R * 1.95, 0); st.rotation.z = -0.3;
  const lf = makeLeaf(1.6, 0x5aa83a); lf.position.set(0.7, R * 2.05, 0.1); lf.rotation.set(0.3, 0.4, -0.6); g.add(lf); return shadowAll(g); }
// leaf: pointed ellipse with a midrib, bent along its width
export function makeLeaf(L = 2, color = 0x5aa83a, bend = 0.25) { const sh = new THREE.Shape(); const N = 24; for (let i = 0; i <= N; i++) { const u = i / N; const x = (u - 0.5) * L, w = Math.sin(Math.PI * u) * Math.pow(1 - u * 0.35, 1) * L * 0.27; i ? sh.lineTo(x, w) : sh.moveTo(x, w); } for (let i = N; i >= 0; i--) { const u = i / N; sh.lineTo((u - 0.5) * L, -Math.sin(Math.PI * u) * Math.pow(1 - u * 0.35, 1) * L * 0.27); }
  const g = new THREE.ShapeGeometry(sh, 6); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, bend * (z * z) / (L * 0.27) * 2 - 0.05 * Math.pow(x / L * 2, 2)); } g.computeVertexNormals();
  const T = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(40,70,20,0.35)'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); c.lineWidth = 2; for (let i = 1; i < 9; i++) { const x = i * w / 9; c.beginPath(); c.moveTo(x - 20, h / 2); c.lineTo(x + 10, h * 0.1); c.moveTo(x - 20, h / 2); c.lineTo(x + 10, h * 0.9); c.stroke(); } });
  const uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / L + 0.5, p.getZ(i) / (L * 0.54) + 0.5);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, map: T, roughness: 0.55, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; return m; }
export function makeMatchbox() { const g = new THREE.Group(); const lab = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#2a5ad8'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd21f'; c.fillRect(30, 30, w - 60, h - 60); c.fillStyle = '#2a5ad8'; c.fillRect(50, 50, w - 100, h - 100);
    c.fillStyle = '#ffffff'; c.font = '800 150px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, h * 0.42); c.font = '800 70px Mont, sans-serif'; c.fillStyle = '#ffd21f'; c.fillText('СПИЧКИ  ★  60 ШТ', w / 2, h * 0.75);
    c.save(); c.translate(150, 250); c.rotate(-0.5); c.fillStyle = '#f0d8a8'; c.fillRect(-10, -110, 20, 200); c.fillStyle = '#d8302a'; c.beginPath(); c.ellipse(0, -120, 22, 32, 0, 0, 7); c.fill(); c.restore(); });
  const side = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#6a4a2a'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 3000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(30,20,10,0.5)' : 'rgba(150,110,70,0.4)'; c.fillRect(r() * w, r() * h, 2, 2); } });
  const plain = new THREE.MeshStandardMaterial({ color: 0x2a5ad8, roughness: 0.7 }), sideM = new THREE.MeshStandardMaterial({ map: side, roughness: 0.95 }), labM = new THREE.MeshStandardMaterial({ map: lab, roughness: 0.6 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(9, 2.6, 5.6), [sideM, sideM, plain, plain, labM, plain]); b.position.y = 1.3; g.add(b);
  // a few giant matches sticking out
  for (let i = 0; i < 3; i++) { const m = new THREE.Group(); mk(new THREE.BoxGeometry(0.35, 0.35, 6), sm(0xf0d8a8), m, 0, 0, 0); mk(new THREE.SphereGeometry(0.42, 16, 12), sm(0xd8302a, { roughness: 0.5 }), m, 0, 0, 3.1).scale.set(1, 1, 1.4); m.position.set(-1 + i * 0.7, 2.7 + i * 0.3, 1.8 + i * 0.5); m.rotation.set(0.25, 0.4 + i * 0.25, 0); g.add(m); }
  return shadowAll(g); }
export function makeFlower(h = 14, petal = 0xffffff, center = 0xf2c21f) { const g = new THREE.Group(); const stemC = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.4, h * 0.4, 0.2), V3(-0.2, h * 0.8, 0), V3(0.2, h, 0.3)]);
  mk(new THREE.TubeGeometry(stemC, 24, 0.22, 10), sm(0x4a8a30), g); const head = new THREE.Group(); head.position.copy(stemC.getPoint(1)); head.rotation.x = 0.5; g.add(head);
  mk(new THREE.SphereGeometry(1.0, 24, 12), sm(center, { roughness: 0.9 }), head, 0, 0.3, 0).scale.set(1, 0.45, 1);
  const pg = new THREE.SphereGeometry(1, 16, 8); pg.scale(0.55, 0.12, 1.9); pg.translate(0, 0, 2.2); for (let i = 0; i < 16; i++) { const pm = mk(pg, sm(petal, { roughness: 0.6 }), head, 0, 0.15, 0); pm.rotation.y = i / 16 * Math.PI * 2; pm.rotation.x = -0.1; }
  return g; }
export function makeClover(s = 1) { const g = new THREE.Group(); const stem = mk(new THREE.CylinderGeometry(0.08 * s, 0.1 * s, 4 * s, 8), sm(0x5a9a3a), g, 0, 2 * s, 0);
  for (let i = 0; i < 3; i++) { const lf = makeLeaf(2.2 * s, 0x4f9a36, 0.1); lf.geometry = lf.geometry.clone(); const h = new THREE.Group(); h.position.y = 4 * s; h.rotation.y = i * 2.094; lf.position.x = 1.0 * s; lf.rotation.z = 0.25; h.add(lf); g.add(h); } return g; }
// giant grass blades (instanced, wind sway in the vertex shader)
export function makeBlades(spots, U) { const g = new THREE.PlaneGeometry(1, 1, 1, 10); g.translate(0, 0.5, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i); const w = 0.5 * Math.pow(1 - v, 0.7) + 0.02; p.setX(i, p.getX(i) * w * 2); p.setZ(i, v * v * 0.35); } g.computeVertexNormals();
  const T = canvasTex(128, 512, (c, w, h) => { const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#3a6a24'); gr.addColorStop(0.5, '#6aa63e'); gr.addColorStop(1, '#9ac85a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(30,60,15,0.35)'; c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2; for (const x of [w * 0.3, w * 0.7]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } });
  const m = new THREE.MeshStandardMaterial({ map: T, side: THREE.DoubleSide, roughness: 0.55 });
  m.onBeforeCompile = (s) => { s.uniforms.time = U.time; s.uniforms.wind = U.wind; s.vertexShader = 'uniform float time; uniform float wind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float ph = ip.x * 0.37 + ip.z * 0.21; float v = position.y; transformed.x += sin(time * 1.3 + ph) * 0.06 * v * v * wind; transformed.z += (sin(time * 0.9 + ph * 1.3) * 0.04 + 0.03) * v * v * wind;`); };
  const im = new THREE.InstancedMesh(g, m, spots.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  spots.forEach(([x, z, h, w, ry, tilt], i) => { q.setFromEuler(new THREE.Euler(tilt, ry, tilt * 0.5)); m4.compose(V3(x, groundY(x, z) - 0.1, z), q, V3(w, h, h * 0.6)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.24 + hash(i) * 0.05, 0.5, 0.55 + hash(i * 3) * 0.15)); });
  im.castShadow = true; im.receiveShadow = true; return im; }
export function makeTufts(spots) { const g = new THREE.ConeGeometry(0.03, 1, 3); g.scale(1, 1, 0.35); g.translate(0, 0.5, 0); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i); p.setZ(i, p.getZ(i) + v * v * 0.18); } g.computeVertexNormals(); } const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.85 }), spots.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); const r = rng(5);
  spots.forEach(([x, z, h], i) => { q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6)); m4.compose(V3(x, groundY(x, z) - 0.02, z), q, V3(1 + r(), h, 1 + r())); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.23 + r() * 0.06, 0.5, 0.36 + r() * 0.16)); });
  im.receiveShadow = true; return im; }
// pine-needle dome (back half; the front cut is drawn by the soil front shader)
export function makeDome() { const g = new THREE.Group(); const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new THREE.Vector2(DOME.r * u, DOME.h * (1 - u * u))); } pts.reverse();
  const T = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#8a5a2a'; c.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 1400; i++) { c.strokeStyle = ['#c08040', '#6a4018', '#a8702e', '#d89a50'][i % 4]; c.lineWidth = 3 + r() * 3; const x = r() * w, y = r() * h, a = r() * 6.28, l = 20 + r() * 50; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }, [3, 2]);
  const shell = mk(new THREE.LatheGeometry(pts, 48, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ map: T, roughness: 0.9, side: THREE.DoubleSide }), g); shell.castShadow = false;
  // needles/twigs sticking out
  const ng = new THREE.CylinderGeometry(0.03, 0.03, 1, 5); ng.translate(0, 0.5, 0); const im = new THREE.InstancedMesh(ng, sm(0xa86a30, { roughness: 0.8 }), 260); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); const r = rng(21);
  for (let i = 0; i < 260; i++) { const u = Math.sqrt(r()) * 0.98, a = Math.PI / 2 + r() * Math.PI; const rad = DOME.r * u; const y = DOME.h * (1 - u * u); const n = V3(Math.sin(a) * 2 * u * DOME.h / DOME.r, 1, Math.cos(a) * 2 * u * DOME.h / DOME.r).normalize();
    q.setFromUnitVectors(V3(0, 1, 0), V3(n.x + (r() - 0.5) * 2.2, n.y * 0.3, n.z + (r() - 0.5) * 2.2).normalize()); m4.compose(V3(Math.sin(a) * rad, y - 0.05, Math.cos(a) * rad), q, V3(1, 0.4 + r() * 0.5, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.07 + r() * 0.03, 0.55, 0.3 + r() * 0.2)); }
  im.castShadow = true; g.add(im); g.position.set(DOME.x, DOME.y, 0); g.userData.needles = im; return g; }
// a dew drop (drink) with a straw
export function makeDrink() { const g = new THREE.Group(); mk(new THREE.SphereGeometry(0.16, 24, 16), new THREE.MeshStandardMaterial({ color: 0x8ad0ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 }), g); const st = mk(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), sm(0xff5a8a), g, 0.05, 0.18, 0); st.rotation.z = -0.35; return g; }
export function makeShades() { const g = new THREE.Group(); const M = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.15, metalness: 0.5 }); for (const s of [-1, 1]) mk(new RoundedBoxGeometry(0.2, 0.12, 0.03, 3, 0.03), M, g, s * 0.12, 0, 0); mk(new THREE.BoxGeometry(0.06, 0.02, 0.02), M, g, 0, 0.03, 0); return g; }

// ================= ant outfit for Char3D =================
export function antOutfit(ch, { hoodie, band, cap }) {
  const lp = (c, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...e }); const H = new THREE.Group(); ch.head.add(H); H.position.y = 0.3; // skull centre
  ch.hair.visible = false;
  // beanie (skullcap) + ribbed rim
  const capM = lp(cap); const bean = mk(new THREE.SphereGeometry(0.322, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.3), capM, H); bean.scale.set(1.02, 1.08, 1.0); bean.rotation.x = -0.32;
  // headband (colony colour) around the forehead + knot tails at the back
  const bandM = lp(band, { roughness: 0.55 }); const tor = mk(new THREE.TorusGeometry(0.262, 0.045, 12, 48), bandM, H, 0, 0.165, -0.012); tor.rotation.x = Math.PI / 2 - 0.32; tor.scale.set(1.05, 1.0, 1.0);
  for (const s of [-1, 1]) { const tl = mk(new RoundedBoxGeometry(0.06, 0.2, 0.025, 2, 0.01), bandM, H, s * 0.05, 0.03, -0.32); tl.rotation.set(0.5, 0, s * 0.35); }
  // elbowed antennae with ball tips
  const antM = lp(cap, { roughness: 0.5 }); const ants = [];
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.1, 0.27, 0.06); H.add(a); const c1 = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(s * 0.03, 0.16, -0.02), V3(s * 0.07, 0.3, 0.0)]); mk(new THREE.TubeGeometry(c1, 10, 0.022, 8), antM, a);
    const b = new THREE.Group(); b.position.set(s * 0.07, 0.3, 0); a.add(b); mk(new THREE.SphereGeometry(0.03, 10, 8), antM, b); const c2 = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(s * 0.07, 0.06, 0.08), V3(s * 0.14, 0.05, 0.18)]); mk(new THREE.TubeGeometry(c2, 10, 0.018, 8), antM, b);
    mk(new THREE.SphereGeometry(0.045, 14, 10), lp(band, { roughness: 0.4 }), b, s * 0.14, 0.05, 0.18); ants.push([a, b, s]); }
  ch.userData.antennae = ants; ch.userData.capGroup = H;
  // hoodie: hood folded on the back, kangaroo pocket, drawstrings, ribbed cuffs and hem
  const hM = ch.M.coat; const dark = lp(new THREE.Color(hoodie).multiplyScalar(0.72));
  const hood = mk(new THREE.TorusGeometry(0.17, 0.075, 12, 30, Math.PI * 1.25), hM, ch.spine, 0, 0.66, -0.07); hood.rotation.set(Math.PI / 2 + 0.35, 0, Math.PI * 0.62 + Math.PI); hood.scale.set(1.15, 1, 1);
  const hb = mk(new THREE.SphereGeometry(0.17, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hM, ch.spine, 0, 0.55, -0.15); hb.rotation.x = -2.2; hb.scale.set(1.05, 0.7, 0.7);
  const pk = mk(new RoundedBoxGeometry(0.26, 0.13, 0.03, 2, 0.012), dark, ch.spine, 0, 0.17, 0.163); pk.rotation.x = -0.06;
  for (const s of [-1, 1]) { const dsg = mk(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), lp('#f2efe6'), ch.spine, s * 0.045, 0.56, 0.155); dsg.rotation.x = -0.12; mk(new THREE.SphereGeometry(0.014, 8, 6), lp('#f2efe6'), ch.spine, s * 0.045, 0.48, 0.162); }
  mk(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 28), dark, ch.hips, 0, 0.07, 0).scale.z = 0.75;
  ch.elbows.forEach((el) => { mk(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 16), dark, el, 0, -0.27, 0); });
  return { bean, tor, hood };
}
// antenna wiggle: call per frame (k = excitement)
export function wiggleAntennae(ch, t, k = 1, ph = 0) { for (const [a, b, s] of ch.userData.antennae || []) { a.rotation.set(Math.sin(t * 3.1 + ph + s) * 0.08 * k - 0.05, 0, s * (0.12 + Math.sin(t * 2.3 + ph) * 0.08 * k)); b.rotation.set(Math.sin(t * 4.3 + ph * 1.3 + s * 2) * 0.25 * k, 0, Math.sin(t * 3.7 + ph) * 0.15 * k); } }
