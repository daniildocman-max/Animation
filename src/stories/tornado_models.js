// Models for «Спасение от торнадо»: shader tornado (funnel layers + debris + dust), city props (trees, houses, cars, kiosk,
// bus stop, lamps, bins), metro pavilion with the «М» sign, escalator, station props, phone, ice cream, cap, rainbow.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, hash, rng, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ================= TORNADO =================
export const TOR = { H: 92, r0: 4.2 };
const NOISE = `
  float h3(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i+vec3(0,0,0)),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }
  float fbm3(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a*n3(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= 0.5; } return s; }`;
// radius profile (h in 0..1)
const PROF = `float prof(float h){ return ${TOR.r0.toFixed(2)} + 5.0*h + 30.0*pow(h, 2.4); }`;
export function makeTornado() {
  const g = new THREE.Group();
  const U = { time: { value: 0 }, alpha: { value: 1 }, bend: { value: 1 }, fogCol: { value: new THREE.Color(0x7a7a78) }, haze: { value: 0 }, light: { value: 1 } };
  const layers = [
    { rs: 0.78, op: 1.0, spd: 1.6, c0: 0x3a3632, c1: 0x8a8278, ro: 3 },
    { rs: 1.0, op: 0.85, spd: 1.15, c0: 0x4a4640, c1: 0xa09888, ro: 4 },
    { rs: 1.3, op: 0.45, spd: 0.8, c0: 0x5a5650, c1: 0xb8b0a4, ro: 5 },
    { rs: 1.75, op: 0.2, spd: 0.55, c0: 0x6a6660, c1: 0xc8c0b4, ro: 6 },
  ];
  for (const L of layers) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 72, 90, true); geo.translate(0, 0.5, 0);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { ...U, rs: { value: L.rs }, op: { value: L.op }, spd: { value: L.spd }, c0: { value: new THREE.Color(L.c0) }, c1: { value: new THREE.Color(L.c1) } },
      vertexShader: `uniform float time, rs, bend; varying vec3 vW, vN, vL; varying float vH, vA; ${PROF}
        vec2 ctr(float h){ return vec2(sin(h*2.6 + time*0.55)*3.5 + sin(h*5.0 - time*0.9)*1.2, cos(h*2.1 + time*0.4)*2.0) * bend * h; }
        void main(){ float h = position.y; float a = atan(position.z, position.x); float r = prof(h) * rs * (1.0 + 0.05*sin(a*3.0 + h*14.0 - time*5.0));
          vec2 c = ctr(h); vec3 p = vec3(c.x + cos(a)*r, h*${TOR.H.toFixed(1)}, c.y + sin(a)*r);
          vH = h; vA = a; vL = vec3(cos(a), h, sin(a));
          float dr = (prof(min(h+0.01,1.0)) - prof(h))*rs/(0.01*${TOR.H.toFixed(1)}); vN = normalize(mat3(modelMatrix) * vec3(cos(a), -dr, sin(a)));
          vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float time, alpha, op, spd, haze, light; uniform vec3 c0, c1, fogCol; varying vec3 vW, vN, vL; varying float vH, vA; ${NOISE}
        void main(){ float h = vH; float a = vA + time*spd*(1.5 - 0.7*h);
          vec3 q = vec3(cos(a)*1.6, h*9.0 - time*0.9, sin(a)*1.6);
          float n = fbm3(q*vec3(1.0,1.0,1.0) + vec3(0.0, sin(a*2.0)*0.6, 0.0));
          float streak = 0.5 + 0.5*sin(a*7.0 + h*40.0 - time*3.0 + n*5.0);
          vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN); float f = abs(dot(N, V));
          float lam = 0.55 + 0.45*max(dot(N, normalize(vec3(-0.5, 0.5, 0.7))), 0.0);
          vec3 col = mix(c0, c1, clamp(n*1.25 - 0.15 + streak*0.15, 0.0, 1.0)) * lam * light;
          col = mix(col, vec3(0.48,0.38,0.28)*light, smoothstep(0.18, 0.0, h)*0.55);
          float al = op * alpha * smoothstep(0.05, 0.45, f) * (0.65 + 0.55*n);
          al *= smoothstep(0.0, 0.025, h) * (1.0 - smoothstep(0.82, 1.0, h));
          col = mix(col, fogCol, haze);
          gl_FragColor = vec4(col, clamp(al, 0.0, 1.0)); }` });
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 20 - L.ro; m.frustumCulled = false; g.add(m);
  }
  g.userData.U = U; g.userData.layerMats = g.children.map((m) => m.material);
  return g;
}
export const torRadius = (h) => TOR.r0 + 5 * h + 30 * Math.pow(h, 2.4);

// ================= TEXTURES =================
let _leaf, _bark;
export function leafBump() {
  return _leaf || (_leaf = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 700; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(r() * w, r() * h, 4 + r() * 6, 2 + r() * 3, r() * 3, 0, 7); c.fill(); } }, [2, 2], false));
}
export function barkTex() {
  return _bark || (_bark = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#6a4a30'; c.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 80; i++) { const x = r() * w; c.strokeStyle = r() > 0.5 ? 'rgba(40,25,12,0.6)' : 'rgba(140,100,70,0.4)'; c.lineWidth = 2 + r() * 4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 20, h); c.stroke(); } }, [1, 2]));
}

// ================= TREES =================
// round plasticine-ish tree; pivot at the root; userData.crown bends with the wind
export function makeTree(h = 4.5, seed = 1, col = 0x4f9a3a) {
  const g = new THREE.Group(); const r = rng(seed); const bm = new THREE.MeshStandardMaterial({ map: barkTex(), roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * h / 4, 0.17 * h / 4, h * 0.6, 12), bm); trunk.position.y = h * 0.3; g.add(trunk);
  const crown = new THREE.Group(); crown.position.y = h * 0.52; g.add(crown);
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * h / 4, 0.06 * h / 4, h * 0.3, 8), bm); b.position.set((k - 1) * 0.25 * h / 4, h * 0.1, 0); b.rotation.z = (1 - k) * 0.6; crown.add(b); }
  const lm = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.08), roughness: 0.75, bumpMap: leafBump(), bumpScale: 3 });
  const n = 5 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) { const s = h * (0.17 + r() * 0.1); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 3), lm); const a = k / n * 6.283; b.position.set(Math.cos(a) * h * 0.17 * r(), h * (0.15 + r() * 0.28), Math.sin(a) * h * 0.15 * r()); b.scale.set(1, 0.85 + r() * 0.2, 1); crown.add(b); }
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(h * 0.24, 3), lm); top.position.y = h * 0.38; crown.add(top);
  // roots (visible when ripped out)
  const roots = new THREE.Group(); const rm = sm(0x4a3220, { roughness: 1 }); for (let k = 0; k < 5; k++) { const rt = new THREE.Mesh(new THREE.ConeGeometry(0.06 * h / 4, h * 0.22, 6), rm); rt.rotation.z = Math.PI - 0.6 * Math.cos(k * 1.26); rt.rotation.x = 0.6 * Math.sin(k * 1.26); rt.position.y = -h * 0.06; roots.add(rt); }
  const clod = new THREE.Mesh(new THREE.IcosahedronGeometry(h * 0.09, 1), sm(0x5a4028, { roughness: 1, flatShading: true })); clod.scale.y = 0.6; roots.add(clod); roots.visible = false; g.add(roots);
  shadowAll(g); g.userData = { crown, roots, h }; return g;
}

// ================= HOUSES =================
export function makeHouse(w, d, hW, wallCol, roofCol, seed = 1, floors = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const wallT = canvasTex(512, 512, (c, W, H) => { c.fillStyle = wallCol; c.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.05})`; c.fillRect(r() * W, r() * H, 2 + r() * 10, 2 + r() * 6); } c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, H - 30, W, 30); }, [1, 1]);
  const wm = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.85 });
  box(g, w, hW, d, wm, 0, hW / 2, 0); box(g, w + 0.15, 0.35, d + 0.15, sm(0x8a8478), 0, 0.17, 0);
  const sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.35, 0); sh.lineTo(0, d * 0.38); sh.lineTo(d / 2 + 0.35, 0); sh.closePath(); const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 0.5, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.5) / 2); rg.rotateY(Math.PI / 2);
  const shT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = roofCol; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 24) for (let x = -(y % 48); x < W; x += 32) { c.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.12})`; c.fillRect(x, y, 30, 22); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, y + 21, 32, 3); } }, [w / 2, d / 2]);
  const roof = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: shT, roughness: 0.85 })); roof.position.y = hW; g.add(roof);
  box(g, 0.5, 1.1, 0.5, sm(0x8a4a3a), w * 0.28, hW + d * 0.28, -d * 0.12);
  const winM = new THREE.MeshStandardMaterial({ color: 0x8ab8e8, roughness: 0.1, metalness: 0.3, emissive: 0x1a2a40, emissiveIntensity: 0.4 }); const frM = sm(0xf4f0e8);
  const nW = Math.max(2, Math.floor(w / 2.2));
  for (let f = 0; f < floors; f++) for (let i = 0; i < nW; i++) { const x = -w / 2 + (i + 0.5) * w / nW; const y = (f + 0.55) * hW / floors; if (f === 0 && Math.abs(x) < 0.7) continue;
    box(g, 0.95, 1.05, 0.08, frM, x, y, d / 2 + 0.02); box(g, 0.8, 0.9, 0.06, winM, x, y, d / 2 + 0.05); box(g, 0.05, 0.9, 0.08, frM, x, y, d / 2 + 0.07); box(g, 1.1, 0.08, 0.2, frM, x, y - 0.55, d / 2 + 0.1); }
  box(g, 1.0, 2.0, 0.08, frM, 0, 1.0, d / 2 + 0.02); box(g, 0.86, 1.9, 0.08, sm([0x2f5a7a, 0x7a2f2a, 0x3a6a3a][seed % 3]), 0, 0.97, d / 2 + 0.05);
  shadowAll(g); return g;
}
// simple apartment block (far background)
export function makeBlock(w, h, d, col, seed) {
  const g = new THREE.Group(); const r = rng(seed);
  const t = canvasTex(256, 512, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); const nx = 6, ny = 12; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { c.fillStyle = r() > 0.75 ? '#e8d8a0' : '#3a4a5a'; c.fillRect(12 + i * (W - 24) / nx, 14 + j * (H - 28) / ny, (W - 24) / nx - 14, (H - 28) / ny - 16); } });
  box(g, w, h, d, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), 0, h / 2, 0); return g;
}

// ================= CARS =================
export function makeCar(col = 0xd83a2a, seed = 1) {
  const g = new THREE.Group(); const pm = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1e2a38, roughness: 0.1, metalness: 0.5 }), dark = sm(0x1a1a1a, { roughness: 0.9 }), chrome = metal(0xd0d4d8, 0.25);
  box(g, 3.6, 0.62, 1.7, pm, 0, 0.62, 0, 0.22); const cab = box(g, 2.0, 0.6, 1.5, pm, -0.15, 1.18, 0, 0.2);
  box(g, 1.85, 0.48, 1.53, glass, -0.15, 1.2, 0, 0.14); box(g, 0.06, 0.48, 1.54, pm, -0.12, 1.2, 0);
  for (const x of [-1.15, 1.15]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 20), dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.33, s * 0.78); g.add(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.25, 14), chrome); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); g.add(hub); }
  for (const s of [-1, 1]) { box(g, 0.05, 0.14, 0.3, new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xfff0c0, emissiveIntensity: 0.3 }), 1.79, 0.72, s * 0.58); box(g, 0.05, 0.12, 0.28, sm(0xc81a1a), -1.79, 0.74, s * 0.6); }
  box(g, 0.1, 0.12, 1.72, chrome, 1.8, 0.42, 0); box(g, 0.1, 0.12, 1.72, chrome, -1.8, 0.42, 0);
  shadowAll(g); return g;
}

// ================= STREET PROPS =================
export function makeLamp() {
  const g = new THREE.Group(); const m = metal(0x3a4048, 0.5); cyl(g, 0.06, 0.09, 4.2, m, 0, 2.1, 0, 10); const arm = box(g, 0.08, 0.08, 0.9, m, 0, 4.15, 0.4);
  const hd = box(g, 0.35, 0.12, 0.5, m, 0, 4.08, 0.85, 0.04); const bulb = box(g, 0.28, 0.04, 0.4, new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe8b0, emissiveIntensity: 0.4 }), 0, 4.01, 0.85);
  shadowAll(g); g.userData.bulb = bulb; return g;
}
export function makeBin() {
  const g = new THREE.Group(); const m = sm(0x2a6a3a, { roughness: 0.6 }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.8, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a6a3a, roughness: 0.6, side: THREE.DoubleSide })); b.position.y = 0.4; g.add(b);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), m); bt.rotation.x = -Math.PI / 2; bt.position.y = 0.02; g.add(bt);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 20), metal(0x9aa0a8)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.8; g.add(rim);
  const trash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), sm(0xd8d0b0, { flatShading: true })); trash.position.y = 0.72; trash.scale.y = 0.5; g.add(trash);
  shadowAll(g); return g;
}
export function makeBench(col = 0x9a6a3a) {
  const g = new THREE.Group(); const w = sm(col, { roughness: 0.7 }), m = metal(0x2a2a2e, 0.5);
  for (let i = 0; i < 3; i++) box(g, 1.6, 0.05, 0.12, w, 0, 0.46, -0.13 + i * 0.13, 0.015);
  for (let i = 0; i < 2; i++) { const b = box(g, 1.6, 0.11, 0.04, w, 0, 0.66 + i * 0.16, -0.25, 0.015); b.rotation.x = -0.12; }
  for (const x of [-0.65, 0.65]) { box(g, 0.05, 0.46, 0.4, m, x, 0.23, -0.03); box(g, 0.05, 0.45, 0.04, m, x, 0.7, -0.27); }
  shadowAll(g); return g;
}
export function makeKiosk() {
  const g = new THREE.Group(); const wall = sm(0xf2e6c8), red = sm(0xd8302a), glass = new THREE.MeshStandardMaterial({ color: 0x9ac8e8, roughness: 0.1, metalness: 0.4, emissive: 0x2a3a4a, emissiveIntensity: 0.5 });
  box(g, 2.2, 2.3, 1.7, wall, 0, 1.15, 0, 0.05); box(g, 1.7, 0.9, 0.05, glass, 0, 1.45, 0.86); box(g, 2.5, 0.12, 2.0, red, 0, 2.36, 0.1, 0.04);
  const aw = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.7), new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#d8302a'; c.fillRect(i * w / 8, 0, w / 8 + 1, h); } }), roughness: 0.8 })); aw.position.set(0, 2.05, 1.15); aw.rotation.x = 0.35; g.add(aw);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.38), new THREE.MeshStandardMaterial({ map: canvasTex(512, 102, (c, w, h) => { c.fillStyle = '#2a4a8a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd21f'; c.font = '800 64px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('КОФЕ', w / 2, h / 2 + 4); }), roughness: 0.6 })); sign.position.set(0, 2.62, 0.62); g.add(sign);
  const post = box(g, 0.05, 0.3, 0.05, metal(0x555555), 0, 2.45, 0.6);
  box(g, 1.9, 0.08, 0.35, sm(0x8a5a32), 0, 0.98, 1.0);
  shadowAll(g); return g;
}
export function makeBusStop() {
  const g = new THREE.Group(); const m = metal(0x4a6a8a, 0.4), glass = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 });
  for (const x of [-1.5, 1.5]) for (const z of [-0.6, 0.5]) box(g, 0.07, 2.4, 0.07, m, x, 1.2, z);
  box(g, 3.3, 0.1, 1.5, m, 0, 2.42, -0.05, 0.03); box(g, 3.0, 1.9, 0.03, glass, 0, 1.25, -0.6); box(g, 0.03, 1.9, 1.0, glass, -1.5, 1.25, -0.08);
  box(g, 2.4, 0.06, 0.4, sm(0x8a5a32), 0, 0.5, -0.38); for (const x of [-1.0, 1.0]) box(g, 0.06, 0.5, 0.06, m, x, 0.25, -0.38);
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.5), new THREE.MeshStandardMaterial({ map: canvasTex(200, 300, (c, w, h) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = '800 38px Mont'; c.textAlign = 'center'; c.fillText('ПОДПИ-', w / 2, 120); c.fillText('ШИСЬ!', w / 2, 165); c.fillStyle = '#e8302a'; c.beginPath(); c.arc(w / 2, 225, 30, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2 - 10, 210); c.lineTo(w / 2 + 14, 225); c.lineTo(w / 2 - 10, 240); c.fill(); }), emissive: 0xffffff, emissiveIntensity: 0.1 })); ad.position.set(1.0, 1.25, -0.58); g.add(ad);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.25, 20), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#2a6ad8'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '800 70px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('A', 64, 68); }) })); sign.position.set(-1.5, 2.75, 0.55); g.add(sign); box(g, 0.05, 0.4, 0.05, m, -1.5, 2.55, 0.5);
  shadowAll(g); return g;
}
export function makeHydrant() { const g = new THREE.Group(); const m = sm(0xd8302a, { roughness: 0.5 }); cyl(g, 0.13, 0.15, 0.6, m, 0, 0.3, 0, 14); const t = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 8, 0, 6.283, 0, Math.PI / 2), m); t.position.y = 0.6; g.add(t); const s = cyl(g, 0.05, 0.05, 0.4, m, 0, 0.42, 0, 10); s.rotation.z = Math.PI / 2; shadowAll(g); return g; }

// metro pavilion: glass canopy over the escalator entrance + big red «М»
export function makePavilion(x0, x1, z0, z1) {
  const g = new THREE.Group(); const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; const H = 3.0;
  const fr = metal(0xb8bcc0, 0.35), glass = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false });
  for (const x of [x0, x1]) for (const z of [z0, z1]) box(g, 0.12, H, 0.12, fr, x, H / 2, z);
  box(g, W + 0.6, 0.22, D + 0.5, sm(0xd8302a, { roughness: 0.45 }), cx, H + 0.11, cz, 0.05); box(g, W + 0.4, 0.06, D + 0.3, sm(0xf0f0f0), cx, H - 0.03, cz);
  box(g, W, H - 0.3, 0.04, glass, cx, H / 2 + 0.1, z0); // back glass
  box(g, 0.04, H - 0.3, D, glass, x1, H / 2 + 0.1, cz); // right glass
  box(g, W, 0.08, 0.08, fr, cx, 1.0, z0 + 0.02);
  // «М» sign on top
  const mT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w / 2, h / 2, 124, 0, 7); c.fill(); c.fillStyle = '#e8302a'; c.font = '800 190px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('М', w / 2, h / 2 + 10); });
  const sM = new THREE.MeshStandardMaterial({ map: mT, emissive: 0xffffff, emissiveMap: mT, emissiveIntensity: 0.35, roughness: 0.4 });
  const sign = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 40), sm(0xe8302a)); disc.rotation.x = Math.PI / 2; sign.add(disc);
  for (const sz of [1, -1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.74, 40), sM); f.position.z = sz * 0.052; if (sz < 0) f.rotation.y = Math.PI; sign.add(f); }
  sign.position.set(x0 + 0.9, H + 1.25, z1 - 0.3); g.add(sign); box(g, 0.1, 1.0, 0.1, fr, x0 + 0.9, H + 0.5, z1 - 0.3);
  // name plate
  const nT = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#e8302a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 62px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('МЕТРО', w / 2, h / 2 + 3); });
  const np = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.48), new THREE.MeshStandardMaterial({ map: nT, emissive: 0xffffff, emissiveMap: nT, emissiveIntensity: 0.25 })); np.position.set(cx + 0.6, H + 0.11, z1 + 0.26); g.add(np);
  shadowAll(g); g.traverse((o) => { if (o.material === glass) o.castShadow = false; }); g.userData.sign = sign; return g;
}
export function makeParkSign() {
  const g = new THREE.Group(); const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 30); c.fill(); c.fillStyle = '#2a6ad8'; c.beginPath(); c.roundRect(16, 16, w - 32, h - 32, 22); c.fill(); c.fillStyle = '#fff'; c.font = '800 200px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', w / 2, h / 2 + 12); });
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.06), [sm(0xdddddd), sm(0xdddddd), sm(0xdddddd), sm(0xdddddd), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 }), sm(0xdddddd)]); p.position.y = 3.1; g.add(p);
  cyl(g, 0.05, 0.05, 2.6, metal(0x8a9098), 0, 1.3, -0.05, 10); shadowAll(g); return g;
}
export function makeRail(x0, x1, z, h = 1.0) { const g = new THREE.Group(); const m = sm(0xf2c21f, { roughness: 0.5 }); box(g, x1 - x0, 0.07, 0.07, m, (x0 + x1) / 2, h, z); for (let x = x0; x <= x1 + 1e-3; x += 1.1) box(g, 0.07, h, 0.07, m, x, h / 2, z); shadowAll(g); return g; }

// ================= METRO =================
// escalator along the line (xa,ya)->(xb,yb) (down to +x), centred at z, width w. Steps are instanced: userData.update(scroll)
export function makeEscalator(xa, ya, xb, yb, z, w = 1.0) {
  const g = new THREE.Group(); const L = Math.hypot(xb - xa, yb - ya); const ang = Math.atan2(yb - ya, xb - xa); const dir = V3((xb - xa) / L, (yb - ya) / L, 0);
  const SP = 0.42; const n = Math.ceil(L / SP) + 2; const SPc = SP * Math.cos(ang), SPs = Math.abs(SP * Math.sin(ang));
  const stepG = new THREE.BoxGeometry(SPc * 0.98, 0.06, w); const riseG = new THREE.BoxGeometry(0.03, SPs, w * 0.98);
  const steps = new THREE.InstancedMesh(stepG, metal(0x6a6e74, 0.45), n), rises = new THREE.InstancedMesh(riseG, metal(0x4a4e54, 0.5), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const update = (s) => { for (let i = 0; i < n; i++) { const d = ((i * SP + s) % (n * SP) + n * SP) % (n * SP) - SP; const cd = clamp(d, 0, L - SP); const x = xa + dir.x * cd, y = ya + dir.y * cd;
      m4.compose(V3(x + SPc / 2, y - 0.03, z), q, V3(1, 1, 1)); steps.setMatrixAt(i, m4); m4.compose(V3(x + SPc, y - SPs / 2 - 0.03, z), q, V3(1, 1, 1)); rises.setMatrixAt(i, m4); }
    steps.instanceMatrix.needsUpdate = true; rises.instanceMatrix.needsUpdate = true; };
  update(0); steps.castShadow = true; steps.receiveShadow = true; rises.receiveShadow = true; g.add(steps, rises);
  // side panels (skirt) under the handrails
  for (const s of [-1, 1]) { const panel = new THREE.Mesh(new THREE.BoxGeometry(L, 1.05, 0.08), sm(0xc8b890, { roughness: 0.45 })); panel.position.set((xa + xb) / 2, (ya + yb) / 2 + 0.42, z + s * (w / 2 + 0.06)); panel.rotation.z = ang; panel.receiveShadow = true; panel.castShadow = true; g.add(panel);
    const hr = new THREE.Mesh(new THREE.BoxGeometry(L + 0.6, 0.08, 0.13), sm(0x1a1a1a, { roughness: 0.4 })); hr.position.set((xa + xb) / 2, (ya + yb) / 2 + 1.0, z + s * (w / 2 + 0.06)); hr.rotation.z = ang; hr.castShadow = true; g.add(hr); }
  g.userData = { update, ang, dir, L, steps, rises };
  return g;
}
// metro «torch» lamp for the escalator median
export function makeTorchLamp() {
  const g = new THREE.Group(); cyl(g, 0.03, 0.03, 0.7, metal(0xc8a050, 0.3), 0, 0.35, 0, 8); const glo = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.26, 12), new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffd890, emissiveIntensity: 1.2 })); glo.position.y = 0.82; g.add(glo);
  const cap = cyl(g, 0.1, 0.06, 0.05, metal(0xc8a050, 0.3), 0, 0.97, 0, 12); g.userData.glow = glo; return g;
}
export function makeHangLamp() {
  const g = new THREE.Group(); cyl(g, 0.012, 0.012, 0.6, metal(0x6a6a6a), 0, -0.3, 0, 6); const sh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12), new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe2a8, emissiveIntensity: 1.4 })); sh.position.y = -0.75; sh.scale.y = 0.7; g.add(sh);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 8, 20), metal(0xc8a050, 0.3)); rim.rotation.x = Math.PI / 2; rim.position.y = -0.66; g.add(rim); g.userData.glow = sh; return g;
}
export function makeClock() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(); box(g, 1.3, 0.5, 0.12, sm(0x1a1a1a), 0, 0, 0, 0.03); const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.4), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); scr.position.z = 0.065; g.add(scr);
  g.userData.draw = (str) => { const x = c.getContext('2d'); x.fillStyle = '#120404'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#ff4a2a'; x.font = '800 74px Mont'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(str, 128, 52); t.needsUpdate = true; };
  g.userData.draw('12:00'); return g;
}
export function makeStationSign(str = 'УБЕЖИЩНАЯ') {
  const t = canvasTex(1024, 160, (c, w, h) => { c.fillStyle = '#f4f0e6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2a2a'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#1a1a1a'; c.font = '800 96px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, w / 2, h / 2 + 6); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.75), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); return m;
}
export function makePoster(lines = ['ПОДПИШИСЬ!'], bg = '#ffd21f') {
  const t = canvasTex(256, 360, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#1a1a1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 40px Mont'; lines.forEach((l, i) => c.fillText(l, w / 2, 90 + i * 50));
    c.fillStyle = '#e8302a'; c.beginPath(); c.roundRect(w / 2 - 70, 230, 140, 90, 24); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2 - 18, 250); c.lineTo(w / 2 + 26, 275); c.lineTo(w / 2 - 18, 300); c.fill(); });
  const g = new THREE.Group(); box(g, 1.1, 1.5, 0.04, sm(0x2a2a2a), 0, 0, 0); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); p.position.z = 0.025; g.add(p); return g;
}

// ================= SMALL PROPS =================
export function makePhone(screenTex) {
  const g = new THREE.Group(); box(g, 0.085, 0.165, 0.012, sm(0x1a1a1e, { roughness: 0.3 }), 0, 0, 0, 0.008);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.15), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); scr.position.z = 0.0065; g.add(scr); g.userData.screen = scr; return g;
}
export function makeIceCream() {
  const g = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 14), new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#d8a058'; c.fillRect(0, 0, w, h); c.strokeStyle = '#9a6a30'; c.lineWidth = 3; for (let i = -64; i < 128; i += 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, h); c.moveTo(i + 64, 0); c.lineTo(i, h); c.stroke(); } }), roughness: 0.8 }));
  cone.rotation.x = Math.PI; cone.position.y = -0.02; g.add(cone);
  const scoop = new THREE.Group(); const sc = new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14), sm(0xf8a8c8, { roughness: 0.5 })); scoop.add(sc); const sc2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 14), sm(0xfff0d8, { roughness: 0.5 })); sc2.position.y = 0.065; scoop.add(sc2);
  const ch = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), sm(0xd81a2a, { roughness: 0.3 })); ch.position.y = 0.12; scoop.add(ch); scoop.position.y = 0.075; g.add(scoop);
  shadowAll(g); g.userData.scoop = scoop; return g;
}
export function makeCap(col = 0xe8302a) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.6 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), m); dome.scale.set(1.04, 0.72, 1.06); g.add(dome);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.025, 24, 1, false, -Math.PI / 2, Math.PI), m); brim.scale.set(1.2, 1, 1.4); brim.position.set(0, 0.0, 0.26); brim.rotation.x = 0.12; g.add(brim);
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), sm(0xffffff)); btn.position.y = 0.24; g.add(btn);
  const logo = new THREE.Mesh(new THREE.CircleGeometry(0.07, 18), sm(0xffffff)); logo.position.set(0, 0.12, 0.31); logo.rotation.x = -0.45; g.add(logo);
  shadowAll(g); return g;
}
export function makeCan(col = 0xd83a2a) { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 14), new THREE.MeshStandardMaterial({ color: col, metalness: 0.5, roughness: 0.35 })); g.add(c); shadowAll(g); return g; }
export function makeRainbow() {
  const g = new THREE.Group(); const cols = [0xff3a3a, 0xff9a2a, 0xffe03a, 0x5ad84a, 0x3aa8ff, 0x5a5adc, 0xa05ad8];
  cols.forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(60 - i * 2.2, 1.1, 6, 80, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.45, depthWrite: false, fog: false, toneMapped: false })); g.add(m); });
  return g;
}
