// «Представь, что тебя похоронили заживо» — low-poly cutaway explainer, 9:16, 30 fps.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, noise1, canvasTex, rng } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { HUD } from './buried_hud.js';

export const DURATION = 34.5;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- layout ----------
const FX = -7.0;          // where the hero faints (street)
const GX = 7.0;           // hero's grave
const CB = -3.3;          // coffin bottom (hero)
const CL = 2.8, CH = 0.86, CD = 0.8; // coffin size
const CZ = -0.6;          // coffin / character depth
const FEET = 2.8 / 2 - 0.14; // hero's feet x inside the coffin (relative to coffin centre); body ~2.4 long
const NX1 = GX - 3.75, NB1 = -3.15; // neighbour graves
const NX2 = GX + 3.75, NB2 = -3.45;
const TUBE_X = GX - 0.62; // breathing tube
const FILL_Z = -0.16;     // front face of the grave fill (section plane through the tube)
const POST_X = GX + 0.95; // bell post
const BELL = V3(TUBE_X + 0.42, 1.18, CZ + 0.05);
const PIT = [GX - 1.55, GX + 1.55];

const lp = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0, flatShading: true, ...extra });

// world-space UVs for boxes (so neighbouring blocks tile seamlessly)
function worldBox(x0, x1, y0, y1, z0, z1, mat, scale = 2.0, colorFn = null) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const cols = colorFn ? new Float32Array(p.count * 3) : null;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
    if (cols) { const c = colorFn(x, y, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  }
  if (cols) g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m;
}

function soilTex(base, seed, dark = '#3a2414', light = '#a8754a') {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? dark : light; g.globalAlpha = 0.06 + r() * 0.12; const s = 2 + r() * 7; g.fillRect(r() * w, r() * h, s, s * (0.5 + r())); }
    for (let i = 0; i < 26; i++) { // pebbles
      const x = r() * w, y = r() * h, rr = 5 + r() * 11; g.globalAlpha = 1; g.fillStyle = ['#8d7a66', '#6f6252', '#a39280'][i % 3];
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const q = rr * (0.7 + r() * 0.4); k ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.75) : g.moveTo(x + q, y); } g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x - rr * 0.3, y - rr * 0.4, rr * 0.5, rr * 0.25);
    }
    g.globalAlpha = 0.5; g.strokeStyle = '#3b2616'; g.lineWidth = 3; // roots
    for (let i = 0; i < 5; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 50; y += 10 + r() * 25; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
  });
}

// ---------- sky ----------
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4f9be8) }, hor: { value: new THREE.Color(0xcfe6f5) }, sunDir: { value: V3(-0.45, 0.55, -0.7).normalize() }, sunAmt: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, sunDir; uniform float sunAmt; varying vec3 vP;
      void main(){ float h = clamp(vP.y*1.6+0.08, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.7));
        float s = max(dot(vP, sunDir), 0.0); c += vec3(1.0,0.85,0.55)*pow(s, 60.0)*0.6*sunAmt + vec3(1.0,0.95,0.8)*smoothstep(0.9965,0.998,s)*1.4*sunAmt;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat); m.renderOrder = -10; return m;
}

// ---------- props ----------
function makeCoffin(opts = {}) {
  const g = new THREE.Group();
  const wood = lp(opts.wood || 0x7a4a2a), woodD = lp(opts.woodD || 0x5e3720);
  const pad = lp(opts.pad || 0xe9dcc4);
  const b = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  b(CL, 0.07, CD, wood, 0, 0.035, 0);
  b(CL, CH, 0.06, wood, 0, CH / 2, -CD / 2 + 0.03);
  for (const s of [-1, 1]) b(0.07, CH, CD, woodD, s * (CL / 2 - 0.035), CH / 2, 0);
  const padM = b(CL - 0.16, CH - 0.14, 0.02, pad, 0, CH / 2 + 0.01, -CD / 2 + 0.07);
    const front = b(CL, CH, 0.06, wood, 0, CH / 2, CD / 2 - 0.03);
  // planks lines on front
  for (const y of [0.2, 0.42]) { const l = new THREE.Mesh(new THREE.BoxGeometry(CL - 0.02, 0.015, 0.01), woodD); l.position.set(0, y, 0.035); front.add(l); }
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, CH, -CD / 2); g.add(lidPivot);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(CL + 0.08, 0.07, CD + 0.06), wood); lid.position.set(0, 0.035, CD / 2); lid.castShadow = true; lid.receiveShadow = true; lidPivot.add(lid);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(CL - 0.2, 0.06, CD * 0.6), woodD); ridge.position.set(0, 0.09, CD / 2); lidPivot.add(ridge);
  if (opts.cross) { for (const [w, h] of [[0.08, 0.5], [0.3, 0.08]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(h > 0.2 ? 0.5 : 0.08, 0.02, h > 0.2 ? 0.08 : 0.3), lp(0xd9c08a)); c.position.set(0, 0.13, CD / 2); lidPivot.add(c); } }
  return { group: g, front, lidPivot, pad: padM };
}

function scratchPadTex() {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#d8c8a8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,30,15,0.95)'; g.lineWidth = 6; const r = rng(17);
    for (let k = 0; k < 4; k++) { const x0 = 120 + k * 70 + r() * 30; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x0 + i * 9, 20 + r() * 10); g.lineTo(x0 + i * 9 + 20 + r() * 14, 90 + r() * 20); g.stroke(); } }
  }, [1, 1]);
}

function makeTree(seed, h = 4, col = 0x3f7a35, dead = false) {
  const g = new THREE.Group(); const r = rng(seed);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * h / 4, 0.2 * h / 4, h * 0.6, 6), lp(0x5b3b24)); tr.position.y = h * 0.3; tr.castShadow = true; g.add(tr);
  if (dead) {
    for (let i = 0; i < 5; i++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, h * 0.4, 5), lp(0x4a3020)); br.position.set((r() - 0.5) * 0.4, h * (0.45 + r() * 0.2), 0); br.rotation.z = (r() - 0.5) * 2.2; br.castShadow = true; g.add(br); }
    return g;
  }
  for (let i = 0; i < 4; i++) { const s = h * (0.25 + r() * 0.12); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), lp(new THREE.Color(col).offsetHSL(0, 0, (r() - 0.5) * 0.08))); b.position.set((r() - 0.5) * h * 0.3, h * (0.62 + r() * 0.25), (r() - 0.5) * h * 0.2); b.rotation.set(r() * 3, r() * 3, 0); b.castShadow = true; g.add(b); }
  return g;
}
function makePine(seed, h = 5) { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, h * 0.3, 5), lp(0x4a3020)); tr.position.y = h * 0.15; g.add(tr); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * (0.3 - i * 0.07), h * 0.42, 7), lp(0x2f5a35)); c.position.y = h * (0.38 + i * 0.2); c.castShadow = true; g.add(c); } return g; }

function makeHouse(w, h, d, wallCol, roofCol, seed) {
  const g = new THREE.Group(); const r = rng(seed);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lp(wallCol)); wall.position.y = h / 2; wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, d * 0.72, w + 0.3, 4, 1), lp(roofCol)); roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.x = Math.PI / 4; roof.scale.set(1, 1, 0.6); roof.position.y = h + d * 0.22; roof.castShadow = true; g.add(roof);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, 0.35), lp(0x6b3a2a)); ch.position.set(w * 0.28, h + 0.55, -d * 0.1); ch.castShadow = true; g.add(ch);
  const frame = lp(0xe8e0cc), glass = lp(0x2d3c4a, { roughness: 0.3, metalness: 0.2, flatShading: false });
  const floors = Math.max(1, Math.floor((h - 0.6) / 1.5));
  for (let fy = 0; fy < floors; fy++) for (let fx = 0; fx < Math.floor(w / 1.25); fx++) {
    const x = -w / 2 + 0.7 + fx * 1.25, y = 1.1 + fy * 1.5; if (x > w / 2 - 0.4) continue;
    if (fy === 0 && fx === 1) { const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 0.06), lp(0x5a3520)); door.position.set(x, 0.7, d / 2 + 0.03); g.add(door); continue; }
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.06), frame); f.position.set(x, y, d / 2 + 0.02); g.add(f);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.76, 0.04), glass); gl.position.set(x, y, d / 2 + 0.05); g.add(gl); gl.userData.win = true;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.76, 0.02), frame); bar.position.set(x, y, d / 2 + 0.07); g.add(bar);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.14), frame); sh.position.set(x, y - 0.5, d / 2 + 0.07); g.add(sh);
  }
  const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04), lp(0xd8cfbc)); band.position.y = h - 0.05; g.add(band);
  return g;
}

function makeGravestone(kind, seed, text) {
  const g = new THREE.Group(); const stone = lp(0x9a9a94);
  if (kind === 'cross') {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.1), lp(0x6a4a2e)); v.position.y = 0.5; g.add(v);
    const hz = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.11, 0.1), lp(0x6a4a2e)); hz.position.y = 0.72; g.add(hz);
  } else {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.14), stone); s.position.y = 0.4; g.add(s);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 10, 1, false, 0, Math.PI), stone); top.rotation.set(Math.PI / 2, Math.PI / 2, 0); top.rotation.set(0, 0, 0); top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI / 2; top.position.y = 0.8; g.add(top);
    if (text) {
      const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#9a9a94'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3a38'; c.textAlign = 'center'; c.font = '800 30px Mont'; const L = text.split('\n'); L.forEach((l, i) => c.fillText(l, w / 2, 110 + i * 40 - (L.length - 1) * 20)); });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.58), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); pl.position.set(0, 0.5, 0.071); g.add(pl);
    }
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function makeGasLamp() {
  const g = new THREE.Group(); const iron = lp(0x24272a, { metalness: 0.5, roughness: 0.5 });
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.0, 6), iron); p.position.y = 1.5; g.add(p);
  const box = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.4, 4), new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffc860, emissiveIntensity: 0, roughness: 0.4, flatShading: true })); box.position.y = 3.15; box.rotation.y = Math.PI / 4; g.add(box);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 4), iron); cap.position.y = 3.45; cap.rotation.y = Math.PI / 4; g.add(cap);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.glass = box; return g;
}

function makeBellPost() {
  const g = new THREE.Group(); const wood = lp(0x6e4b2c);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.7, 0.12), wood); post.position.y = 0.85; g.add(post);
  const bx = BELL.x - POST_X; // bell offset from the post (negative)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(-bx + 0.25, 0.09, 0.09), wood); arm.position.set(bx / 2 - 0.05, 1.66, 0); g.add(arm);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), wood); brace.position.set(-0.22, 1.42, 0); brace.rotation.z = 0.78; g.add(brace);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.24, 4), lp(0x4a3322)); roof.position.set(bx, 1.84, 0); roof.rotation.y = Math.PI / 4; roof.scale.set(1.1, 1, 0.7); g.add(roof);
  const roofPost = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.05), wood); roofPost.position.set(bx, 1.75, 0); g.add(roofPost);
  const iron = lp(0x2a2a2a, { metalness: 0.5, roughness: 0.5 });
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.08, 5), iron); hook.position.set(bx, 1.6, 0); g.add(hook);
  const bellPivot = new THREE.Group(); bellPivot.position.set(bx, 1.57, 0);
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.011, 4, 8), iron); eye.position.y = -0.02; bellPivot.add(eye); g.add(bellPivot);
  const brass = new THREE.MeshStandardMaterial({ color: 0xe0a52a, metalness: 0.75, roughness: 0.3, flatShading: true });
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.17, 0.26, 8, 1, true), brass); bell.position.y = -0.2; bellPivot.add(bell);
  const bt = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), brass); bt.position.y = -0.07; bellPivot.add(bt);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 4, 10), brass); lip.rotation.x = Math.PI / 2; lip.position.y = -0.33; bellPivot.add(lip);
  const clap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), lp(0x333333)); clap.position.y = -0.33; bellPivot.add(clap);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, bellPivot };
}

function makeTube() {
  const g = new THREE.Group(); const metal = new THREE.MeshStandardMaterial({ color: 0x8c949a, metalness: 0.6, roughness: 0.35, flatShading: true });
  const len = -CB - CH + 0.5; // from lid to 0.5 above ground
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 8), metal); pipe.position.y = len / 2; g.add(pipe);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.08, 0.22, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x8c949a, metalness: 0.6, roughness: 0.35, flatShading: true, side: THREE.DoubleSide })); funnel.position.y = len + 0.08; g.add(funnel);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), metal); ring.position.y = 0.03; g.add(ring);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.len = len; return g;
}

function makeShovel() {
  const g = new THREE.Group();
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 5), lp(0x8a6a44)); h.position.y = -0.3; g.add(h);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.03), lp(0x7c838a, { metalness: 0.5, roughness: 0.4 })); b.position.y = -1.0; g.add(b);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
function makeLantern() {
  const g = new THREE.Group(); const iron = lp(0x2a2a2a);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 4), iron); top.position.y = -0.05; top.rotation.y = Math.PI / 4; g.add(top);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.13), new THREE.MeshStandardMaterial({ color: 0xffe3a0, emissive: 0xffb040, emissiveIntensity: 2.5, flatShading: true })); glass.position.y = -0.17; g.add(glass);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.16), iron); base.position.y = -0.27; g.add(base);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 4, 8, Math.PI), iron); handle.position.y = -0.01; g.add(handle);
  return g;
}

// ---------- post with motion blur ----------
const BlurShader = {
  uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv;
    void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }`,
};
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, vec3(1.0), flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }`,
};

// ---------- camera keys: [t, pos, target, fov] ----------
const CK = [
  [0.0, [GX - 0.55, CB + 0.4, 3.9], [GX - 0.55, CB + 0.15, CZ], 40],
  [1.85, [GX - 0.45, CB + 0.45, 4.8], [GX - 0.45, CB + 0.17, CZ], 40],
  [2.9, [FX + 0.95, 1.45, 8.2], [FX + 0.95, 0.95, CZ], 40, 'whip'],
  [4.6, [FX + 0.95, 1.35, 6.5], [FX + 0.95, 0.95, CZ], 40],
  [6.3, [FX + 0.1, 0.95, 6.9], [FX + 0.1, 0.55, CZ], 40],
  [7.6, [FX - 0.25, 1.55, 10.6], [FX - 0.25, 1.0, CZ], 40],
  [9.5, [FX - 0.2, 1.5, 10.2], [FX - 0.2, 0.95, CZ], 40],
  [10.6, [FX, 1.2, 6.8], [FX, 0.5, CZ], 40],
  [10.95, [FX, 1.2, 6.7], [FX, 0.5, CZ], 40],
  [12.15, [GX, 1.2, 8.2], [GX, -0.3, CZ], 40, 'whip'],
  [13.0, [GX, 0.2, 8.4], [GX, -1.0, CZ], 40],
  [14.45, [GX, -1.75, 9.6], [GX, -1.85, CZ], 40],
  [15.3, [GX - 0.45, CB + 0.42, 4.5], [GX - 0.45, CB + 0.15, CZ], 40],
  [16.2, [GX - 0.35, CB + 0.42, 4.8], [GX - 0.35, CB + 0.15, CZ], 40],
  [17.4, [GX - 2.0, CB + 1.2, 10.6], [GX - 2.0, CB + 1.0, CZ], 40],
  [18.35, [GX - 1.9, CB + 1.25, 10.8], [GX - 1.9, CB + 1.05, CZ], 40],
  [19.2, [GX, -1.55, 11.2], [GX, -1.6, CZ], 40],
  [20.9, [GX - 0.1, -1.55, 10.8], [GX - 0.1, -1.6, CZ], 40],
  [21.9, [GX - 0.6, -1.6, 7.6], [GX - 0.6, -1.7, CZ], 40],
  [23.7, [GX - 0.6, CB + 0.6, 5.0], [GX - 0.6, CB + 0.45, CZ], 40],
  [24.5, [GX - 0.15, CB + 0.55, 4.7], [GX - 0.15, CB + 0.45, CZ], 40],
  [25.7, [GX - 0.15, CB + 0.75, 4.9], [GX - 0.15, CB + 0.6, CZ], 40],
  [27.3, [GX - 0.1, 0.95, 5.1], [GX - 0.1, 0.85, CZ], 40],
  [28.0, [GX - 0.05, 1.0, 5.2], [GX - 0.05, 0.9, CZ], 40],
  [28.75, [GX + 0.85, -0.9, 13.0], [GX + 0.85, -0.9, CZ], 40],
  [31.0, [GX + 0.85, -0.85, 12.6], [GX + 0.85, -0.85, CZ], 40],
  [32.6, [GX + 0.7, -0.6, 10.0], [GX + 0.7, -0.6, CZ], 40],
  [34.5, [GX + 0.7, -0.55, 9.4], [GX + 0.7, -0.55, CZ], 40],
];
function camAt(t) {
  if (t <= CK[0][0]) return CK[0];
  for (let i = 0; i < CK.length - 1; i++) {
    const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) {
      const u = (t - a[0]) / (b[0] - a[0]);
      const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
    }
  }
  return CK[CK.length - 1];
}

export async function init(renderer, W, H, Q) {
  // fonts for HUD + in-world signs
  for (const f of ['montserrat-cyrillic-800-normal', 'montserrat-latin-800-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe6f5, 30, 140);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 2000);
  const camPrev = cam.clone();
  scene.add(cam);
  const sky = makeSky(); scene.add(sky);

  // lights
  const hemi = new THREE.HemisphereLight(0xdfeeff, 0x7a5a3a, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-9, 14, 15); sun.target.position.set(0, -1.5, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(10, 4, 20); scene.add(fill);
  const coffinLight = new THREE.PointLight(0xc8d4ff, 0, 5, 1.4); scene.add(coffinLight);
  const nLight = new THREE.PointLight(0xc8d4ff, 0, 4.5, 1.4); nLight.position.set(NX1, NB1 + 0.45, CZ + 1.4); scene.add(nLight);
  const lanternLight = new THREE.PointLight(0xffa850, 0, 9, 1.4); scene.add(lanternLight);
  const lampLight = new THREE.PointLight(0xffc070, 0, 9, 1.5); scene.add(lampLight);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: 0xf4f0dc, fog: false, transparent: true, opacity: 0 })); moon.position.set(-60, 120, -500); scene.add(moon);
  const starsG = new THREE.BufferGeometry(); { const p = []; const r = rng(5); for (let i = 0; i < 400; i++) { const a = r() * Math.PI - Math.PI, e = 0.15 + r() * 1.2; p.push(Math.cos(a) * 800 * Math.cos(e), Math.sin(e) * 800, Math.sin(a) * 800 * Math.cos(e) - 100); } starsG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); }
  const stars = new THREE.Points(starsG, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false })); scene.add(stars);

  // ---------- ground: cutaway soil ----------
  const soilMap = soilTex('#c08454', 3); soilMap.repeat.set(1, 1);
  const soilM = new THREE.MeshStandardMaterial({ map: soilMap, vertexColors: true, roughness: 0.95 });
  const depthCol = (x, y) => { const k = clamp(-y / 7); const c = new THREE.Color().lerpColors(new THREE.Color(0xffd2a8), new THREE.Color(0xb8724a), k); if (y > -0.45) c.lerp(new THREE.Color(0x9a6a48), clamp((y + 0.45) / 0.45) * 0.6); return c; };
  const backCol = (x, y) => depthCol(x, y).multiplyScalar(0.7);
  const X0 = -24, X1 = 24, Y0 = -8, ZB = -1.25;
  const holes = [
    { x0: PIT[0], x1: PIT[1], y0: CB - 0.02, y1: 0.01 },
    { x0: NX1 - CL / 2 - 0.12, x1: NX1 + CL / 2 + 0.12, y0: NB1 - 0.02, y1: NB1 + CH + 0.16 },
    { x0: NX2 - CL / 2 - 0.12, x1: NX2 + CL / 2 + 0.12, y0: NB2 - 0.02, y1: NB2 + CH + 0.16 },
  ];
  const xs = [X0, X1, ...holes.flatMap((h) => [h.x0, h.x1])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 1e-4) continue; const mx = (a + b) / 2;
    const hs = holes.filter((h) => h.x0 <= mx && h.x1 >= mx).sort((p, q) => p.y0 - q.y0);
    let y = Y0;
    for (const h of hs) { if (h.y0 > y) scene.add(worldBox(a, b, y, h.y0, ZB, 0, soilM, 2.2, depthCol)); y = h.y1; }
    if (y < 0) scene.add(worldBox(a, b, y, 0, ZB, 0, soilM, 2.2, depthCol));
  }
  const back = worldBox(X0, X1, Y0, 0, -30, ZB, soilM, 2.2, backCol); scene.add(back);
  // surface skins
  const cobT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6f6a64'; g.fillRect(0, 0, w, h); const r = rng(9); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(30,${6 + r() * 8}%,${48 + r() * 16}%)`; const ox = (y % 2) * 16; g.beginPath(); g.roundRect(x * 32 + ox + 2, y * 32 + 2, 28, 28, 8); g.fill(); } });
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5f8f3c'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? '#6fa046' : '#4f7d32'; g.fillRect(r() * w, r() * h, 3, 6); } });
  const cobM = new THREE.MeshStandardMaterial({ map: cobT, roughness: 0.9 });
  const grassM = new THREE.MeshStandardMaterial({ map: grassT, roughness: 0.95 });
  const SPLIT = 0.0; // street | cemetery
  const skin = (x0, x1, z0, z1, m, thick = 0.12, sc = 1.6) => { const b = worldBox(x0, x1, -thick, 0.02, z0, z1, m, sc); b.castShadow = false; scene.add(b); };
  skin(X0, SPLIT, ZB, 0.04, cobM); skin(X0, SPLIT, -30, ZB, cobM);
  skin(SPLIT, PIT[0], ZB, 0.04, grassM, 0.16, 2.5); skin(PIT[1], X1, ZB, 0.04, grassM, 0.16, 2.5); skin(SPLIT, X1, -30, ZB, grassM, 0.16, 2.5);
  // grass tufts along front edge of cemetery
  { const tuftM = lp(0x6a9a42); for (let i = 0; i < 70; i++) { const x = SPLIT + 0.2 + hash(i) * 23.5; if (x > PIT[0] - 0.1 && x < PIT[1] + 0.1) continue; const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16 + hash(i * 3) * 0.12, 3), tuftM); c.position.set(x, 0.08, -0.05 - hash(i * 7) * 1.1); scene.add(c); } }
  // far hills
  for (let i = 0; i < 7; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(30 + hash(i) * 20, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lp(new THREE.Color(0x7aa860).offsetHSL(0, -0.1, (hash(i * 3) - 0.5) * 0.08))); hl.position.set(-90 + i * 32, -6, -110 - hash(i * 5) * 40); hl.scale.y = 0.35; scene.add(hl); }

  // ---------- street (XIX c.) ----------
  const houses = [];
  [[-17.2, 3.6, 5.4, 0xb5563c, 0x4a3b36], [-13.3, 3.8, 6.4, 0xd6b47a, 0x5a4a40], [-9.3, 3.9, 5.2, 0x8a9aa6, 0x3f3a3a], [-5.3, 3.6, 6.0, 0xc4704f, 0x4a3b36], [-1.9, 2.8, 4.6, 0xe0cfa8, 0x5a4a40]].forEach(([x, w, h, c, rc], i) => { const hs = makeHouse(w, h, 3, c, rc, i + 1); hs.position.set(x, 0, -4.2); scene.add(hs); houses.push(hs); });
  const lamp = makeGasLamp(); lamp.position.set(FX + 2.3, 0, -1.7); scene.add(lamp); lampLight.position.set(FX + 2.3, 3.1, -1.4);
  { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.8, 8), lp(0x6e4a2a)); bar.position.set(FX - 3.4, 0.4, -1.9); bar.castShadow = true; scene.add(bar); const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.6), lp(0x9a7448)); crate.position.set(FX - 2.7, 0.27, -2.1); crate.rotation.y = 0.3; crate.castShadow = true; scene.add(crate); }
  // shop sign (easter egg)
  { const t = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#2b3a2c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8b04a'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#e8c85a'; g.textAlign = 'center'; g.font = '800 54px Mont'; g.fillText('ПОДПИШИСЬ', w / 2, 84); }, [1, 1]);
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.06), [lp(0x2b3a2c), lp(0x2b3a2c), lp(0x2b3a2c), lp(0x2b3a2c), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), lp(0x2b3a2c)]); s.position.set(-13.3, 2.6, -2.66); scene.add(s); }
  // trees behind street
  [[-20, -9, 5.5], [-11, -10, 6], [-3, -9.5, 5]].forEach(([x, z, h], i) => { const tr = makeTree(20 + i, h, 0x4f8a3a); tr.position.set(x, 0, z); scene.add(tr); });

  // ---------- cemetery ----------
  const fenceM = lp(0x1f2224, { metalness: 0.5, roughness: 0.5 });
  for (let x = 0.6; x < 23; x += 0.32) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 4), fenceM); b.position.set(x, 0.65, -5.6); scene.add(b); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), fenceM); tip.position.set(x, 1.35, -5.6); scene.add(tip); }
  for (const y of [0.25, 1.15]) { const r = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.05, 0.05), fenceM); r.position.set(11.8, y, -5.6); scene.add(r); }
  for (const x of [0.3, 1.9]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.45), lp(0x9b958a)); p.position.set(x, 1.1, -1.9); p.castShadow = true; scene.add(p); const c = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.4, 4), lp(0x8a847a)); c.position.set(x, 2.4, -1.9); c.rotation.y = Math.PI / 4; scene.add(c); }
  { const t = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e6e0d0'; g.textAlign = 'center'; g.font = '800 62px Mont'; g.fillText('КЛАДБИЩЕ', w / 2, 86); }); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.45), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); s.position.set(1.1, 2.25, -1.85); scene.add(s); const bar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.08), fenceM); bar.position.set(1.1, 2.0, -1.9); scene.add(bar); }
  const stones = [[3.2, -3.4, 'stone', 'ОН НЕ\nПОДПИСАЛСЯ'], [4.6, -2.7, 'cross'], [9.8, -3.1, 'stone'], [12.6, -2.6, 'cross'], [14.5, -3.6, 'stone'], [16.5, -2.4, 'stone'], [NX1, -1.05, 'stone', 'R.I.P.'], [NX2, -1.05, 'cross']];
  stones.forEach(([x, z, k, txt], i) => { const g = makeGravestone(k, i, txt); g.position.set(x, 0, z); g.rotation.y = (hash(i) - 0.5) * 0.25; scene.add(g); });
  [[13.5, -8, 6, 0x35602f], [4.5, -9, 5, 0x3d6a35], [19, -7.5, 5.5, 0x35602f]].forEach(([x, z, h, c], i) => { const tr = makeTree(40 + i, h, c); tr.position.set(x, 0, z); scene.add(tr); });
  [[8.5, -7, 6], [10.2, -9.5, 7], [17.5, -10, 6.5], [22, -6.5, 6]].forEach(([x, z, h], i) => { const p = makePine(60 + i, h); p.position.set(x, 0, z); scene.add(p); });
  { const dt = makeTree(77, 4.2, 0, true); dt.position.set(11.2, 0, -3.8); scene.add(dt); }
  // chapel
  { const ch = new THREE.Group(); const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 5), lp(0xd8d0c0)); wall.position.y = 2; ch.add(wall); const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 3.3, 5.2, 4), lp(0x6a4a3a)); roof.rotation.set(Math.PI / 2, Math.PI / 4, 0); roof.scale.set(1, 1, 0.5); roof.position.y = 4.9; ch.add(roof); const tw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3, 1.4), lp(0xd8d0c0)); tw.position.set(0, 5, 2.2); ch.add(tw); const sp = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.6, 4), lp(0x4a5a6a)); sp.position.set(0, 7.8, 2.2); sp.rotation.y = Math.PI / 4; ch.add(sp); ch.traverse((o) => { if (o.isMesh) o.castShadow = true; }); ch.position.set(15.5, 0, -16); scene.add(ch); }

  // neighbour (old) coffins with scratches
  const scratchT = scratchPadTex();
  const n1 = makeCoffin({ wood: 0x5c4634, woodD: 0x463424, pad: 0xd8c8a8 }); n1.group.position.set(NX1, NB1, CZ); n1.front.visible = false; scene.add(n1.group);
  n1.pad.material = new THREE.MeshStandardMaterial({ map: scratchT, roughness: 0.9 });
  const n2 = makeCoffin({ wood: 0x5a4030, woodD: 0x43301f, pad: 0xd0c0a0 }); n2.group.position.set(NX2, NB2, CZ); n2.front.visible = false; scene.add(n2.group);
  n2.pad.material = n1.pad.material;
  { const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 8), lp(0x3a3a3a)); hat.position.set(NX1 - 0.6, NB1 + 0.12, CZ); scene.add(hat); }
  { const web = canvasTex(128, 128, (g, w, h) => { g.strokeStyle = 'rgba(235,235,235,0.8)'; g.lineWidth = 1.5; for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 128, Math.sin(a) * 128); g.stroke(); } for (let r = 20; r < 128; r += 20) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI / 2); g.stroke(); } });
    for (const [x, y, ry] of [[NX1 + CL / 2 - 0.1, NB1 + CH - 0.07, 0], [NX2 - CL / 2 + 0.1, NB2 + CH - 0.07, 1]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: web, transparent: true, depthWrite: false })); p.position.set(x, y, CZ - 0.2); p.rotation.z = ry ? -Math.PI / 2 : Math.PI; p.scale.x = ry ? 1 : -1; scene.add(p); } }

  // hero coffin
  const cof = makeCoffin({ cross: true }); scene.add(cof.group);
  const fillM = new THREE.MeshStandardMaterial({ map: soilTex('#b07a4c', 8, '#6a4228', '#d09a68'), roughness: 1, color: 0xffd8b0 });
  const fillBox = new THREE.Mesh(new THREE.BoxGeometry(PIT[1] - PIT[0], 1, FILL_Z - ZB), fillM); fillBox.receiveShadow = true; fillBox.castShadow = true; scene.add(fillBox);
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, PIT[1] - PIT[0] - 0.1, 8, 1, false, 0, Math.PI), fillM); mound.rotation.set(0, 0, Math.PI / 2); mound.rotation.order = 'ZYX'; mound.position.set(GX, 0, CZ); mound.scale.set(1, 1, 1); mound.castShadow = true; scene.add(mound);
  const heroCross = makeGravestone('cross', 99); heroCross.position.set(GX - 0.15, 0, CZ - 0.45); scene.add(heroCross);
  const tube = makeTube(); tube.position.set(TUBE_X, CB + CH + 0.05, FILL_Z); scene.add(tube);
  const bp = makeBellPost(); bp.group.position.set(POST_X, 0, CZ); scene.add(bp.group);
  const ropeM = lp(0xf0d898, { emissive: 0x3a2a10 });
  const ropes = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 5), ropeM); m.castShadow = true; scene.add(m); return m; });
  const setSeg = (m, a, b) => { const d = b.clone().sub(a); const L = d.length(); m.visible = L > 0.005; m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, Math.max(L, 0.001), 1); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); };
  // dirt clods
  const clodM = lp(0x8a5a36);
  const clods = Array.from({ length: 18 }, (_, i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06 + hash(i) * 0.06, 0), clodM); m.castShadow = true; scene.add(m); m.visible = false; return m; });

  // ---------- characters ----------
  const hero = new Char3D({ coat: '#7d5634', pants: '#3f3933', shoes: '#4a3020', hat: 'flatcap', hatColor: '#55524c', stubble: true, skinDirt: true, scarf: '#8a3a2e', cuff: '#5e3f25',
    patches: [[0.1, 0.22, 0.12, 0.13, '#5a6a3a', 0.25], [-0.13, 0.46, 0.09, 0.09, '#a0784a', -0.3]], patchLeg: '#6b5a40' });
  const gent = new Char3D({ coat: '#2e4a3c', pants: '#4b4f55', shoes: '#1f1f22', hat: 'tophat', hatColor: '#1b1b1d', mustache: '#3a2418', hair: '#3a2418', buttons: '#d8b040', coatLen: 0.4 });
  const lady = new Char3D({ coat: '#7a3d6a', skirt: '#7a3d6a', hat: 'bonnet', hatColor: '#e2b0c8', hair: '#a0522d', coatLen: 0, shoes: '#3a2a2a', cuff: '#f0e0e8' });
  const guard = new Char3D({ coat: '#27344d', pants: '#27344d', shoes: '#1d1d20', hat: 'peaked', hatColor: '#27344d', mustache: '#d8d8d8', hair: '#9a9a9a', buttons: '#d8b040', coatLen: 0.36, cuff: '#3a4a66' });
  [hero, gent, lady, guard].forEach((c) => scene.add(c.group));
  const tophatRef = gent.head.children.filter((o) => o.isMesh && o.geometry.type === 'CylinderGeometry').slice(-3);
  const shovel = makeShovel(); guard.hands[0].add(shovel); shovel.rotation.set(0.3, 0, 0);
  const lantern = makeLantern(); scene.add(lantern);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.25, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, H); composer.addPass(grade);
  const hud = new HUD(renderer, W, H);

  // ---------- helpers ----------
  const tmpV = new THREE.Vector3();
  const LYING = Math.PI / 2;
  // place a lying (head toward -x) character so that body centre-line is at (x of feet, yCentre)
  function placeLying(c, feetX, yC, z, ang = LYING) { c.group.rotation.set(0, 0, ang); c.group.position.set(feetX, yC, z); }

  function heroUpdate(t) {
    let f = { eyes: 'open', mouth: 'flat', brow: null };
    let p = {};
    const coffinPos = coffinAt(t);
    if (t < 2.0) { // hook: in coffin, waking in the dark
      placeLying(hero, GX + FEET, CB + 0.07 + 0.36, CZ);
      p = { armR: [0, 0.05, 0], armL: [0, 0.05, 0], head: [0, 0, -0.6] };
      f = t < 0.55 ? { eyes: 'closed', mouth: 'flat' } : { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (t > 0.55) p.head = [0, 0, -0.6 + wobble(t, 0.55, 3, 5) * 0.15];
    } else if (t < 9.75) { // street
      const fall = seg(t, 5.55, 6.15);
      const sway = seg(t, 4.6, 5.55);
      p = { armR: [0.05, 0.12, 0], armL: [0.05, 0.12, 0], elbowR: 0.25, elbowL: 0.25, spine: [0.08, 0, 0], head: [0.12, 0, 0] };
      p.spine[2] = Math.sin(t * 1.3) * 0.02; p.head[2] = Math.sin(t * 1.1) * 0.04; p.hipY = Math.sin(t * 2.2) * 0.008;
      if (t > 3.9 && t < 4.9) { const k = smooth(seg(t, 3.9, 4.2)) * (1 - smooth(seg(t, 4.6, 4.9))); p.armR = [1.6 * k + 0.05, 0.1, 0]; p.elbowR = 0.25 + 1.9 * k; p.head = [0.12 - 0.2 * k, 0, 0]; } // wipes forehead
      if (sway > 0) { const s = Math.sin((t - 4.6) * 7) * sway; p.spine = [0.08, 0, s * 0.16]; p.head = [0.2 * sway, 0, s * 0.3]; p.kneeR = 0.25 * sway; p.kneeL = 0.25 * sway; p.legR = [0.12 * sway, 0.02]; p.legL = [0.12 * sway, 0.02]; p.hipY = -0.08 * sway; }
      if (t < 3.0) f = { eyes: 'half', mouth: 'frown', brow: 'worried' };
      else if (t < 4.6) f = { eyes: 'half', mouth: 'wavy', brow: 'worried' };
      else if (t < 5.7) f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' };
      else f = { eyes: 'x', mouth: 'wavy' };
      const ang = LYING * easeIn(fall) + wobble(t, 6.15, 3, 7) * 0.05;
      const feetX = FX + 0.95; // pivot: feet stay roughly in place
      hero.group.rotation.set(0, 0, ang);
      hero.group.position.set(feetX - Math.sin(ang) * 0.0, Math.sin(ang) * 0.32 + (fall >= 1 ? Math.abs(wobble(t, 6.15, 3, 8)) * 0.08 : 0), CZ);
      if (fall > 0) { p.armR = [0.1, 0.12 + fall * 0.5, 0]; p.armL = [0.1, 0.12 + fall * 0.4, 0]; p.kneeR = 0.25 * (1 - fall); p.kneeL = 0.25 * (1 - fall); p.legR = [0.1, 0.06]; p.legL = [0.05, 0.1]; p.spine = [0, 0, 0]; p.head = [0, 0, -0.45 * fall]; p.hipY = 0; }
    } else { // in the coffin
      const inK = smooth(seg(t, 9.85, 10.35));
      const base = coffinPos;
      const yIn = base.y + 0.07 + 0.36;
      const streetY = 0.32;
      if (t < 10.35) { placeLying(hero, FX + 0.95, lerp(streetY, yIn, inK) + Math.sin(inK * Math.PI) * 0.35, CZ); hero.group.position.x = lerp(FX + 0.95, base.x + FEET, inK); }
      else placeLying(hero, base.x + FEET, yIn, CZ);
      p = { armR: [0, 0.05, 0], armL: [0, 0.05, 0], head: [0, 0, -0.6 * smooth(seg(t, 10.0, 10.4))] };
      f = { eyes: 'x', mouth: 'wavy' };
      if (t > 10.3) f = { eyes: 'closed', mouth: 'flat' };
      // wake + knock
      if (t >= 14.9) f = { eyes: 'wide', mouth: 'scream', brow: 'worried' };
      if (t >= 15.55 && t < 16.4) { const kk = (t - 15.55) / 0.85; const knock = Math.abs(Math.sin(kk * Math.PI * 4)); p.armL = [0.15, 0.12 + knock * 0.26, 0]; p.elbowL = 1.6 - knock * 0.6; p.armR = [0.5, 0.0, 0]; p.elbowR = 1.9; f = { eyes: 'squeeze', mouth: 'scream', brow: 'angry' }; }
      if (t >= 16.4) f = { eyes: 'wide', mouth: 'frown', brow: 'worried' };
      if (t >= 18.5) f = { eyes: 'open', mouth: 'o', brow: 'up' };
      if (t >= 22.6) f = { eyes: 'closed', mouth: 'blow', brow: null };
      if (t >= 23.4) f = { eyes: 'happy', mouth: 'smile' };
      if (t >= 24.3) { const k = smooth(seg(t, 24.3, 24.8)); p.armL = [0.15, 0.04 + 0.1 * k, 0]; p.elbowL = 0.15 + 1.2 * k; f = { eyes: 'open', mouth: 'smile', brow: null }; p.head = [0, 0, -0.6 - 0.1 * k]; }
      if (t >= 28.7 && t < 30.1) { const kk = (t - 28.7) / 1.4; const tug = Math.max(0, Math.sin(kk * Math.PI * 5)); p.armL = [0.15, 0.06 + tug * 0.2, 0]; p.elbowL = 1.35 - tug * 0.7; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      if (t >= 30.1) { p.armL = [0.15, 0.1, 0]; p.elbowL = 1.35; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; }
      if (t >= 32.45) { // stands up in the open grave and celebrates
        const k = easeOutBack(seg(t, 32.45, 33.0), 1.2), u = smooth(seg(t, 32.45, 32.9));
        hero.group.rotation.z = LYING * (1 - k);
        hero.group.position.set(lerp(base.x + FEET, GX + 0.3, u), lerp(yIn, base.y + 0.07, u), CZ);
        const j = Math.sin((t - 33.0) * 9) * smooth(seg(t, 33.0, 33.2));
        p = { armR: [0.2, 2.5 * u + j * 0.15, 0], armL: [0.2, 2.5 * u - j * 0.15, 0], elbowR: 0.3, elbowL: 0.3, head: [0, 0, -0.6 * (1 - u)], hipY: Math.abs(j) * 0.04 };
        f = { eyes: 'happy', mouth: 'grin' };
      }
    }
    hero.pose(p); hero.setFace(f);
  }

  function coffinAt(t) {
    // returns bottom-centre position of hero coffin
    if (t < 10.95) return V3(FX - 0.05, 0.03, CZ);
    if (t < 12.15) { const u = seg(t, 10.95, 12.15); const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; return V3(lerp(FX - 0.05, GX, k), 0.03 + Math.sin(k * Math.PI) * 1.4 + 0.25 * k, CZ); }
    const d = smoother(seg(t, 12.3, 13.15));
    return V3(GX, lerp(0.28, CB, d), CZ);
  }

  return {
    render(t) {
      // ---- day / night ----
      const night = t < 2.0 ? 1 : smooth(seg(t, 12.9, 14.6));
      sky.material.uniforms.top.value.setHex(0x4f9be8).lerp(new THREE.Color(0x0c1430), night);
      sky.material.uniforms.hor.value.setHex(0xf4e4c0).lerp(new THREE.Color(0x2a3a60), night);
      sky.material.uniforms.sunAmt.value = 1 - night;
      scene.fog.color.copy(sky.material.uniforms.hor.value);
      sun.intensity = lerp(2.9, 1.7, night); sun.color.setHex(0xffe6c0).lerp(new THREE.Color(0xa8b8ff), night);
      hemi.intensity = lerp(1.25, 0.95, night); hemi.color.setHex(0xdfeeff).lerp(new THREE.Color(0x7a8fd0), night); hemi.groundColor.setHex(0x7a5a3a).lerp(new THREE.Color(0x4a3a48), night);
      fill.intensity = lerp(0.55, 0.45, night);
      moon.material.opacity = night; stars.material.opacity = night * 0.9;
      lamp.userData.glass.material.emissiveIntensity = night * 3; lampLight.intensity = night * 6;
      houses.forEach((h) => h.children.forEach((o) => { if (o.userData.win) o.material.emissive?.setHex(0x000000); }));
      const heat = smooth(seg(t, 3.6, 4.4)) * (1 - smooth(seg(t, 6.2, 7.0)));
      grade.uniforms.tint.value.set(1 + heat * 0.08 - night * 0.06, 1 - heat * 0.02 - night * 0.02, 1 - heat * 0.08 + night * 0.06);
      grade.uniforms.time.value = t;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - 18.55) / 0.12) * 0.35;
      // dark in coffin during hook
      const hookDark = t < 2.0 ? 1 : 0;
      coffinLight.intensity = hookDark ? 1.6 : lerp(0, 1.5, smooth(seg(t, 13.6, 14.6)));
      nLight.intensity = smooth(seg(t, 16.2, 16.8)) * (1 - smooth(seg(t, 18.4, 18.9))) * 2.0;

      // ---- coffin ----
      const cp = coffinAt(t);
      cof.group.position.copy(cp);
      const lidOpen = t < 2.0 ? 0 : t < 10.45 ? 1 : t < 32.2 ? 1 - smooth(seg(t, 10.45, 10.75)) : smooth(seg(t, 32.2, 32.55));
      cof.lidPivot.rotation.x = -1.95 * lidOpen + (t > 10.75 && t < 11 ? wobble(t, 10.75, 6, 9) * 0.05 : 0);
      const coffinVisible = t < 2.0 || t > 9.75;
      cof.group.visible = coffinVisible;
      cof.group.scale.setScalar(t < 2.0 ? 1 : easeOutBack(seg(t, 9.75, 10.05)) || 0.001);
      cof.front.visible = t > 9.75 && t < 13.7 ? true : false;
      if (t > 13.4 && t < 13.7) cof.front.position.z = CD / 2 - 0.03 + smooth(seg(t, 13.4, 13.7)) * 0.6;
      else cof.front.position.z = CD / 2 - 0.03;
      if (t < 2.0) { cof.group.position.set(GX, CB, CZ); cof.front.visible = false; }

      // ---- burial fill ----
      let fillTop = CB + CH + 0.08; // empty
      if (t < 2.0) fillTop = 0;
      else if (t > 12.95) fillTop = lerp(CB + CH + 0.08, 0, smooth(seg(t, 12.95, 14.15)));
      if (t > 31.05) fillTop = lerp(0, CB + CH + 0.08, smooth(seg(t, 31.05, 32.25)));
      const fb = CB + CH + 0.08; const fh = Math.max(0.001, fillTop - fb);
      fillBox.visible = fh > 0.01; fillBox.scale.y = fh; fillBox.position.set(GX, fb + fh / 2, (ZB + FILL_Z) / 2);
      const moundK = t < 2.0 ? 1 : t < 31.05 ? easeOutBack(seg(t, 14.0, 14.3)) : 1 - smooth(seg(t, 31.05, 31.4));
      mound.visible = moundK > 0.01; mound.scale.set(Math.max(0.001, moundK) * 0.55, 1, 1);
      const crossK = t < 2.0 ? 1 : easeOutBack(seg(t, 14.15, 14.45));
      heroCross.visible = crossK > 0.01; heroCross.scale.setScalar(Math.max(0.001, crossK));
      // safety coffin parts
      const tubeK = t < 2.0 ? 1 : smooth(seg(t, 18.9, 19.6));
      tube.visible = tubeK > 0.01; tube.scale.set(1, Math.max(0.001, tubeK), 1); tube.position.y = CB + CH + 0.05;
      if (t > 32.2) { tube.visible = true; }
      const postK = t < 2.0 ? 1 : easeOutBack(seg(t, 19.55, 19.95));
      bp.group.visible = postK > 0.01; bp.group.scale.setScalar(Math.max(0.001, postK));
      const ring = t > 28.75 && t < 30.6 ? Math.sin((t - 28.75) * 2 * Math.PI * 3.2) * 0.55 * (1 - seg(t, 30.1, 30.6)) : 0;
      bp.bellPivot.rotation.z = ring;
      // during the hook, the tube etc. would spoil the reveal: hide
      if (t < 2.0) { tube.visible = false; bp.group.visible = false; heroCross.visible = true; }

      // ---- characters ----
      heroUpdate(t);
      // gentleman: walks in from left, looks, raises hat
      gent.group.visible = t > 6.0 && t < 11.2;
      if (gent.group.visible) {
        const x0 = FX - 4.8, x1 = FX - 2.1; const u = seg(t, 6.2, 7.6); const dist = (x1 - x0) * smooth(u);
        gent.group.position.set(x0 + dist, 0, CZ - 0.15); gent.group.rotation.set(0, lerp(Math.PI / 2, 0.35, smooth(seg(t, 7.3, 7.7))), 0);
        let p = u < 1 ? mixPose(walkPose(dist / 0.55 * Math.PI, 0.42), {}, 0) : {};
        if (u >= 1) p = { armR: [0.1, 0.1, 0], armL: [0.1, 0.1, 0] };
        if (t > 7.6 && t < 8.3) p = { armR: [0.6, 0.2, 0], elbowR: 1.9, head: [0.25, 0, 0], spine: [0.25, 0, 0] }; // bends, looks
        let hatLift = 0;
        if (t > 8.3) { const k = smooth(seg(t, 8.3, 8.6)) * (1 - smooth(seg(t, 9.4, 9.7))); p = { armR: [2.5 * k + 0.1, 0.25, 0], elbowR: 0.9 * k + 0.1, head: [0.3 * k, 0, 0], spine: [0.15 * k, 0, 0] }; hatLift = k; }
        gent.pose(p);
        gent.setFace(t > 7.6 && t < 8.3 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : t > 8.3 ? { eyes: 'closed', mouth: 'frown', brow: 'worried' } : { eyes: 'open', mouth: 'flat' });
        tophatRef.forEach((m) => { m.position.y = m.userData.y0 ?? (m.userData.y0 = m.position.y); m.position.y = m.userData.y0 + hatLift * 0.22; m.position.z = hatLift * 0.15; });
      }
      lady.group.visible = t > 6.4 && t < 11.2;
      if (lady.group.visible) {
        const x0 = FX + 4.4, x1 = FX + 1.75; const u = seg(t, 6.55, 7.9); const dist = (x0 - x1) * smooth(u);
        lady.group.position.set(x0 - dist, Math.abs(Math.sin(dist / 0.5 * Math.PI)) * 0.03 * (u < 1 ? 1 : 0), CZ - 0.25); lady.group.rotation.set(0, lerp(-Math.PI / 2, -0.4, smooth(seg(t, 7.6, 8.0))), 0);
        let p = u < 1 ? walkPose(dist / 0.45 * Math.PI, 0.3) : { armR: [0.3, 0.1, 0], armL: [0.3, 0.1, 0], elbowR: 1.2, elbowL: 1.2 };
        if (t > 8.0 && t < 9.6) p = { armR: [1.4, 0.15, 0], elbowR: 1.9, armL: [0.4, 0.1, 0], elbowL: 1.4, head: [0.1, 0, 0.15] };
        if (t > 8.45 && t < 9.3) p = { armR: [0.4, 0.1, 0], elbowR: 0.4, armL: [1.2, 0.3, 0], elbowL: 0.3, head: [0, 0.1, 0] }; // waves hand: "dead"
        lady.pose(p);
        lady.setFace(t > 7.9 && t < 8.45 ? { eyes: 'wide', mouth: 'scream', brow: 'worried' } : t > 8.45 ? { eyes: 'half', mouth: 'frown', brow: 'flat' } : { eyes: 'open', mouth: 'flat' });
      }
      // guard: runs in with lantern, digs
      guard.group.visible = t > 29.6;
      let lanternPos = null;
      if (guard.group.visible) {
        const x0 = GX + 6.5, x1 = POST_X + 0.85; const u = seg(t, 29.7, 30.75); const dist = (x0 - x1) * easeOut(u);
        guard.group.position.set(x0 - dist, 0, CZ - 0.2); guard.group.rotation.set(0, u < 1 ? -Math.PI / 2 : lerp(-Math.PI / 2, -0.25, smooth(seg(t, 30.75, 30.95))), 0);
        let p = u < 1 ? walkPose(dist / 0.7 * Math.PI, 0.6, 1) : { armR: [0.3, 0.15, 0], armL: [0.5, 0.15, 0], elbowL: 1.3 };
        guard.setFace(t < 30.8 ? { eyes: 'open', mouth: 'open', brow: 'up' } : t < 31.05 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'squeeze', mouth: 'grin', brow: 'angry' });
        shovel.visible = t > 30.95;
        if (t > 31.05 && t < 32.35) { const d = (t - 31.05) * 3.2; const s = Math.sin(d * Math.PI * 2); p = { armR: [1.0 + s * 0.5, 0.2, 0], elbowR: 0.6, armL: [1.2 + s * 0.4, -0.1, 0], elbowL: 0.8, spine: [0.45 + s * 0.15, 0, 0], kneeR: 0.4, kneeL: 0.4, legR: [0.4, 0.05], legL: [0.2, 0.05], hipY: -0.12, head: [-0.2, 0, 0] }; }
        if (t >= 32.35) { p = { armR: [0.4, 0.2, 0], elbowR: 0.4, armL: [2.6, 0.3, 0], elbowL: 0.2, head: [0.15, 0, 0] }; guard.setFace({ eyes: 'happy', mouth: 'grin' }); }
        guard.pose(p);
        guard.group.updateMatrixWorld(true);
        if (t < 30.95) { guard.hands[1].getWorldPosition(tmpV); lanternPos = tmpV.clone(); }
        else lanternPos = V3(POST_X + 1.35, 0.3, CZ - 0.1);
      }
      if (lanternPos) { lantern.visible = true; lantern.position.copy(lanternPos); lantern.rotation.z = t < 30.95 ? Math.sin(t * 14) * 0.25 : 0; lanternLight.position.copy(lanternPos).add(V3(0, -0.1, 0.4)); lanternLight.intensity = 9; }
      else { lantern.visible = false; lanternLight.intensity = 0; }
      coffinLight.position.set(cp.x - 0.2, cp.y + 0.4, CZ + 1.5);

      // ---- rope ----
      hero.group.updateMatrixWorld(true);
      const hand = hero.hands[1].getWorldPosition(new THREE.Vector3());
      const ropeK = t < 2.0 ? 1 : (t > 24.5 ? smooth(seg(t, 24.5, 25.6)) : 0);
      const pts = [hand, V3(TUBE_X + 0.03, CB + CH - 0.02, FILL_Z + 0.03), V3(TUBE_X + 0.03, 0.55, FILL_Z + 0.03), V3(BELL.x, 1.25, BELL.z)];
      pts[3].x += Math.sin(ring) * 0.33; pts[3].y = 1.57 - Math.cos(ring) * 0.33;
      if (t < 2.0) ropeK === 1;
      const segLens = [0, 1, 2].map((i) => pts[i].distanceTo(pts[i + 1])); const total = segLens.reduce((a, b) => a + b, 0);
      let rem = ropeK * total;
      for (let i = 0; i < 3; i++) { const L = segLens[i]; const k = clamp(rem / L); rem -= L; const b = pts[i].clone().lerp(pts[i + 1], k); setSeg(ropes[i], pts[i], b); ropes[i].visible = k > 0.001 && (t > 24.5 || t < 2.0) && t < 32.3; }
      ropes[3].visible = false;
      if (t < 2.0) ropes.forEach((r) => (r.visible = false));

      // ---- dirt clods (burial + digging) ----
      clods.forEach((c, i) => {
        let vis = false;
        const ph = (i * 0.137) % 1;
        if (t > 12.95 && t < 14.1) { const u = ((t - 12.95) * 1.6 + ph) % 1; vis = true; c.position.set(GX + (hash(i) - 0.5) * 2.2, 1.2 - u * u * (1.2 - fillTop + 0.2), CZ + (hash(i * 3) - 0.5) * 0.6); }
        if (t > 31.1 && t < 32.4) { const u = ((t - 31.1) * 1.8 + ph) % 1; vis = true; const x0 = GX + (hash(i) - 0.5) * 1.6; c.position.set(x0 + u * 2.4, fillTop + 0.2 + u * 2.6 - u * u * 3.2, CZ + (hash(i * 3) - 0.5) * 0.6); }
        c.visible = vis; c.rotation.set(t * 3 + i, t * 2, 0);
      });

      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t);
      const [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov; cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix();
      cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      // motion blur vector: where the focus point was last frame in this frame's screen
      const fp = V3(...ct1); const a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = t > 5.95 && t < 6.5 ? wobble(t, 6.15, 9, 9) * 0.05 : 0;
      cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5);
      // also blur by zoom (dolly) - ignore; clamp
      if (vel.length() > 0.08) vel.setLength(0.08);
      blur.uniforms.vel.value.copy(vel.length() > 0.003 ? vel.multiplyScalar(-1.2) : vel.set(0, 0));
      blur.enabled = vel.length() > 0.003;

      composer.render();
      hud.draw(t, cam, { hero, gent, lady, guard, hand, BELL, TUBE_X, CB, CH, CZ, GX, NX1, NB1, FX, cp, fillTop, ring, scene });
    },
  };
}
