// «Как не утонуть» — cutaway lake (water section), plasticine hero, 9:16, 30 fps. Times = voice-over times (audio/drown_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D } from '../char3d.js';
import * as TX from '../tex.js';
import { DrownHUD } from './drown_hud.js';
import { makePalm } from './raft_models.js';
import { V3, sm, metal, box, cyl, shadowAll, makePier, makeTower, makeBoat, makeBuoy, makePhone, makeBinoculars, makeLungs, makeFish, makeSeaweed, makeStarfish, makeShell } from './drown_models.js';

export const DURATION = 42.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override time

// ---------- layout: section plane z = ZC, water level y = 0 ----------
const ZC = 1.0;
const HX = 0.6; // where the hero floats
const PX1 = -0.5, PH = 0.85; // pier end, deck height
function terrain(x, z) {
  const k = smooth(seg(x, -9.0, -3.2));
  const beach = 0.55 + 0.05 * Math.sin(x * 1.1 + z * 0.7) - clamp((x + 12) * 0.03, -0.2, 0.2);
  const bed = -3.45 + 0.12 * Math.sin(x * 1.3 + z * 0.9) + 0.08 * Math.sin(x * 0.5 - z * 0.6) - clamp((x - 4) * 0.04, 0, 1.0);
  return lerp(beach, bed, k);
}

// ---------- key times (voice) ----------
const T_CRACK = 0.12, T_FALL = 0.22, T_SPLASH = 0.72, T_SURF = 1.4, T_NOSWIM = 1.34, T_NOPANIC = 2.96,
  T_PANIC = 3.62, T_ARMS = 4.76, T_FAST = 5.6, T_FORCE = 6.36, T_SINK = 6.78, T_BOTTOM = 7.16, T_REW = 7.36, T_REW1 = 7.84,
  T_CALM = 8.32, T_AIR = 9.1, T_LUNGS = 9.86, T_FLOAT = 10.16, T_TODO = 11.42,
  T_S1 = 12.66, T_LEAN = 13.2, T_EARS = 14.18, T_S2 = 15.44, T_BREATH = 16.06, T_CHEST = 17.4, T_AIR2 = 18.42, T_SURFACE = 19.56,
  T_S3 = 20.8, T_ARMSOUT = 21.86, T_LEGSOUT = 22.22, T_SIDES = 22.6, T_MOVES = 22.96, T_SMALL = 23.54,
  T_LEGS = 26.38, T_LEGSDOWN = 26.66, T_NOPROB = 28.16, T_MAIN = 28.58, T_MOUTH = 29.22, T_NOSE = 29.56, T_ONTOP = 30.14,
  T_S4 = 30.98, T_SAVE = 31.72, T_BREATHE = 33.92, T_HELP = 34.84, T_CLOSE = 35.84, T_RESC = 37.28, T_NOTICE = 37.6, T_HELPED = 38.48, T_SUB = 38.94;
// state time: VHS rewind 7.36 → 7.84 plays the panic backwards to the moment before it
const stateT = (t) => { if (DBT) return DBT; if (t >= T_REW && t < T_REW1) { const u = seg(t, T_REW, T_REW1); return lerp(T_REW, 3.5, smooth(u)); } return t; };
const fullMode = (t) => t >= 21.0 && t < 26.1; // top-down shot: no cutaway

// ---------- waves ----------
function waveH(x, z, t, d = null) {
  let h = 0.035 * Math.sin(1.25 * x + 0.3 * z - 1.6 * t) + 0.025 * Math.sin(0.8 * z - 0.6 * x - 1.1 * t + 1.3) + 0.012 * Math.sin(2.6 * x + 1.9 * z - 2.8 * t);
  // ripples around the hero while panicking
  const pk = t > 0.7 && t < 7.0 ? (t > T_PANIC ? 1 : 0.4) * (1 - seg(t, 6.4, 7.0)) : 0;
  if (pk > 0) { const r = Math.hypot(x - HX, z); h += pk * 0.06 * Math.sin(r * 7 - t * 9) * Math.exp(-r * 0.7); }
  const dd = d ?? terrain(x, z);
  return h * clamp(-dd / 0.6, 0.0, 1);
}

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [-0.1, 2.15, 3.7], [-0.8, 1.85, 0.0], 40],
  [0.2, [-0.1, 2.1, 3.45], [-0.75, 1.8, 0.0], 40],
  [0.78, [0.95, 0.75, 4.7], [0.45, 0.05, 0.0], 44, 'whip'],
  [1.35, [0.85, 0.3, 4.5], [0.55, -0.45, 0.0], 44],
  [3.5, [0.9, 0.42, 4.0], [0.6, -0.15, 0.0], 42],
  [5.0, [1.0, 0.45, 3.5], [0.6, -0.1, 0.0], 41],
  [6.6, [0.9, 0.25, 3.9], [0.6, -0.45, 0.0], 42],
  [7.36, [0.8, -1.2, 4.4], [0.6, -2.1, 0.0], 44],
  [7.84, [0.9, 0.42, 4.0], [0.6, -0.15, 0.0], 42],
  [9.0, [0.8, 0.32, 3.0], [0.6, -0.12, 0.0], 40],
  [10.1, [0.75, 0.28, 2.6], [0.6, -0.1, 0.0], 40],
  [11.3, [1.4, 0.7, 4.6], [0.6, -0.25, 0.0], 44],
  [12.55, [3.2, 2.3, 6.6], [0.5, 0.0, 0.0], 44],
  [13.1, [0.8, 0.45, 4.4], [0.35, -0.1, 0.0], 42, 'whip'],
  [14.1, [0.6, 0.4, 4.0], [0.3, -0.1, 0.0], 42],
  [14.45, [0.12, 0.42, 2.0], [0.02, 0.05, 0.0], 36],
  [15.35, [0.18, 0.44, 1.95], [0.02, 0.05, 0.0], 36],
  [15.7, [0.9, 0.75, 3.8], [0.4, -0.05, 0.0], 42, 'whip'],
  [17.3, [0.8, 0.62, 3.4], [0.4, 0.0, 0.0], 42],
  [18.5, [0.55, 0.6, 2.6], [0.4, 0.0, 0.0], 40],
  [19.6, [0.65, 0.65, 2.8], [0.4, 0.0, 0.0], 40],
  [20.7, [1.2, 1.0, 4.4], [0.5, 0.0, 0.0], 44],
  [21.15, [0.55, 4.6, 1.2], [0.5, 0.0, 0.0], 44, 'whip'],
  [25.95, [0.55, 4.1, 1.0], [0.5, 0.0, 0.0], 44],
  [26.3, [1.2, 0.3, 4.6], [0.6, -0.5, 0.0], 44, 'whip'],
  [28.3, [1.0, 0.05, 4.4], [0.6, -0.6, 0.0], 44],
  [28.75, [0.95, 1.15, 0.95], [0.0, 0.1, 0.0], 36, 'whip'],
  [30.85, [1.0, 1.2, 1.05], [0.0, 0.1, 0.0], 36],
  [31.15, [1.3, 0.9, 4.4], [0.5, 0.0, 0.0], 44, 'whip'],
  [34.6, [1.1, 0.8, 3.9], [0.5, 0.1, 0.0], 42],
  [35.9, [1.7, 2.5, 6.8], [1.0, 0.2, -6.0], 46],
  [37.6, [1.6, 2.3, 6.3], [1.0, 0.2, -6.0], 46],
  [38.35, [2.5, 1.4, 4.4], [0.8, 0.3, -1.3], 44],
  [39.2, [2.0, 1.2, 4.4], [0.6, 0.55, -1.2], 42],
  [42.0, [2.4, 1.8, 6.0], [0.6, 0.6, -1.4], 44],
];
function camAt(t) {
  if (t <= CK[0][0]) return [CK[0][1], CK[0][2], CK[0][3]];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  const L = CK[CK.length - 1]; return [L[1], L[2], L[3]];
}

// ---------- rescue boat path ----------
const BOAT_STOP = [HX + 0.35, -3.3];
function boatPose(t) {
  if (t < 35.4) return null;
  let x, z; const bob = Math.sin(t * 2.2) * 0.03;
  if (t < T_NOTICE) { const u = seg(t, 35.4, T_NOTICE); x = 1.2 + Math.sin(u * 3) * 0.6; z = lerp(-42, -13, u); }
  else if (t < 37.78) { x = 1.2 + Math.sin(3) * 0.6; z = -13 + (t - T_NOTICE) * 6; }
  else { const u = smoother(seg(t, 37.78, 38.35)); x = lerp(1.2 + Math.sin(3) * 0.6 , BOAT_STOP[0], u); z = lerp(-13 + 0.18 * 6, BOAT_STOP[1], u); }
  return { x, z, y: bob, yaw: -Math.PI / 2, pitch: t > 37.78 && t < 38.4 ? 0.08 * Math.sin(seg(t, 37.78, 38.4) * Math.PI) : 0 };
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe8f2, 40, 170);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a8ee8) }, hor: { value: new THREE.Color(0xd8f0f8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.52,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.6); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe8f4ff, 0x9a8a60, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.7); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcdcff, 0.6); fill.position.set(6, 3, 20); scene.add(fill);
  const uwLight = new THREE.DirectionalLight(0x9ad8ff, 0.0); uwLight.position.set(0, -2, 10); scene.add(uwLight);

  // ---------- terrain (beach + lake bed), back half z <= ZC ----------
  const tSand = TX.sand(10);
  const sandM = new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 });
  const sandCol = (y, x, z) => { const c = new THREE.Color(); if (y > 0.05) { c.setRGB(1.0, 0.95, 0.84); const gr = clamp((x + 13) * -0.4) * (0.5 + 0.5 * Math.sin(x * 2.3 + z * 1.7)); c.lerp(new THREE.Color(0.55, 0.78, 0.38), gr * 0.7); } else if (y > -0.25) c.setRGB(0.82, 0.72, 0.56); else c.setRGB(0.86, 0.82, 0.66).lerp(new THREE.Color(0.5, 0.66, 0.55), clamp(-y / 3.5)); return c; };
  function heightGrid(x0, x1, z0, z1, nx, nz) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const y = terrain(x, z); p.setY(i, y); uv.setXY(i, x / 3, z / 3); const c = sandCol(y, x, z); cols.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
  }
  const terr = new THREE.Mesh(heightGrid(-30, 40, -60, ZC, 220, 90), sandM); terr.receiveShadow = true; scene.add(terr);
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { const m = new THREE.Mesh(heightGrid(-30, 40, ZC, ZC + 18, 220, 40), sandM); m.receiveShadow = true; FRONT.add(m); }
  // sand section face at z = ZC
  const SEC = new THREE.Group(); scene.add(SEC);
  { const nx = 300, x0 = -30, x1 = 40; const pos = [], col = [], uv = [], idx = [];
    for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx); const top = terrain(x, ZC); for (const [y, k] of [[top, 0], [top - 0.25, 1], [-9, 2]]) { pos.push(x, y, ZC); uv.push(x / 2.5, y / 2.5); const c = k === 0 ? sandCol(top, x, ZC) : new THREE.Color().lerpColors(new THREE.Color(0xe8d0a0), new THREE.Color(0x8a6a44), clamp((top - y) / 6)); if (k === 1) c.multiplyScalar(0.92); col.push(c.r, c.g, c.b); } if (i < nx) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tS = TX.soil(7, '#d0b080'); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tS.map, bumpMap: tS.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 })); SEC.add(m);
    const r = rng(14); const stM = sm(0xb8aa94, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 160; i++) { const x = -26 + r() * 60; const top = terrain(x, ZC); const y = top - 0.3 - Math.pow(r(), 1.2) * 5; if (y < -8.5) continue; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.07, 0), stM); s.position.set(x, y, ZC + 0.005); s.scale.z = 0.4; SEC.add(s); }
    for (let i = 0; i < 18; i++) { const x = -20 + r() * 40; const y = terrain(x, ZC) - 0.5 - r() * 3.5; const sh = makeShell(); sh.rotation.set(Math.PI / 2, 0, r() * 6); sh.position.set(x, y, ZC + 0.01); sh.scale.setScalar(0.8); SEC.add(sh); }
    // an old anchor in the section
    const an = new THREE.Group(); const am = metal(0x5a5048, 0.7); box(an, 0.06, 0.7, 0.06, am, 0, 0, 0); const arc = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 24, Math.PI), am); arc.rotation.z = Math.PI; arc.position.y = -0.18; an.add(arc); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 16), am); ring.position.y = 0.4; an.add(ring); an.position.set(3.4, -4.6, ZC - 0.12); an.rotation.z = 0.5; SEC.add(an); }

  // ---------- water ----------
  const CX = 0.3, CZ = 0.4; const NWX = 170; const WXW = CX * NWX;
  function waterGrid(z0, z1) { const nz = Math.round((z1 - z0) / CZ); const g = new THREE.PlaneGeometry(WXW, z1 - z0, NWX, nz); g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); g.userData.base = g.attributes.position.array.slice(); return g; }
  const waterM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.05, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false });
  const wBack = new THREE.Mesh(waterGrid(ZC - 26, ZC), waterM); wBack.renderOrder = 4; wBack.frustumCulled = false; scene.add(wBack);
  const wFront = new THREE.Mesh(waterGrid(ZC, ZC + 12), waterM); wFront.renderOrder = 4; wFront.frustumCulled = false; FRONT.add(wFront);
  const farSea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: 0x1f8ab0, roughness: 0.2 })); farSea.rotation.x = -Math.PI / 2; farSea.position.set(0, -0.06, -700 + ZC - 25.5); scene.add(farSea);
  const shallow = new THREE.Color(0x7ff0e0), mid = new THREE.Color(0x2ec0d0), deep = new THREE.Color(0x1478b0), foam = new THREE.Color(0xf4ffff);
  function updWater(mesh, ox, t) {
    const g = mesh.geometry, p = g.attributes.position, c = g.attributes.color, B = g.userData.base; const col = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = B[i * 3] + ox, z = B[i * 3 + 2]; const d = terrain(x, z); const y = waveH(x, z, t, d); p.setXYZ(i, x, y, z);
      const dep = y - d; if (dep < 0.0) col.copy(foam); else { col.copy(shallow).lerp(mid, clamp(dep / 1.6)).lerp(deep, clamp((dep - 1.6) / 2.2)); col.lerp(foam, Math.max(clamp((y - 0.06) / 0.12) * 0.6, clamp(1 - dep / 0.25) * 0.85)); }
      c.setXYZ(i, col.r, col.g, col.b); }
    p.needsUpdate = true; c.needsUpdate = true; g.computeVertexNormals();
  }
  const NCR = 8; const curtG = new THREE.BufferGeometry(); { const pos = new Float32Array((NWX + 1) * (NCR + 1) * 3), col = new Float32Array((NWX + 1) * (NCR + 1) * 3), idx = [];
    for (let i = 0; i < NWX; i++) for (let j = 0; j < NCR; j++) { const a = i * (NCR + 1) + j, b = a + NCR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    curtG.setAttribute('position', new THREE.BufferAttribute(pos, 3)); curtG.setAttribute('color', new THREE.BufferAttribute(col, 3)); curtG.setIndex(idx); }
  const curtM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const curt = new THREE.Mesh(curtG, curtM); curt.renderOrder = 5; curt.frustumCulled = false; scene.add(curt);
  const lineG = new THREE.BufferGeometry(); { const idx = []; for (let i = 0; i < NWX; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NWX + 1) * 2 * 3), 3)); lineG.setIndex(idx); }
  const surfLine = new THREE.Mesh(lineG, new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); surfLine.renderOrder = 6; surfLine.frustumCulled = false; scene.add(surfLine);
  const cTop = new THREE.Color(0x8af0ff), cBot = new THREE.Color(0x0a3a7a);
  function updCurtain(ox, t) {
    const p = curtG.attributes.position, c = curtG.attributes.color, lp = lineG.attributes.position; const col = new THREE.Color();
    for (let i = 0; i <= NWX; i++) { const x = (i - NWX / 2) * CX + ox; const d = terrain(x, ZC); const top = waveH(x, ZC, t, d); const bot = Math.min(d, top);
      for (let j = 0; j <= NCR; j++) { const u = j / NCR; const y = lerp(top, bot, u); const k = i * (NCR + 1) + j; p.setXYZ(k, x, y, ZC + 0.002); col.copy(cTop).lerp(cBot, clamp((top - y) / 4.5)); c.setXYZ(k, col.r, col.g, col.b); }
      lp.setXYZ(i * 2, x, top + 0.015, ZC + 0.004); lp.setXYZ(i * 2 + 1, x, top - (top > d + 0.03 ? 0.035 : 0), ZC + 0.004); }
    p.needsUpdate = true; c.needsUpdate = true; lp.needsUpdate = true; curtG.computeBoundingSphere();
  }
  let uwWall;
  { const g = new THREE.PlaneGeometry(400, 12, 1, 6); const cols = []; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const c = new THREE.Color(0x2a9ad0).lerp(new THREE.Color(0x0a3a6a), clamp((6 - y) / 12)); cols.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.translate(100, -6.3, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.position.z = -9; scene.add(m); uwWall = m; }
  const rayT = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(w * 0.2, 0, w * 0.6, h); });
  const rays = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6 + hash(i) * 0.7, 4), new THREE.MeshBasicMaterial({ map: rayT, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.geometry.translate(0, -2, 0); m.rotation.z = 0.35; m.renderOrder = 2; scene.add(m); rays.push(m); }

  // ---------- pier, beach, tower ----------
  const pier = makePier(-12, PX1, PH, 1.3, (x, z) => terrain(x, z)); scene.add(pier.group);
  const crackPl = pier.planks.slice(-2); // the end planks break
  const tower = makeTower(); tower.position.set(-11.5, terrain(-11.5, -4), -4); tower.rotation.y = 0.5; scene.add(tower);
  const palms = [[-14, -6, 4.4, 1, 0.3, 0.4], [-9.5, -7.5, 3.8, 2, 0.45, -0.6], [-16, -3, 3.6, 3, 0.5, 2.4]].map(([x, z, h, s, l, ry]) => { const p = makePalm(h, s, l); p.position.set(x, terrain(x, z) - 0.05, z); p.rotation.y = ry; scene.add(p); return p; });
  { // beach umbrella + a towel
    const u = new THREE.Group(); cyl(u, 0.025, 0.025, 2.0, sm(0xeeeeee), 0, 1.0, 0, 8); const cone = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.4, 12), canvasTex ? new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#3a9aff'; c.fillRect(i * w / 12, 0, w / 12 + 1, h); } }) }) : sm(0x3a9aff)); cone.position.y = 2.0; u.add(cone);
    u.position.set(-13.5, terrain(-13.5, -1.6), -1.6); u.rotation.z = 0.08; shadowAll(u); scene.add(u);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 1.6), new THREE.MeshStandardMaterial({ map: canvasTex(64, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffd21f' : '#ff5a7a'; c.fillRect(0, i * h / 8, w, h / 8 + 1); } }) })); tw.position.set(-12.6, terrain(-12.6, -2.2) + 0.02, -2.2); tw.rotation.y = 0.3; tw.receiveShadow = true; scene.add(tw); }
  // lake life
  const weeds = []; { const r = rng(55); for (let i = 0; i < 46; i++) { const x = -3 + r() * 16, z = 0.4 - r() * 6; const d = terrain(x, z); if (d > -1.2) continue; if (Math.abs(x - HX) < 0.9 && z > -0.8) continue; const w = makeSeaweed(0.5 + r() * 0.9, i); w.position.set(x, d, z); scene.add(w); weeds.push(w); }
    const rockM = sm(0x6a7a7a, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 30; i++) { const x = -3 + r() * 18, z = -r() * 6 + 0.6; const d = terrain(x, z); if (d > -1) continue; const s = 0.1 + r() * 0.3; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), rockM); st.position.set(x, d + s * 0.2, z); st.scale.y = 0.6; scene.add(st); }
    for (let i = 0; i < 8; i++) { const sf = makeStarfish([0xff6a4a, 0xffb02a, 0xff5a9a][i % 3]); const x = -2 + r() * 12, z = 0.0 + r() * 0.8; const d = terrain(x, z); if (d > -1) continue; sf.position.set(x, d + 0.02, z); sf.rotation.y = r() * 6; scene.add(sf); } }
  const fishes = []; for (let i = 0; i < 8; i++) { const f = makeFish([0xff9a1f, 0xffd21f, 0x4ac8ff, 0xff5a7a][i % 4], 0.8 + hash(i) * 0.5); scene.add(f); fishes.push(f); }

  // ---------- hero ----------
  const hero = new Char3D({ smooth: true, coat: '#ffb21f', pants: '#2f6ac8', shoes: '#f4f4f4', sole: '#d84a3a', coatLen: 0, hair: '#5a3018', skin: '#f2c49b', cuff: '#ffb21f' });
  scene.add(hero.group); hero.group.scale.setScalar(0.8);
  { // shorts: bare shins; palm-print stripe on the shirt
    for (const kn of hero.knees) kn.children.forEach((o) => { if (o.isMesh && o.material === hero.M.pants) o.material = hero.M.skin; });
    for (const th of hero.legs) { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 16), hero.M.pants); cuff.position.y = -0.4; th.add(cuff); }
    box(hero.spine, 0.44, 0.07, 0.02, sm(0x3aa8ff), 0, 0.36, 0.17); box(hero.spine, 0.44, 0.04, 0.02, sm(0xffffff), 0, 0.29, 0.17); }
  // lifeguards
  const guardOpt = { smooth: true, coat: '#e8302a', pants: '#ffd21f', shoes: '#222222', sole: '#111111', coatLen: 0, hat: 'peaked', hatColor: '#ffd21f', skin: '#e8b48a', hair: '#2a1a10' };
  const guard = new Char3D({ ...guardOpt }); const driver = new Char3D({ ...guardOpt, skin: '#c8906a', mustache: '#2a1a10' });
  for (const g of [guard, driver]) { g.group.scale.setScalar(0.8 / 1.35); box(g.spine, 0.3, 0.08, 0.02, sm(0xffffff), 0, 0.42, 0.17); const c = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), sm(0xffffff)); c.position.set(-0.1, 0.52, 0.168); g.spine.add(c); }
  const people = [hero, guard, driver];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // wet hair strands after the fall (flattened fringe)
  const lungs = makeLungs(); hero.spine.add(lungs); lungs.visible = false;
  const phone = makePhone(); scene.add(phone);
  const binos = makeBinoculars(); guard.hands[0].add(binos); binos.position.set(0.05, -0.06, 0.06); binos.visible = false;

  // ---------- boat, buoy, rope ----------
  const boat = makeBoat(); boat.scale.setScalar(1.35); scene.add(boat);
  boat.add(guard.group); guard.group.position.set(1.05, 0.28, 0.0); guard.group.rotation.y = Math.PI / 2;
  boat.add(driver.group); driver.group.position.set(-0.45, 0.28, 0.1); driver.group.rotation.y = Math.PI / 2;
  const buoy = makeBuoy(); scene.add(buoy);
  const ropeM = sm(0xf2e6c8); const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), ropeM); rope.geometry.translate(0, 0.5, 0); scene.add(rope);
  // the boat wake
  const foamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  const foams = new THREE.InstancedMesh(new THREE.CircleGeometry(0.22, 12), foamM, 90); foams.frustumCulled = false; foams.renderOrder = 6; scene.add(foams);

  // ---------- particles ----------
  const dropM = new THREE.MeshStandardMaterial({ color: 0xe8ffff, roughness: 0.1, transparent: true, opacity: 0.9 });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 8, 6), dropM, 600); drops.frustumCulled = false; drops.renderOrder = 7; scene.add(drops);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  const rings = []; for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 40), ringM.clone()); r.rotation.x = Math.PI / 2; r.renderOrder = 7; scene.add(r); rings.push(r); }
  const bubM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false });
  const bubs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), bubM, 200); bubs.frustumCulled = false; bubs.renderOrder = 3; scene.add(bubs);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.25, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new DrownHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- hero helpers ----------
  const skullW = () => { hero.group.updateMatrixWorld(true); return hero.skull.getWorldPosition(new THREE.Vector3()); };
  // rotate (yaw, then tilt back about world z by th), pose, then move the group so that the skull centre lands on (x, y, z)
  function placeHead(x, y, z, yaw, th, extraX = 0) {
    if (hero.group.parent !== scene) scene.add(hero.group);
    hero.group.rotation.set(extraX, yaw, th, 'ZYX'); hero.group.position.set(0, 0, 0);
    const s = skullW(); hero.group.position.set(x - s.x, y - s.y, z - s.z); hero.group.updateMatrixWorld(true);
  }
  const water = (x, z, t) => waveH(x, z, t);
  // calm-branch body: tilt angle, yaw, skull height above the water
  function calmBody(t) {
    let th = 0, yaw = 0.0, hy = 0.2;
    const lean = smoother(seg(t, T_LEAN, 14.2));
    th = lean * 1.42; yaw = lean * 1.1; hy = lerp(0.2, -0.04, lean) + 0.03 * smooth(seg(t, 15.4, 16.0)); th = lean * 1.36;
    if (t > T_LEGSDOWN) { const k = smooth(seg(t, T_LEGSDOWN, 27.6)) * (1 - smooth(seg(t, 30.9, 31.7)) * 0.55); th = lerp(1.36, 0.8, k); hy = lerp(-0.01, 0.07, k); }
    if (t > 38.75) { const k = smoother(seg(t, 38.75, 39.35)); th = lerp(th, 0, k); yaw = lerp(1.1, 0.25, k); hy = lerp(hy, 0.32, k); }
    return { th, yaw, hy, lean };
  }

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; lungs.visible = false;
    if (t < T_REW1) { // ---------- the wrong way (and its rewind) ----------
      const T = ts;
      if (T < T_FALL) { // selfie on the pier
        if (hero.group.parent !== scene) scene.add(hero.group);
        const x = -0.85, ry = 0.35; hero.group.position.set(x, PH + 0.035 - (T > T_CRACK ? easeIn(seg(T, T_CRACK, T_FALL)) * 0.12 : 0), 0); hero.group.rotation.set(0, ry, T > T_CRACK ? -seg(T, T_CRACK, T_FALL) * 0.25 : 0, 'ZYX');
        p = { armR: [2.0, 1.2, 0], elbowR: 0.1, armL: [0.6, 0.5, 0], elbowL: 1.6, head: [0.05, -0.15, 0.12], spine: [-0.05, 0, 0.05] }; f = { eyes: 'happy', mouth: 'grin' };
        if (T > T_CRACK) { p.armL = [1.5, 0.9, 0]; p.elbowL = 0.3; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      } else if (T < T_SPLASH) { // falling
        const u = seg(T, T_FALL, T_SPLASH); hero.group.position.set(lerp(-0.85, HX - 0.05, u), lerp(PH - 0.08, -0.55, easeIn(u)) + Math.sin(u * Math.PI) * 0.3, 0); hero.group.rotation.set(0, lerp(0.35, 0, u), -Math.sin(u * Math.PI) * 0.55, 'ZYX');
        const w = Math.sin(T * 40); p = { armR: [2.8, 0.7 + w * 0.3, 0], armL: [2.8, 0.7 - w * 0.3, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.7, 0.2], legL: [0.2, 0.2], kneeR: 0.8, kneeL: 0.3 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' };
      } else if (T < T_SURF) { // plunge, then pop up
        const u = seg(T, T_SPLASH, T_SURF); const y = u < 0.45 ? lerp(-0.2, -1.15, easeOut(u / 0.45)) : lerp(-1.15, 0.15, easeIn((u - 0.45) / 0.55)); placeHead(HX, y + water(HX, 0, t) * 0, 0, 0, 0);
        p = { armR: [2.6, 0.6, 0], armL: [2.6, 0.6, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.3, 0.15], legL: [-0.2, 0.15], kneeR: 0.5 }; f = { eyes: 'squeeze', mouth: 'blow', brow: 'worried' };
      } else if (T < T_PANIC) { // scared at the surface
        const b = Math.sin(T * 5) * 0.03; placeHead(HX, 0.15 + b + water(HX, 0, t), 0, 0, 0);
        const s = Math.sin(T * 6); p = { armR: [0.9 + s * 0.3, 0.9, 0], armL: [0.9 - s * 0.3, 0.9, 0], elbowR: 0.6, elbowL: 0.6, legR: [0.3 + s * 0.2, 0.1], legL: [0.3 - s * 0.2, 0.1], kneeR: 0.5, kneeL: 0.5, head: [-0.12, 0, 0] }; f = { eyes: 'wide', mouth: T > 1.9 ? 'o' : 'blow', brow: 'worried' };
        if (T < 1.75) f.eyes = 'squeeze';
      } else if (T < T_SINK) { // PANIC: flailing
        const tired = seg(T, 5.9, T_SINK); const a = T * (14 - tired * 6);
        const hy = 0.1 + Math.abs(Math.sin(T * 6.5)) * 0.14 * (1 - tired) - tired * 0.12; placeHead(HX, hy + water(HX, 0, t), 0, Math.sin(T * 3) * 0.2, Math.sin(T * 7) * 0.08);
        const amp = 1 - tired * 0.6;
        p = { armR: [2.4 + Math.sin(a) * 0.9 * amp, 0.7 + Math.cos(a) * 0.5 * amp, 0], armL: [2.4 - Math.sin(a + 1) * 0.9 * amp, 0.7 + Math.cos(a + 1) * 0.5 * amp, 0], elbowR: 0.4 + Math.abs(Math.sin(a)) * 0.6, elbowL: 0.4 + Math.abs(Math.cos(a)) * 0.6,
          legR: [0.4 + Math.sin(a * 0.8) * 0.5, 0.15], legL: [0.4 - Math.sin(a * 0.8) * 0.5, 0.15], kneeR: 0.7, kneeL: 0.7, head: [-0.25, Math.sin(T * 9) * 0.2, 0] };
        f = { eyes: 'wide', mouth: Math.sin(T * 11) > 0 ? 'scream' : 'open', brow: 'worried' };
        if (T > T_FORCE) f = { eyes: 'half', mouth: 'wavy', brow: 'worried' };
      } else { // out of strength: sinks to the bottom
        const u = seg(T, T_SINK, T_REW); placeHead(HX, lerp(-0.02, -1.95, easeIn(u) * 0.6 + u * 0.4), 0, 0, 0);
        p = { armR: [2.7, 0.5, 0], armL: [2.7, 0.5, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.1, 0.1], legL: [0.1, 0.1], kneeR: 0.2, kneeL: 0.2, head: [-0.3, 0, 0] }; f = { eyes: 'dizzy', mouth: 'o', brow: 'worried' };
      }
    } else { // ---------- the right way ----------
      const b = calmBody(t); const w0 = water(HX, 0, t); const bob = Math.sin(t * 1.6) * 0.015;
      let th = b.th, yaw = b.yaw, hy = b.hy + w0 + bob;
      // chest lift: arch back, body up a touch
      const chest = t > T_CHEST - 0.1 && t < 38.75 ? smooth(seg(t, T_CHEST - 0.1, T_CHEST + 0.5)) : 0;
      hy += chest * 0.015 * (t < T_LEGSDOWN ? 1 : 0.5);
      const breathe = Math.sin((t - T_BREATH) * 2.6); // slow breathing cycle
      const s = Math.sin(t * 2.4);
      if (t < T_LEAN) { // calm treading upright
        p = { armR: [0.7 + s * 0.25, 1.0, 0], armL: [0.7 - s * 0.25, 1.0, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.2 + s * 0.15, 0.12], legL: [0.2 - s * 0.15, 0.12], kneeR: 0.4, kneeL: 0.4, head: [-0.05, 0, 0] };
        f = { eyes: t < T_CALM + 0.3 ? 'closed' : 'open', mouth: t < T_AIR ? 'blow' : 'smile', brow: null };
        if (t >= T_TODO) f = { eyes: 'happy', mouth: 'smile' };
      } else { // lying back
        const k = b.lean; const star = smoother(seg(t, T_ARMSOUT, T_ARMSOUT + 0.35)), starL = smoother(seg(t, T_LEGSOUT, T_LEGSOUT + 0.35));
        const scull = t > T_MOVES && t < 38.75 ? Math.sin((t - T_MOVES) * 4.2) * (t < 26.1 ? 0.22 : 0.12) : 0;
        const armOut = lerp(1.0, 1.45, star), legOut = lerp(0.12, 0.55, starL);
        const cmp = 0.85 * k * (th / 1.42); p = { armR: [lerp(0.7, 0.15, k) + scull * 0.5 + cmp, armOut + scull, 0.3 * scull], armL: [lerp(0.7, 0.15, k) - scull * 0.5 - cmp, armOut - scull, -0.3 * scull], elbowR: 0.3, elbowL: 0.3,
          legR: [lerp(0.2, 0.05, k) + scull * 0.3, legOut + scull * 0.4], legL: [lerp(0.2, 0.05, k) - scull * 0.3, legOut - scull * 0.4], kneeR: 0.15, kneeL: 0.15,
          spine: [-chest * 0.12, 0, 0], head: [-(1.42 - th) * 0.75 * (t > T_LEGSDOWN ? 1 : 0) + chest * 0.12 - 0.12 * k, 0, 0] };
        f = { eyes: t < 14.0 ? 'open' : 'happy', mouth: 'smile', brow: null };
        if (t > T_BREATH && t < T_CHEST) f = { eyes: 'closed', mouth: breathe > 0 ? 'blow' : 'smile', brow: null };
        if (t > T_LEGS && t < T_NOPROB) f = { eyes: 'open', mouth: 'o', brow: 'up' };
        if (t > T_MAIN && t < T_S4) f = { eyes: 'happy', mouth: 'smile' };
        if (t > T_BREATHE && t < T_HELP) f = { eyes: 'closed', mouth: breathe > 0 ? 'blow' : 'smile', brow: null };
        if (t > T_HELP && t < 38.75) { const wv = Math.sin(t * 11); p.armL = [2.0, 0.4 + wv * 0.35, 0]; p.elbowL = 0.25; f = { eyes: 'open', mouth: Math.sin(t * 13) > -0.2 ? 'open' : 'smile', brow: 'up' }; }
        if (t > T_NOTICE && t < 38.75) f = { eyes: 'wide', mouth: 'grin', brow: 'up' };
        if (t >= 38.75) { const k2 = smoother(seg(t, 38.75, 39.35)); // into the lifebuoy, thumbs up
          p = { armR: [lerp(0.15, 0.9, k2), lerp(armOut, 1.25, k2), 0], armL: [lerp(0.15, 2.3, k2), lerp(armOut, 1.0, k2), 0], elbowR: lerp(0.3, 1.0, k2), elbowL: lerp(0.3, 0.15, k2), legR: [0.25 + s * 0.15, 0.15], legL: [0.25 - s * 0.15, 0.15], kneeR: 0.4, kneeL: 0.4, head: [-0.1, 0.25 * k2, 0.08] };
          f = { eyes: 'happy', mouth: 'grin' }; if (t > 40.3) { const j = Math.sin(t * 7) * 0.15; p.armL = [2.5 + j, 0.9, 0]; } }
      }
      placeHead(t < T_LEAN ? HX : HX - 0.55 * b.lean * (1 - smoother(seg(t, 38.75, 39.35))), hy, 0, yaw, th);
      // lungs (x-ray)
      const lungOn = (t > T_AIR - 0.05 && t < 11.35) || (t > T_AIR2 - 0.05 && t < 20.6);
      lungs.visible = lungOn; if (lungOn) { const inflate = t < 12 ? 0.5 + 0.5 * Math.sin((t - T_AIR) * 3.2) : 0.5 + 0.5 * breathe; const pop = easeOutBack(clamp((t < 12 ? t - T_AIR : t - T_AIR2) / 0.3), 2); lungs.userData.lobes.forEach((l) => l.scale.setScalar(Math.max(0.01, pop) * (0.9 + 0.18 * inflate))); }
    }
    hero.pose(p); hero.setFace(f);
  }

  function guardsUpdate(t, bp) {
    boat.visible = !!bp; guard.group.visible = driver.group.visible = !!bp; if (!bp) return;
    boat.position.set(bp.x, bp.y, bp.z); boat.rotation.set(0, bp.yaw, bp.pitch, 'YXZ');
    boat.userData.lamp.material.emissiveIntensity = Math.sin(t * 12) > 0 ? 3 : 0.3;
    driver.pose({ armR: [1.0, 0.2, 0], armL: [1.0, 0.2, 0], elbowR: 0.6, elbowL: 0.6 }); driver.setFace({ eyes: t > T_NOTICE ? 'open' : 'half', mouth: t > T_NOTICE ? 'grin' : 'smile', brow: t > T_NOTICE ? 'angry' : null });
    binos.visible = t < T_NOTICE + 0.2;
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null };
    if (t < T_NOTICE + 0.2) { p = { armR: [2.0, -0.35, 0], elbowR: 1.9, armL: [1.9, -0.3, 0], elbowL: 2.0, head: [0.05, 0, 0] }; f = { eyes: 'closed', mouth: 'flat' }; if (t > T_NOTICE) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    else if (t < 38.2) { p = { armR: [2.7, 0.3, 0], elbowR: 0.3, armL: [0.4, 0.3, 0] }; f = { eyes: 'wide', mouth: 'open', brow: 'angry' }; }
    else if (t < 38.45) { const u = seg(t, 38.2, 38.45); p = { armR: [lerp(3.2, 1.2, u), 0.3, 0], elbowR: 0.3, armL: [0.6, 0.3, 0], spine: [lerp(-0.2, 0.35, u), 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    else { p = { armR: [1.2, 0.2, 0], elbowR: 0.6, armL: [1.2, 0.2, 0], elbowL: 0.6, spine: [0.25, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; if (t > 39.6) { p.armL = [2.7, 0.4, 0]; p.elbowL = 0.2; } }
    guard.pose(p); guard.setFace(f);
  }

  return {
    render(t0) {
      const t = DBT || t0; const ts = stateT(t0); const full = fullMode(t) && !DBG;
      const [cpos, ctgt, fov] = camAt(t >= T_REW && t < T_REW1 ? ts : t);
      // ---- water ----
      const ox = Math.round(cpos[0] / CX) * CX;
      const wt = t >= T_REW && t < T_REW1 ? ts : t;
      updWater(wBack, ox, wt); FRONT.visible = full; SEC.visible = !full; curt.visible = !full; surfLine.visible = !full; if (full) updWater(wFront, ox, wt); else updCurtain(ox, wt);
      waterM.opacity = full ? 0.66 : 0.86;
      sun.target.position.set(ctgt[0], 0, ctgt[2]); sun.position.set(ctgt[0] - 9, 20, ctgt[2] + 12);
      const underwater = cpos[1] < 0.05; uwLight.intensity = underwater ? 1.2 : 0; uwWall.visible = cpos[1] < 1.6 && !full;
      weeds.forEach((w) => w.userData.sway(t));
      palms.forEach((p, i) => { p.userData.crown.rotation.z = Math.sin(t * 1.2 + i) * 0.04; });
      tower.userData.flag.rotation.y = Math.sin(t * 3) * 0.2;
      fishes.forEach((f, i) => { const r = 1.3 + hash(i) * 1.6; const sp = 0.4 + hash(i * 3) * 0.4; const a = t * sp + i * 0.8; const cx = HX + (hash(i * 5) - 0.4) * 5, cz = -0.8 - hash(i * 7) * 1.6; const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.3; const d = terrain(x, z); f.position.set(x, lerp(-1.4, Math.max(d + 0.3, -2.6), hash(i * 11)), Math.min(z, ZC - 0.3)); f.rotation.y = -a - Math.PI / 2; f.userData.tail.rotation.y = Math.sin(t * 12 + i) * 0.4; });
      rays.forEach((m, i) => { const x = Math.round(cpos[0]) - 4 + i * 1.1 + Math.sin(t * 0.4 + i) * 0.2; m.position.set(x, -0.05, -0.8 - hash(i) * 2); m.material.opacity = 0.16 + 0.08 * Math.sin(t * 1.3 + i * 2); m.visible = !full; });
      // ---- pier planks break ----
      { const T = t < T_REW1 ? ts : 99; crackPl.forEach((pl, i) => { pl.userData.p0 = pl.userData.p0 || pl.position.clone(); const u = seg(T, T_CRACK, T_CRACK + 0.35); pl.position.copy(pl.userData.p0); pl.rotation.set(0, 0, 0); if (T > T_CRACK) { if (i === 1) { pl.rotation.z = -easeOut(u) * 0.9; pl.position.y -= easeOut(u) * 0.12; } else { pl.rotation.z = -easeOut(u) * 0.25; } } }); }
      // ---- hero ----
      heroUpdate(t, ts);
      // ---- phone: in the hand → flies → plop → sinks ----
      { const T = t < T_REW1 ? ts : t; if (T < T_FALL) { hero.group.updateMatrixWorld(true); if (phone.parent !== hero.hands[0]) hero.hands[0].add(phone); phone.position.set(0, -0.08, 0.04); phone.rotation.set(-0.3, Math.PI, 0); phone.scale.setScalar(1.25); }
        else { if (phone.parent !== scene) scene.add(phone); phone.scale.setScalar(1); const u = seg(T, T_FALL, 1.05); const x0 = -0.55, y0 = 2.6;
          if (T < 1.05) { phone.position.set(lerp(x0, -0.05, u), lerp(y0, 0.0, u) + Math.sin(u * Math.PI) * 0.9, 0.2); phone.rotation.set(T * 9, T * 5, 0); }
          else { const v = seg(T, 1.05, 6.0); phone.position.set(-0.05 + Math.sin(T * 2) * 0.06 * (1 - v), lerp(-0.05, terrain(-0.05, 0.2) + 0.03, easeOut(v)), 0.2); phone.rotation.set(-Math.PI / 2 * v + Math.sin(T * 3) * 0.3 * (1 - v), 0.6, 0); } } }
      // ---- boat & lifeguards ----
      const bp = boatPose(t); guardsUpdate(t, bp);
      // ---- lifebuoy: thrown 38.2 → lands 38.75 → around the hero ----
      { buoy.visible = t > 38.22; rope.visible = buoy.visible;
        if (buoy.visible) { boat.updateMatrixWorld(true); const hand = guard.hands[0].getWorldPosition(tmp2);
          const land = V3(HX + 0.45, water(HX + 0.45, -0.45, t) + 0.02, -0.45);
          if (t < 38.45) { buoy.position.copy(hand); buoy.rotation.set(0.3, 0, 0.4); }
          else if (t < 38.78) { const u = seg(t, 38.45, 38.78); buoy.position.lerpVectors(hand, land, u); buoy.position.y += Math.sin(u * Math.PI) * 0.9; buoy.rotation.set(lerp(0.3, Math.PI / 2, u), u * 3, 0); }
          else { const k = smoother(seg(t, 38.85, 39.35)); hero.group.updateMatrixWorld(true); const sp = hero.spine.localToWorld(V3(0, 0.38, 0)); const hug = V3(sp.x, water(sp.x, sp.z, t) + 0.03, sp.z);
            buoy.position.lerpVectors(land, hug, k); buoy.position.y += wobble(t, 38.78, 3, 6) * 0.06; buoy.rotation.set(Math.PI / 2 + Math.sin(t * 1.7) * 0.05, 0, Math.sin(t * 1.3) * 0.05); }
          const a = guard.hands[1].getWorldPosition(tmp); const bb = buoy.position.clone(); const d = bb.clone().sub(a); rope.position.copy(a); rope.scale.set(1, Math.max(0.01, d.length()), 1); rope.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); } }
      // ---- splashes ----
      { let n = 0, ri = 0; const put = (x, y, z, s) => { if (n >= 600) return; m4.compose(V3(x, y, z), qq, V3(s, s, s)); drops.setMatrixAt(n++, m4); };
        const T = t < T_REW1 ? ts : t; const SPL = [[T_SPLASH, HX - 0.05, 0, 1.6], [1.05, -0.05, 0.2, 0.35], [38.78, HX + 0.45, -0.45, 0.7], [1.32, HX, 0, 0.6]];
        for (const [t0, x, z, sz] of SPL) { const tt = t0 < 2 ? T : t; const u = tt - t0; if (u < 0 || u > 1.1) continue; const N = Math.round(30 * sz);
          for (let i = 0; i < N; i++) { const a = hash(i * 3 + t0) * 6.283, sp = (0.6 + hash(i * 5 + t0)) * 1.3 * sz, vy = (2.2 + hash(i * 7 + t0) * 2.6) * Math.sqrt(sz); const y = vy * u - 4.9 * u * u; if (y < -0.1) continue; put(x + Math.cos(a) * sp * u, y, Math.min(z + Math.sin(a) * sp * u * 0.6, ZC + 0.6), (1 - u * 0.6) * (0.6 + hash(i) * 0.8) * Math.min(1.2, sz + 0.3)); }
          if (ri < rings.length) { const r = rings[ri++]; r.visible = true; r.position.set(x, waveH(x, z, t) + 0.02, z); const s = 0.3 + easeOut(u / 1.1) * 1.4 * sz; r.scale.set(s, s, 1); r.material.opacity = 0.85 * (1 - u / 1.1); } }
        // flailing hands throw water around
        if (t < T_REW1 && T > T_PANIC && T < T_SINK) { const amp = 1 - seg(T, 5.9, T_SINK) * 0.7; hero.group.updateMatrixWorld(true);
          for (const h of hero.hands) { const hp = h.getWorldPosition(tmp); for (let i = 0; i < 24 * amp; i++) { const u = (T * 2.2 + hash(i * 13 + (h === hero.hands[0] ? 0 : 7))) % 1; const a = hash(i * 3) * 6.28; const y = 0.05 + (1.6 + hash(i) * 2) * u - 4.9 * u * u; if (y < 0) continue; put(hp.x + Math.cos(a) * u * 0.8, y, Math.min(hp.z + Math.sin(a) * u * 0.5, ZC + 0.4), (1 - u) * (0.7 + hash(i * 5) * 0.8)); } }
          const r = rings[ri++]; if (r) { const u = (T * 1.5) % 1; r.visible = true; r.position.set(HX, waveH(HX, 0, t) + 0.02, 0); const s = 0.4 + u * 1.2; r.scale.set(s, s, 1); r.material.opacity = 0.7 * (1 - u); } }
        // calm small sculling ripples
        if (t > T_MOVES && t < 26.1) { const r = rings[ri++]; if (r) { const u = (t * 0.9) % 1; r.visible = true; r.position.set(HX - 0.1, waveH(HX, 0, t) + 0.02, 0); const s = 0.9 + u * 1.6; r.scale.set(s, s, 1); r.material.opacity = 0.5 * (1 - u); } }
        // boat bow spray
        if (bp && t > 35.4 && t < 38.4) { boat.updateMatrixWorld(true); for (let i = 0; i < 50; i++) { const u = (t * 2.5 + hash(i)) % 1; const b = boat.localToWorld(V3(1.7, -0.1, (hash(i * 3) - 0.5) * 0.9)); put(b.x + (hash(i * 5) - 0.5) * u * 1.4, b.y + 0.1 + u * 1.0 - 3 * u * u, b.z + u * 0.3, (1 - u) * 1.0); } }
        drops.count = n; drops.instanceMatrix.needsUpdate = true; for (let i = ri; i < rings.length; i++) rings[i].visible = false; }
      // ---- bubbles ----
      { let n = 0; const put = (x, y, z, s) => { if (n >= 200) return; m4.compose(V3(x, y, z), qq, V3(s, s, s)); bubs.setMatrixAt(n++, m4); };
        const T = t < T_REW1 ? ts : t;
        if (t < T_REW1 && ((T > T_SPLASH && T < 2.0) || (T > T_SINK - 0.2))) { hero.group.updateMatrixWorld(true); hero.skull.getWorldPosition(tmp); for (let i = 0; i < 40; i++) { const u = (T * 1.3 + hash(i)) % 1; const y = tmp.y - 0.2 + u * 1.4; if (y > waveH(tmp.x, 0, t)) continue; put(tmp.x + (hash(i) - 0.5) * 0.5 + Math.sin(T * 5 + i) * 0.04, y, Math.min(tmp.z, ZC - 0.1), 0.6 + hash(i * 3)); } }
        // phone sinking
        if (T > 1.05 && T < 6.5) { for (let i = 0; i < 10; i++) { const u = (T * 1.1 + hash(i * 9)) % 1; const y = phone.position.y + u * 1.0; if (y > 0) continue; put(phone.position.x + (hash(i) - 0.5) * 0.15, y, 0.2, 0.5 + hash(i)); } }
        bubs.count = n; bubs.instanceMatrix.needsUpdate = true; }
      // ---- boat wake ----
      { let n = 0; if (bp && t < 38.6) for (let i = 0; i < 90; i++) { const back = (i + (t * 30) % 1) * 0.05; const pp = boatPose(t - back); if (!pp) continue; const x = pp.x + Math.sin(i * 2.1) * (0.3 + back * 0.5), z = pp.z - 1.7 - back * 0.4; const sc = (0.5 + back * 0.6) * (1 - back / 4.5); if (sc <= 0.02 || z > ZC - 0.1) continue; m4.compose(V3(x, waveH(x, z, t) + 0.03, z), qq.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, i)), V3(sc, sc, sc)); foams.setMatrixAt(n++, m4); }
        foams.count = n; foams.instanceMatrix.needsUpdate = true; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const panicK = t < T_REW1 ? smooth(seg(ts, T_PANIC, 4.2)) : 0; const sinkK = t < T_REW1 ? smooth(seg(ts, T_SINK, T_REW)) : 0;
      grade.uniforms.tint.value.set(1 + panicK * 0.06, 1 - panicK * 0.04 - sinkK * 0.1, 1 - panicK * 0.06 + sinkK * 0.05); grade.uniforms.sat.value = 1.12 - sinkK * 0.35;
      grade.uniforms.vhs.value = t > T_REW - 0.04 && t < T_REW1 + 0.04 ? 1 : 0;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - T_SPLASH) / 0.08) * 0.3;
      // ---- camera ----
      const tc = (x) => (x >= T_REW && x < T_REW1 ? stateT(x) : x);
      const [cp0, ct0, fov0] = camAt(tc(t - 1 / 30));
      cam.position.set(...cpos); cam.lookAt(...ctgt); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ctgt), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (t > T_SPLASH && t < T_SPLASH + 0.4 ? wobble(t, T_SPLASH, 9, 7) * 0.05 : 0) + (t > T_CRACK && t < T_CRACK + 0.25 ? wobble(t, T_CRACK, 12, 9) * 0.03 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.03) vel.multiplyScalar(0.4);
      const jump = Math.hypot(cpos[0] - cp0[0], cpos[1] - cp0[1], cpos[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t < 0.25 || (t > T_REW - 0.05 && t < T_REW1 + 0.05)) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.004; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, guard, boat, buoy, phone, bp, pier: crackPl, HX, waveH: (x, z) => waveH(x, z, t), terrain });
    },
  };
}
