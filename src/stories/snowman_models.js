// Models for «Укрытие в снеговике»: snowman (x-ray shell, ice coat, carrot-straw, coal / glass eyes), igloo dome (clipped cutaway),
// pine trees, snow textures, spy-base furniture (monitors, bunk bed, crates «ПОДПИШИСЬ», stove), hand props (knife, pencil, bucket, shovel).
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- textures ----------
export const snowBump = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(11);
  for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, rad = 12 + r() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const v = r() > 0.5 ? 200 : 60; gr.addColorStop(0, `rgba(${v},${v},${v},0.35)`); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }, [2, 2], false);
export const snowMap = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f7f9fc'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, r() > 0.5 ? 'rgba(210,225,245,0.35)' : 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.6 ? 'rgba(170,195,230,0.25)' : 'rgba(255,255,255,0.6)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }, [2, 2]);
// igloo blocks (rows of rounded blocks with darker grooves)
export const iglooTex = (rows = 7, cols = 14) => canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#9fb8d8'; g.fillRect(0, 0, w, h); const r = rng(8); const bh = h / rows, bw = w / cols;
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) { const x = i * bw + (j % 2) * bw / 2, y = j * bh; const v = Math.floor(232 + r() * 20);
    const gr = g.createLinearGradient(0, y, 0, y + bh); gr.addColorStop(0, `rgb(${v},${v + 4},255)`); gr.addColorStop(1, `rgb(${v - 22},${v - 14},${245})`); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 5, y + 5, bw - 10, bh - 10, 14); g.fill();
    for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + r() * bw, y + r() * bh, 2, 2); } } });
export const iglooBump = (rows = 7, cols = 14) => canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#202020'; g.fillRect(0, 0, w, h); const bh = h / rows, bw = w / cols;
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) { const x = i * bw + (j % 2) * bw / 2, y = j * bh; g.fillStyle = '#d0d0d0'; g.beginPath(); g.roundRect(x + 6, y + 6, bw - 12, bh - 12, 16); g.fill(); } }, [1, 1], false);

// lumpy hand-made sphere
function lumpySphere(r, seed, seg = 48) {
  const g = new THREE.SphereGeometry(r, seg, Math.floor(seg * 0.75)); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const n = v.clone().normalize();
    const d = Math.sin(n.x * 7 + seed) * Math.sin(n.y * 6 + seed * 2) * Math.sin(n.z * 5 + seed * 3) * 0.022 + Math.sin(n.x * 17 + n.y * 13 + seed) * 0.006; v.addScaledVector(n, d * r / 0.6); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}

// snow material with x-ray (fresnel rim, translucent centre)
export function snowMat(U, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: snowMap(), bumpMap: snowBump(), bumpScale: 1.6, roughness: 0.82, ...extra });
  if (U) { m.onBeforeCompile = (sh) => { sh.uniforms.xray = U.xray;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float xray;').replace('#include <dithering_fragment>', `#include <dithering_fragment>
      float rimK = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
      float aX = 0.3 + 0.7 * pow(rimK, 1.2);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(0.7, 0.88, 1.0), vec3(1.0), rimK), xray * 0.6);
      gl_FragColor.a = mix(gl_FragColor.a, aX, xray);`); };
    m.customProgramCacheKey = () => 'snowXray'; }
  return m;
}

// ---------- snowman ----------
// origin at ground under the centre; faces +z. Balls: bottom, middle, head. opts: { xray, hat, scarf, seed, arms }
export const SN = { b: [0.72, 0.75], m: [1.62, 0.56], h: [2.38, 0.42] };
export function makeSnowman(opts = {}) {
  const o = { seed: 1, hat: null, scarf: null, arms: true, xray: false, ...opts };
  const g = new THREE.Group(); const U = { xray: { value: 0 } }; const mat = snowMat(o.xray ? U : null);
  const balls = []; for (const [k, [y, r]] of Object.entries(SN)) { const b = new THREE.Mesh(lumpySphere(r, o.seed + y * 3), mat); b.position.y = y; b.castShadow = true; b.receiveShadow = true; g.add(b); balls.push(b); }
  const coalM = sm(0x161616, { roughness: 0.95, flatShading: true });
  const onHead = (ax, ay, r = SN.h[1]) => { const n = V3(Math.sin(ax) * Math.cos(ay), Math.sin(ay), Math.cos(ax) * Math.cos(ay)); return n.multiplyScalar(r).add(V3(0, SN.h[0], 0)); };
  // eyes: coal + (hidden) glass lens
  const eyes = [], glass = [];
  const glassM = new THREE.MeshBasicMaterial({ color: 0x07080c, transparent: true, opacity: 1 }); const hiM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
  for (const s of [-1, 1]) { const p = onHead(s * 0.25, 0.03, SN.h[1] - 0.01);
    const e = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), coalM); e.position.copy(p); e.rotation.set(s, 0.4, 0.2); e.castShadow = true; g.add(e); eyes.push(e); e.userData.home = p.clone();
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.062, 24, 16), glassM); gl.position.copy(onHead(s * 0.25, 0.03, SN.h[1] + 0.012)); gl.scale.set(1, 1, 0.7); gl.lookAt(p.clone().sub(V3(0, SN.h[0], 0)).multiplyScalar(3).add(V3(0, SN.h[0], 0))); gl.visible = false; const hi = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), hiM); hi.position.set(-0.024, 0.026, 0.05); gl.renderOrder = hi.renderOrder = 20; gl.add(hi); g.add(gl); glass.push(gl); }
  // mouth + buttons
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.2; const p = onHead(a * 1.1, -0.6 - Math.cos(a * 2.5) * 0.06 + 0.06, SN.h[1] - 0.01); const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.026, 0), coalM); c.position.copy(p); c.rotation.set(i, i * 2, 0); g.add(c); }
  for (let i = 0; i < 3; i++) { const y = SN.m[0] + 0.28 - i * 0.24; const r = Math.sqrt(SN.m[1] ** 2 - (y - SN.m[0]) ** 2); const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04, 0), coalM); c.position.set(0, y, r - 0.01); c.rotation.set(i, i, 0); g.add(c); }
  // carrot (straw): cone along +z, slightly truncated tip, inner dark tube (visible when the carrot goes x-ray)
  const carrot = new THREE.Group(); const cM = new THREE.MeshStandardMaterial({ color: 0xf07a1a, roughness: 0.55, transparent: true, opacity: 1 });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.078, 0.56, 20, 6), cM); cone.rotation.x = Math.PI / 2; cone.position.z = 0.28; cone.castShadow = true; carrot.add(cone);
  for (let i = 0; i < 5; i++) { const z = 0.08 + i * 0.09; const rr = 0.078 - (0.064 * z / 0.56); const rg = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.005, 5, 18, Math.PI * 1.3), cM); rg.position.z = z; rg.rotation.z = i * 1.7; carrot.add(rg); }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.74, 10), new THREE.MeshBasicMaterial({ color: 0x2a1408 })); tube.rotation.x = Math.PI / 2; tube.position.z = 0.19; tube.visible = false; carrot.add(tube);
  const holeD = new THREE.Mesh(new THREE.CircleGeometry(0.012, 14), new THREE.MeshBasicMaterial({ color: 0x1a0a04 })); holeD.position.z = 0.561; holeD.visible = false; carrot.add(holeD);
  carrot.position.copy(onHead(0, -0.3, SN.h[1] - 0.06)); carrot.rotation.x = 0.1; g.add(carrot);
  // stick arms
  const arms = [];
  if (o.arms) { const wM = sm(0x5a3a22, { roughness: 0.9 }); for (const s of [-1, 1]) { const a = new THREE.Group(); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.9, 6), wM); st.position.y = 0.45; a.add(st);
    for (const [y, rz] of [[0.62, 0.7], [0.75, -0.6]]) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.22, 5), wM); tw.position.set(Math.sin(rz) * -0.08, y + 0.08, 0); tw.rotation.z = rz; a.add(tw); }
    a.position.set(s * (SN.m[1] - 0.08), SN.m[0] + 0.12, 0); a.rotation.z = -s * (1.05 + hash(o.seed + s) * 0.3); a.rotation.y = s * 0.15; shadowAll(a); g.add(a); arms.push(a); } }
  if (o.hat === 'bucket') { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.21, 0.3, 24, 1, false), metal(0x8a9aa8, 0.4)); h.position.set(0.02, SN.h[0] + 0.45, -0.02); h.rotation.z = -0.2; h.castShadow = true; g.add(h); }
  if (o.hat === 'top') { const hg = new THREE.Group(); cyl(hg, 0.3, 0.3, 0.025, sm(0x1a1a1a), 0, 0, 0, 24); cyl(hg, 0.19, 0.19, 0.32, sm(0x1a1a1a), 0, 0.16, 0, 24); cyl(hg, 0.195, 0.195, 0.05, sm(0xc8302a), 0, 0.04, 0, 24); hg.position.set(0, SN.h[0] + 0.36, 0); hg.rotation.z = 0.15; shadowAll(hg); g.add(hg); }
  if (o.hat === 'beanie') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), sm(0x3a6ad8)); b.position.y = SN.h[0] + 0.14; b.scale.y = 0.95; g.add(b); const pp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), sm(0xffffff)); pp.position.y = SN.h[0] + 0.52; g.add(pp); shadowAll(g); }
  if (o.scarf) { const sc = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.07, 10, 28), sm(o.scarf, { roughness: 0.9 })); sc.rotation.x = Math.PI / 2; sc.position.y = SN.h[0] - 0.36; sc.scale.set(1, 1, 0.8); g.add(sc); const tail = box(g, 0.13, 0.42, 0.05, sm(o.scarf, { roughness: 0.9 }), 0.16, SN.h[0] - 0.58, 0.3, 0.02); tail.rotation.z = 0.15; }
  // ice coat (shells)
  const iceM = new THREE.MeshPhysicalMaterial({ color: 0xc8ecff, roughness: 0.03, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.0, envMapIntensity: 2.5, depthWrite: false, specularIntensity: 1 });
  const ice = new THREE.Group(); for (const [y, r] of Object.values(SN)) { const s = new THREE.Mesh(new THREE.SphereGeometry(r + 0.035, 40, 28), iceM); s.position.y = y; s.renderOrder = 3; ice.add(s); } ice.visible = false; g.add(ice);
  g.userData = { U, mat, balls, eyes, glass, carrot, cM, tube, holeD, arms, ice, iceM };
  return g;
}

// ---------- igloo dome (back half, centred on the section plane z = 0) ----------
export function makeIgloo(R, th, U) {
  const g = new THREE.Group(); const map = iglooTex(), bump = iglooBump();
  const mk = (side, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 3, roughness: 0.6, side, ...extra });
    m.onBeforeCompile = (sh) => { sh.uniforms.buildY = U.buildY; sh.uniforms.holeR = U.holeR; sh.uniforms.holeY = U.holeY;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float buildY, holeR, holeY;').replace('void main() {', 'void main() {\n if (vWP.y > buildY + 0.06 * sin(vWP.x * 9.0)) discard; if (abs(vWP.x) < holeR && vWP.y > holeY) discard;'); };
    m.customProgramCacheKey = () => 'igloo' + side; return m; };
  const outer = new THREE.Mesh(new THREE.SphereGeometry(R, 56, 20, Math.PI, Math.PI, 0, Math.PI / 2), mk(THREE.FrontSide)); outer.receiveShadow = true; g.add(outer);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(R - th, 56, 20, Math.PI, Math.PI, 0, Math.PI / 2), mk(THREE.BackSide, { color: 0xe8f2ff })); inner.receiveShadow = true; g.add(inner);
  const ringMap = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#c8dcf4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a98c0'; c.lineWidth = 7; for (let i = 0; i < 16; i++) { const a = Math.PI * i / 16; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * 0.3, h - Math.sin(a) * h * 0.6); c.lineTo(w / 2 + Math.cos(a) * w * 0.5, h - Math.sin(a) * h); c.stroke(); } });
  const ring = new THREE.Mesh(new THREE.RingGeometry(R - th, R, 64, 1, 0, Math.PI), mk(THREE.DoubleSide, { map: ringMap, bumpMap: null })); ring.position.z = 0.004; g.add(ring);
  const back = new THREE.Mesh(new THREE.RingGeometry(R - 0.01, R + 0.22, 64, 1, 0, Math.PI), U.backMat); back.position.z = 0.006; g.add(back); g.userData.back = back;
  return g;
}

// ---------- pine tree ----------
export function makePine(h, seed) {
  const g = new THREE.Group(); const r = rng(seed); const green = sm(new THREE.Color(0x2f5a3a).offsetHSL(0, 0, (r() - 0.5) * 0.06).getHex(), { roughness: 0.85, flatShading: true }); const snow = sm(0xf4f8ff, { roughness: 0.8, flatShading: true });
  cyl(g, 0.08 * h / 4, 0.12 * h / 4, h * 0.25, sm(0x5a3a22), 0, h * 0.12, 0, 8);
  for (let i = 0; i < 4; i++) { const y = h * (0.2 + i * 0.19), rr = h * (0.3 - i * 0.06), hh = h * 0.34; const c = new THREE.Mesh(new THREE.ConeGeometry(rr, hh, 9), green); c.position.y = y + hh / 2; c.rotation.y = r() * 3; g.add(c);
    const s = new THREE.Mesh(new THREE.ConeGeometry(rr * 0.72, hh * 0.45, 9), snow); s.position.y = y + hh * 0.8; s.rotation.y = c.rotation.y; g.add(s); }
  shadowAll(g); return g;
}

// ---------- props ----------
export function makeKnife() { // grip at origin, blade along -y
  const g = new THREE.Group(); const bl = new THREE.Shape(); bl.moveTo(-0.022, 0); bl.lineTo(0.022, 0); bl.lineTo(0.022, -0.2); bl.quadraticCurveTo(0.02, -0.26, -0.022, -0.29); bl.closePath();
  const b = new THREE.Mesh(new THREE.ExtrudeGeometry(bl, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }), metal(0x7a8696, 0.22)); b.position.set(0, -0.07, -0.003); g.add(b);
  box(g, 0.075, 0.016, 0.03, metal(0x3a3a3a, 0.4), 0, -0.065, 0); box(g, 0.032, 0.13, 0.03, sm(0x2a2218), 0, 0.0, 0, 0.012);
  shadowAll(g); return g;
}
export function makePencil() { const g = new THREE.Group(); cyl(g, 0.011, 0.011, 0.2, sm(0xffc82a), 0, -0.07, 0, 6); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.04, 6), sm(0xe8c8a0)); tip.position.y = -0.19; tip.rotation.x = Math.PI; g.add(tip); cyl(g, 0.012, 0.012, 0.025, sm(0xf08aa0), 0, 0.04, 0, 8); shadowAll(g); return g; }
export function makePail() { // bucket, rim centre at origin, opening +y
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 20, 1, true), metal(0x9aaab8, 0.35)); b.material.side = THREE.DoubleSide; b.position.y = -0.14; g.add(b);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), metal(0x8a9aa8, 0.4)); bt.rotation.x = -Math.PI / 2; bt.position.y = -0.28; g.add(bt);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshStandardMaterial({ color: 0x4aa0e8, roughness: 0.05, metalness: 0.2 })); water.rotation.x = -Math.PI / 2; water.position.y = -0.04; g.add(water);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.007, 6, 20, Math.PI), metal(0x555555)); g.add(hd); g.userData.water = water; shadowAll(g); return g;
}
export function makeSpade() { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 8), sm(0x9a6a3a)); h.position.y = -0.22; g.add(h);
  const bl = new THREE.Mesh(RB(0.2, 0.22, 0.025, 0.012), sm(0xd8302a, { roughness: 0.5 })); bl.position.y = -0.62; g.add(bl); const grip = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12), sm(0x2a2a2a)); grip.position.y = 0.1; g.add(grip); shadowAll(g); return g; }
export function makeMug() { const g = new THREE.Group(); cyl(g, 0.045, 0.04, 0.1, sm(0xe8302a, { roughness: 0.4 }), 0, 0, 0, 16); const c = new THREE.Mesh(new THREE.CircleGeometry(0.042, 16), sm(0x6a3a1a)); c.rotation.x = -Math.PI / 2; c.position.y = 0.045; g.add(c); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 12), sm(0xe8302a)); hd.position.x = 0.05; g.add(hd); shadowAll(g); return g; }

// crate with stencil «ПОДПИШИСЬ» (easter egg) or a plain label
export function makeCrate(w = 0.6, h = 0.45, d = 0.45, label = null) {
  const g = new THREE.Group(); const t = canvasTex(512, 384, (c, W, H) => { c.fillStyle = '#5a6a3a'; c.fillRect(0, 0, W, H); const r = rng(w * 100);
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#52622f' : '#62723f'; c.fillRect(0, i * H / 6, W, H / 6 - 4); } for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(r() * W, r() * H, 3, 1); }
    c.strokeStyle = '#3a4628'; c.lineWidth = 16; c.strokeRect(8, 8, W - 16, H - 16);
    if (label) { c.fillStyle = 'rgba(240,235,210,0.9)'; c.font = `800 ${label.length > 6 ? 62 : 90}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2); } });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }); const b = new THREE.Mesh(RB(w, h, d, 0.02), m); b.position.y = h / 2; g.add(b); shadowAll(g); return g;
}
export function makeMonitorDesk(screenTex) {
  const g = new THREE.Group(); const wood = sm(0x7a5a3a), dark = sm(0x2a2a2e, { roughness: 0.5 });
  box(g, 1.6, 0.05, 0.6, wood, 0, 0.74, 0, 0.01); for (const s of [-1, 1]) box(g, 0.05, 0.74, 0.55, wood, s * 0.75, 0.37, 0);
  const screens = [];
  [[-0.5, 0.25], [0, 0], [0.5, -0.25]].forEach(([x, ry], i) => { const m = new THREE.Group(); box(m, 0.48, 0.34, 0.05, dark, 0, 0, 0, 0.01);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28), new THREE.MeshBasicMaterial({ map: screenTex[i], toneMapped: false })); sc.position.z = 0.027; m.add(sc); screens.push(sc);
    cyl(m, 0.02, 0.02, 0.15, dark, 0, -0.22, -0.01, 8); m.position.set(x, 1.1, -0.12); m.rotation.y = ry; g.add(m); });
  box(g, 0.45, 0.02, 0.15, dark, 0, 0.775, 0.12, 0.005);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false })); lamp.position.set(0.7, 0.8, 0.15); g.add(lamp);
  g.userData = { screens, lamp }; shadowAll(g); return g;
}
export function makeChair() { // swivel chair, seat top at y = 0.5
  const g = new THREE.Group(); const dark = sm(0x2a2a2e), red = sm(0xc8302a, { roughness: 0.6 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const l = box(g, 0.3, 0.03, 0.04, dark, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15); l.rotation.y = -a; }
  cyl(g, 0.025, 0.025, 0.38, metal(0x888888), 0, 0.25, 0, 8);
  const top = new THREE.Group(); box(top, 0.48, 0.08, 0.46, red, 0, 0.46, 0, 0.03); box(top, 0.46, 0.55, 0.07, red, 0, 0.8, -0.22, 0.03); g.add(top); g.userData.top = top;
  shadowAll(g); return g;
}
export function makeBunk() {
  const g = new THREE.Group(); const w = sm(0x8a5a32), mat = sm(0xeae4d8), bl = sm(0x3a6ad8, { roughness: 0.9 });
  for (const x of [-0.95, 0.95]) for (const z of [-0.3, 0.3]) box(g, 0.06, 1.65, 0.06, w, x, 0.82, z);
  for (const y of [0.32, 1.2]) { box(g, 1.96, 0.07, 0.66, w, 0, y, 0); box(g, 1.84, 0.1, 0.58, mat, 0, y + 0.08, 0, 0.03); box(g, 1.1, 0.08, 0.6, bl, 0.35, y + 0.15, 0, 0.03); box(g, 0.35, 0.1, 0.4, sm(0xffffff), -0.68, y + 0.17, 0, 0.04); }
  shadowAll(g); return g;
}
export function makeStove() {
  const g = new THREE.Group(); const blk = sm(0x2a2a2e, { roughness: 0.5 }); box(g, 0.55, 0.6, 0.45, blk, 0, 0.3, 0, 0.03); cyl(g, 0.06, 0.06, 1.5, metal(0x555555), 0.15, 1.3, -0.1, 10);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), new THREE.MeshBasicMaterial({ color: 0xff8a30, toneMapped: false })); door.position.set(0, 0.28, 0.226); g.add(door);
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), metal(0xc83a2a, 0.3)); kettle.position.set(-0.1, 0.66, 0.05); kettle.scale.y = 0.8; g.add(kettle);
  g.userData.door = door; shadowAll(g); return g;
}
export function makeTable() { const g = new THREE.Group(); const w = sm(0x9a6a3a); box(g, 0.9, 0.05, 0.6, w, 0, 0.7, 0, 0.01); for (const x of [-0.4, 0.4]) for (const z of [-0.25, 0.25]) box(g, 0.05, 0.7, 0.05, w, x, 0.35, z);
  const map = canvasTex(256, 192, (c, W, H) => { c.fillStyle = '#e8dcb8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#7aa04a'; c.lineWidth = 5; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(60 + i * 40, 90 + (i % 2) * 30, 30, 0, 7); c.stroke(); } c.strokeStyle = '#e8302a'; c.lineWidth = 8; c.beginPath(); c.moveTo(40, 40); c.lineTo(80, 80); c.moveTo(80, 40); c.lineTo(40, 80); c.stroke(); });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshStandardMaterial({ map, roughness: 0.9 })); p.rotation.x = -Math.PI / 2; p.position.y = 0.73; g.add(p); shadowAll(g); return g; }
export function makeShelfCans() { const g = new THREE.Group(); const w = sm(0x8a5a32); for (const x of [-0.6, 0.6]) box(g, 0.05, 1.5, 0.35, w, x, 0.75, 0); for (const y of [0.3, 0.75, 1.2]) box(g, 1.25, 0.04, 0.35, w, 0, y, 0);
  const r = rng(4); for (const y of [0.32, 0.77, 1.22]) for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 12), sm([0xe8302a, 0x3a7ad8, 0xffc82a, 0x3aa86a][Math.floor(r() * 4)], { roughness: 0.4 })); c.position.set(-0.48 + i * 0.19, y + 0.095, (r() - 0.5) * 0.1); g.add(c); }
  shadowAll(g); return g; }
export function makeRadar(tex) { const g = new THREE.Group(); box(g, 0.5, 0.9, 0.4, sm(0x4a5a3a), 0, 0.45, 0, 0.03); const s = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); s.position.set(0, 0.62, 0.202); g.add(s);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: [0x3aff5a, 0xffd21f, 0xff3a2a][i], toneMapped: false })); b.position.set(-0.12 + i * 0.12, 0.25, 0.202); g.add(b); } g.userData.screen = s; shadowAll(g); return g; }
export function makePoster() { const t = canvasTex(400, 520, (c, W, H) => { c.fillStyle = '#f0e6c8'; c.fillRect(0, 0, W, H); c.fillStyle = '#1a1a1a'; c.font = '800 60px Mont'; c.textAlign = 'center'; c.fillText('ТСС!', W / 2, 80);
    c.fillStyle = '#ffffff'; c.strokeStyle = '#1a1a1a'; c.lineWidth = 6; for (const [y, r] of [[420, 90], [280, 70], [170, 52]]) { c.beginPath(); c.arc(W / 2, y, r, 0, 7); c.fill(); c.stroke(); } c.fillStyle = '#f07a1a'; c.beginPath(); c.moveTo(W / 2, 175); c.lineTo(W / 2 + 70, 185); c.lineTo(W / 2, 192); c.fill();
    c.fillStyle = '#e8302a'; c.font = '800 44px Mont'; c.fillText('ПОДПИШИСЬ', W / 2, 505); });
  const g = new THREE.Group(); box(g, 0.52, 0.66, 0.02, sm(0x5a3a22), 0, 0, -0.012); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); p.position.z = 0.001; g.add(p); return g; }
export function makeGarland(x0, x1, y, z, n) { const g = new THREE.Group(); const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(V3(x0 + (x1 - x0) * u, y - Math.sin(u * Math.PI * 3) ** 2 * 0.1, z)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.006, 4), sm(0x2a3a2a))); const bulbs = [];
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; const m = new THREE.MeshStandardMaterial({ color: [0xff4a4a, 0xffd24a, 0x4ad8ff, 0x7aff6a][i % 4], emissive: [0xff4a4a, 0xffd24a, 0x4ad8ff, 0x7aff6a][i % 4], emissiveIntensity: 0 }); const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), m); b.position.set(x0 + (x1 - x0) * u, y - Math.sin(u * Math.PI * 3) ** 2 * 0.1 - 0.035, z); g.add(b); bulbs.push(m); }
  g.userData.bulbs = bulbs; return g; }
export function makeLantern() { const g = new THREE.Group(); cyl(g, 0.07, 0.08, 0.03, metal(0x333333), 0, 0, 0, 12); const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 0, transparent: true, opacity: 0.9 })); gl.position.y = 0.09; g.add(gl); cyl(g, 0.05, 0.07, 0.03, metal(0x333333), 0, 0.175, 0, 12); g.userData.glass = gl.material; shadowAll(g); return g; }
