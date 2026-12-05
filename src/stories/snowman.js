// «Укрытие в снеговике» — cutaway story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/snowman_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { SnowHUD } from './snowman_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, SN, makeSnowman, makeIgloo, makePine, makeKnife, makePencil, makePail, makeSpade, makeMug, makeCrate, makeMonitorDesk, makeChair, makeBunk, makeStove, makeTable, makeShelfCans, makeRadar, makePoster, makeGarland, makeLantern, snowMap, snowBump, iglooTex } from './snowman_models.js';

export const DURATION = 40.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout (section plane z = 0, ground y = 0) ----------
const SZ = -0.75; // main snowman z
const FEET = 2.38 - 1.98 * 0.74; // hero's feet inside the snowman (packed-snow step)
const SNOWB = -3.2; // snow layer bottom
const R = 1.5, DOME = V3(0, -2.9, 0), FL = -2.9, FL2 = -5.5;
const H = {
  SH: { x: [-0.4, 0.4], y: [-1.6, 0], zd: 1.2 },
  TL: { x: [-2.9, -1.3], y: [FL, -2.05], zd: 1.1 }, SPY: { x: [-6.2, -2.9], y: [FL, -0.95], zd: 2.0 }, PL: { x: [-4.5, -4.1], y: [-0.95, 0], zd: 1.15 },
  TR: { x: [1.3, 2.9], y: [FL, -2.05], zd: 1.1 }, BNK: { x: [2.9, 6.2], y: [FL, -0.95], zd: 2.0 }, PR: { x: [4.1, 4.5], y: [-0.95, 0], zd: 1.15 },
  LAD: { x: [-0.45, 0.45], y: [-3.75, FL], zd: 1.1 }, LOW: { x: [-5.4, 5.4], y: [FL2, -3.75], zd: 2.0 },
};
const BANDS = []; for (let i = 0; i < 10; i++) { const y0 = FL + i * 0.15, hw = Math.sqrt(R * R - (y0 - FL) ** 2) + 0.03; BANDS.push({ x: [-hw, hw], y: [y0, y0 + 0.15], zd: 1.55 }); }
// decoy snowmen (10 new ones): [x, z, scale, hat, scarf]
const DECOYS = [[-4.3, SZ, 1.0, 'bucket', null], [4.3, SZ, 0.95, null, 0x3a8ad8], [-2.2, -3.6, 1.05, 'top', null], [2.4, -3.3, 0.9, null, 0xe8302a], [-6.6, -2.6, 0.95, null, 0x7ad83a],
  [6.8, -2.9, 1.0, 'top', null], [-0.6, -6.4, 1.1, 'bucket', null], [3.6, -7.6, 1.0, null, 0xffd21f], [-4.6, -7.2, 0.9, null, 0xc85ad8], [7.6, -7.0, 1.05, 'bucket', null]];

// ---------- key times (voice) ----------
const T_JUMP = 0.9, T_IN = 1.28, T_SOLD = 1.75, T_MASK = 2.88, T_AIR = 3.86, T_STRAW = 5.5, T_POKE = 6.1, T_HOLE = 6.45, T_BREATH = 7.0, T_EYES = 8.42, T_COAL1 = 8.7, T_COAL2 = 8.95,
  T_GL1 = 9.5, T_GL2 = 9.8, T_SHINE = 10.04, T_POV = 10.7, T_POV1 = 12.66, T_COLD = 12.72, T_DIG = 14.05, T_WALLS = 15.68, T_IGLU = 17.0, T_WARM = 17.36, T_BUNK = 19.12, T_SUSP = 20.48,
  T_STAB = 22.38, T_NIGHT = 23.32, T_POUR = 24.1, T_DAWN = 25.3, T_ICE = 26.0, T_STAB2 = 27.85, T_LONE = 28.98, T_SUSP2 = 30.64, T_BUILD = 31.44, T_EXP = 33.28, T_READY = 35.78, T_DONE = 37.36;
const stateT = (t) => (DBT ? DBT : t);
const povMode = (t) => t >= T_POV && t < T_POV1;
const night = (ts) => smooth(seg(ts, T_NIGHT + 0.05, T_NIGHT + 0.55)) * (1 - smooth(seg(ts, T_DAWN, T_DAWN + 0.75)));
const dawn = (ts) => Math.sin(Math.PI * seg(ts, T_DAWN, 26.6));
const cold = (ts) => smooth(seg(ts, T_COLD - 0.1, 13.3)) * (1 - smooth(seg(ts, T_WARM, 18.6)));
// x-ray of the main snowman
const xrayK = (t) => { const r = (a, b, c, d) => smooth(seg(t, a, b)) * (1 - smooth(seg(t, c, d)));
  return Math.max(r(T_MASK, T_MASK + 0.3, 9.7, 10.0), r(12.7, 12.95, 20.4, 20.48), r(22.2, 22.4, 23.2, 23.32), r(28.3, 28.5, 28.96, 28.98), r(33.2, 33.28, 99, 100)); };

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  // chase is special-cased (< T_JUMP)
  [1.08, [1.7, 1.75, 4.6], [-0.35, 1.35, SZ], 46, 'whip'],
  [1.8, [1.9, 1.85, 5.1], [-0.3, 1.35, SZ], 47],
  [2.8, [2.0, 1.95, 5.6], [-0.1, 1.3, SZ - 0.4], 48],
  [3.25, [0.55, 2.05, 2.6], [0.0, 1.75, SZ], 42],
  [3.85, [0.5, 2.1, 2.4], [0.0, 1.8, SZ], 42],
  [4.2, [0.4, 2.45, 1.35], [0.0, 2.25, SZ], 40],
  [5.45, [0.35, 2.45, 1.25], [0.0, 2.27, SZ], 40],
  [5.75, [1.45, 2.55, 0.75], [0.05, 2.3, -0.45], 36, 'whip'],
  [8.35, [1.35, 2.5, 0.7], [0.05, 2.3, -0.45], 34],
  [8.6, [0.15, 2.45, 1.0], [0.0, 2.42, SZ], 34, 'whip'],
  [10.65, [0.1, 2.45, 0.85], [0.0, 2.42, SZ], 32],
  // POV special-cased (T_POV..T_POV1)
  [12.95, [0.45, 2.0, 2.9], [0.0, 1.7, SZ], 44],
  [14.0, [0.4, 2.0, 2.7], [0.0, 1.75, SZ], 44],
  [14.35, [0.5, -0.4, 7.4], [0.0, -0.75, -0.7], 46, 'whip'],
  [15.6, [0.4, -0.9, 7.0], [0.0, -1.1, -0.7], 46],
  [16.0, [0.45, -1.85, 4.9], [0.0, -2.15, -0.6], 44],
  [17.3, [0.4, -1.9, 4.5], [0.0, -2.2, -0.6], 44],
  [18.9, [0.3, -2.0, 3.8], [0.0, -2.2, -0.6], 42],
  [19.6, [0.6, 0.1, 9.0], [0.0, -0.45, -0.8], 46],
  [20.45, [0.6, 0.15, 8.7], [0.0, -0.4, -0.8], 46],
  [20.75, [2.7, 1.65, 4.3], [-0.45, 1.35, -0.9], 44, 'whip'],
  [21.9, [2.4, 1.6, 3.9], [-0.45, 1.35, -0.9], 44],
  [22.3, [1.4, 1.65, 3.0], [-0.4, 1.4, SZ], 40],
  [23.25, [1.35, 1.65, 2.85], [-0.4, 1.4, SZ], 40],
  [23.55, [2.9, 2.0, 4.8], [0.45, 1.65, -0.9], 46, 'whip'],
  [25.25, [2.7, 2.05, 4.4], [0.4, 1.7, -0.9], 46],
  [26.4, [-1.3, 1.95, 3.6], [0.0, 1.65, SZ], 44],
  [27.3, [-1.5, 1.9, 3.5], [-0.05, 1.6, SZ], 44],
  [27.55, [1.9, 1.55, 3.4], [-0.6, 1.35, -0.8], 42, 'whip'],
  [28.95, [1.8, 1.5, 3.1], [-0.6, 1.35, -0.8], 42],
  [29.25, [0.0, 6.5, 9.6], [0.0, 0.9, -2.2], 46, 'whip'],
  [31.4, [0.0, 7.0, 10.2], [0.0, 0.9, -2.6], 46],
  [33.2, [0.0, 8.2, 12.6], [0.0, 0.6, -3.4], 48],
  [33.55, [0.0, -1.6, 17.0], [0.0, -2.0, -1.0], 48, 'whip'],
  [35.75, [0.0, -1.9, 15.2], [0.0, -2.2, -1.0], 48],
  [36.15, [-3.75, -1.85, 3.6], [-4.4, -2.05, -0.9], 44, 'whip'],
  [37.7, [-3.9, -1.8, 3.2], [-4.45, -2.05, -0.9], 44],
  [40.0, [0.0, -0.4, 17.5], [0.0, -1.3, -1.5], 48],
];
const heroRunX = (t) => lerp(-7.4, -2.8, t / T_JUMP);
function camAt(t) {
  const chase = (t) => { const hx = heroRunX(Math.min(t, T_JUMP)); return [t, [hx + 2.5 - t * 0.3, 1.2 + t * 0.15, 1.35 + t * 0.2], [hx - 0.15, 1.0, SZ], 50]; };
  if (t < T_JUMP + 0.02) return chase(t);
  if (t < CK[0][0]) { const a = chase(T_JUMP + 0.02), b = CK[0]; const u = seg(t, T_JUMP + 0.02, b[0]); const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
  if (t >= T_POV && t < T_POV1) { const u = smoother(seg(t, T_POV, T_POV1)); const yaw = lerp(-0.5, 0.35, u); const p = [0.0, 2.43, -0.42]; return [t, p, [p[0] + Math.sin(yaw) * 10, p[1] - 2.3, p[2] + Math.cos(yaw) * 10], 42]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_IN, T_MASK, T_HOLE, T_GL1, T_IGLU, T_BUNK, T_STAB, T_STAB2, T_SUSP2, 36.2, T_DONE];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xdde8f2, 30, 120);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- materials ----------
  const tSoil = TX.soil(7, '#8a6a4a');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const sMap = snowMap(), sBump = snowBump();
  const snowGM = new THREE.MeshStandardMaterial({ map: sMap, bumpMap: sBump, bumpScale: 1.5, vertexColors: true, roughness: 0.85 });
  const depthCol = (x, y, z, top) => top ? new THREE.Color(0xffffff) : y > SNOWB + 0.001 ? new THREE.Color().lerpColors(new THREE.Color(0xc4d8f0), new THREE.Color(0x6a8cc0), clamp(-y / 3.2) ** 0.85).multiplyScalar(lerp(1, 0.62, clamp(-z / 0.5))) : new THREE.Color().lerpColors(new THREE.Color(0xb09070), new THREE.Color(0x5a4030), clamp((-y + SNOWB) / 7)).multiplyScalar(lerp(1, 0.8, clamp(-z / 0.6)));
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, Math.min(y, (y0 + y1) / 2 + (y - (y0 + y1) / 2) * 0.999), z, ay > 0.5 && n.getY(i) > 0 && y > -0.01); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x6aa8e8) }, hor: { value: new THREE.Color(0xe4eef8) }, night: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.25,0.3,0.45), night), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.5);
        vec2 sp = floor(vP.xy*260.0 + vP.z*17.0); float st = step(0.996, n(sp)) * smoothstep(0.05, 0.3, vP.y); c += vec3(st) * night * 0.9; gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x9aa8c0, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4); sun.position.set(-9, 16, 13); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const moonGlow = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.22, 'rgba(250,250,230,1)'); gr.addColorStop(0.26, 'rgba(200,220,255,0.35)'); gr.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonGlow, transparent: true, depthWrite: false, fog: false, toneMapped: false })); moon.position.set(-30, 40, -120); moon.scale.setScalar(40); scene.add(moon);
  const heatL = new THREE.PointLight(0xff9a50, 0, 4.5, 1.5); heatL.position.set(0, -2.1, -0.4); scene.add(heatL);
  const roomL = [V3(-4.4, -1.3, -0.7), V3(4.6, -1.3, -0.7), V3(-3.0, -4.0, -0.7), V3(3.0, -4.0, -0.7), V3(0, -1.6, -0.5)].map((p) => { const l = new THREE.PointLight(0xffc880, 0, 6, 1.4); l.position.copy(p); scene.add(l); return l; });
  const screenL = new THREE.PointLight(0x60ffb0, 0, 3, 1.5); screenL.position.set(-4.6, -1.7, -1.0); scene.add(screenL);

  // ---------- ground (section) ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = [...Object.values(H), ...BANDS];
  { const X0 = -40, X1 = 40, Y0 = -12, Y1 = 0, ZN = -2.6;
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, SNOWB, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-4;
    // only the faces that can be seen (BoxGeometry groups: +x, -x, +y, -y, +z, -z) — stacked strips otherwise overdraw the ground many times
    const faces = (x0, x1, y0, y1, zd) => { const g = boxGeo(x0, x1, y0, y1, ZN, -zd); const keep = [true, true, y1 === 0 || holes.some((h) => Math.abs(h.y[0] - y1) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), holes.some((h) => Math.abs(h.y[1] - y0) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), true, false];
      const idx = []; g.groups.forEach((gr, i) => { if (keep[i]) for (let k = gr.start; k < gr.start + gr.count; k++) idx.push(g.index.getX(k)); }); g.setIndex(idx); g.clearGroups(); return g; };
    const gs = [], gd = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2; const tgt = my > SNOWB ? gs : gd;
      const flush = () => { if (run) tgt.push(faces(run.x0, run.x1, ys[j], ys[j + 1], run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    // far ground: just the top surface
    { const g = new THREE.PlaneGeometry(X1 - X0, 40 + ZN, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, (ZN - 40) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); gs.push(g); }
    const sMesh = new THREE.Mesh(mergeGeometries(gs), snowGM); sMesh.receiveShadow = true; sMesh.castShadow = false; G.add(sMesh);
    const dMesh = new THREE.Mesh(mergeGeometries(gd), soilM); dMesh.receiveShadow = true; G.add(dMesh); }
  // stones / roots / frozen bits in the section face
  { const r = rng(21); const stoneM = sm(0x8a8478, { flatShading: true, roughness: 0.9 }); const iceM = sm(0xd8ecff, { roughness: 0.2, flatShading: true });
    const inHole = (x, y, pad = 0.15) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad) || Math.hypot(x, y - FL) < R + 0.15;
    for (let i = 0; i < 300; i++) { const x = -14 + r() * 28, y = -0.2 - Math.pow(r(), 1.2) * 11; if (inHole(x, y)) continue; const deep = y < SNOWB; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(deep ? 0.03 + r() * 0.09 : 0.02 + r() * 0.04, 0), deep ? stoneM : iceM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    // snow strata lines
    for (let k = 0; k < 6; k++) { const y = -0.45 - k * 0.48; const pts = []; for (let i = 0; i <= 80; i++) { const x = -20 + i * 0.5; pts.push(V3(x, y + Math.sin(x * 0.7 + k) * 0.06, 0.003)); }
      const segs = []; let cur = []; for (const p of pts) { if (inHole(p.x, p.y, 0.05)) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(p); } if (cur.length > 1) segs.push(cur);
      for (const s of segs) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), s.length * 2, 0.012, 4), sm(0xc8d8ee, { roughness: 0.9 })); l.scale.z = 0.3; G.add(l); } }
    const bone = new THREE.Group(); const bm = sm(0xf0ead8); cyl(bone, 0.04, 0.04, 0.5, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bm); b.position.set(s * 0.27, d * 0.04, 0); bone.add(b); } bone.position.set(-7.2, -6.8, 0.0); bone.rotation.z = 0.3; G.add(bone); }
  // snow drifts, pines, hills
  { const r = rng(4); const dM = new THREE.MeshStandardMaterial({ map: sMap, bumpMap: sBump, bumpScale: 1.2, roughness: 0.85 });
    for (let i = 0; i < 26; i++) { const x = -16 + r() * 32, z = -2.5 - r() * 16; if (Math.abs(x) < 9 && z > -9) continue; const d = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), dM); d.position.set(x, -0.15, z); d.scale.set(1 + r() * 2, 0.35 + r() * 0.25, 1 + r() * 1.5); d.receiveShadow = true; G.add(d); }
    const pines = [[-9.5, -4.5, 5.0], [-11.5, -8.5, 6.5], [9.8, -5.5, 5.5], [12.0, -9.5, 6.2], [-6.5, -12.0, 6.0], [5.5, -13.0, 7.0], [0.5, -16.0, 6.5], [-14.5, -14.5, 7.0], [15.5, -15.0, 7.5], [-3.0, -18.5, 7.5], [9.0, -19.0, 6.5], [-18, -6, 6.5], [18, -6, 6.0]];
    pines.forEach(([x, z, h], i) => { const p = makePine(h, i + 3); p.position.set(x, 0, z); G.add(p); });
    const hM = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.9, fog: true });
    for (let i = 0; i < 7; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-60 + i * 22 + r() * 6, -4, -55 - r() * 25); hl.scale.set(18 + r() * 12, 9 + r() * 7, 10); G.add(hl); }
    for (let i = 0; i < 26; i++) { const p = makePine(5 + r() * 4, 40 + i); p.position.set(-45 + i * 3.6 + r() * 2, 0, -26 - r() * 10); G.add(p); } }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.receiveShadow = true; });
  // merge static meshes by material (SwiftShader is draw-call bound)
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || !o.visible || o.parent && !o.parent.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false, ro: o.renderOrder }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; m.renderOrder = e.ro; root.add(m); } };
  mergeStatic(G);
  // front half (POV through the glass eyes)
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { const m = new THREE.Mesh(boxGeo(-40, 40, -12, 0, 0, 40), snowGM); m.receiveShadow = true; FRONT.add(m); const r = rng(9);
    for (let i = 0; i < 14; i++) { const p = makePine(4.5 + r() * 3, 70 + i); p.position.set(-14 + i * 2.1 + r(), 0, 9 + r() * 9); FRONT.add(p); }
    const dM = new THREE.MeshStandardMaterial({ map: sMap, roughness: 0.85 }); for (let i = 0; i < 10; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), dM); d.position.set(-10 + r() * 20, -0.15, 3 + r() * 6); d.scale.set(1.2 + r(), 0.35, 1 + r()); FRONT.add(d); } mergeStatic(FRONT); }

  // ---------- snowmen ----------
  const sman = makeSnowman({ seed: 1, xray: true, scarf: null }); sman.position.set(0, 0, SZ); scene.add(sman); const SU = sman.userData;
  const decoys = DECOYS.map(([x, z, s, hat, scarf], i) => { const d = makeSnowman({ seed: 10 + i, hat, scarf }); d.position.set(x, 0, z); d.scale.setScalar(s); d.rotation.y = (hash(i) - 0.5) * 0.5; scene.add(d); d.userData.s = s; d.remove(d.userData.ice); mergeStatic(d); return d; });
  // igloo + digging fills
  const IU = { buildY: { value: -10 }, holeR: { value: 0.42 }, holeY: { value: -1.62 } };
  { const rg = new THREE.RingGeometry(R - 0.01, R + 0.22, 64, 1, 0, Math.PI); const p = rg.attributes.position; const cols = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = depthCol(p.getX(i), p.getY(i) + FL, 0, false); cols.set([c.r, c.g, c.b], i * 3); } rg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    IU.backMat = new THREE.MeshStandardMaterial({ map: sMap, vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }); IU.backMat.onBeforeCompile = (sh) => { sh.uniforms.holeR = IU.holeR; sh.uniforms.holeY = IU.holeY; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float holeR, holeY;').replace('void main() {', 'void main() {\n if (abs(vWP.x) < holeR && vWP.y > holeY) discard;'); }; IU.backGeo = rg; }
  const igloo = makeIgloo(R, 0.22, IU); igloo.position.copy(DOME); scene.add(igloo); igloo.remove(igloo.userData.back); const iglooBack = new THREE.Mesh(IU.backGeo, IU.backMat); iglooBack.position.set(0, FL, 0.006); scene.add(iglooBack);
  const fills = []; const mkFill = (h, dir, t0, t1) => { const geo = boxGeo(h.x[0], h.x[1], h.y[0], h.y[1], -h.zd, 0); const ax = dir === 'x+' ? h.x[1] : dir === 'x-' ? h.x[0] : 0, ay = dir === 'y-' ? h.y[0] : dir === 'y+' ? h.y[1] : 0;
    geo.translate(-ax, -ay, 0); const m = new THREE.Mesh(geo, (h.y[0] + h.y[1]) / 2 > SNOWB ? snowGM : soilM); m.position.set(ax, ay, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m); fills.push({ dir, t0, t1, m }); };
  mkFill(H.SH, 'y-', 14.3, 14.75); BANDS.forEach((b, i) => { const t0 = 14.72 + (9 - i) * 0.085; mkFill(b, 'y-', t0, t0 + 0.12); });
  mkFill(H.TL, 'x-', 33.45, 33.75); mkFill(H.SPY, 'x-', 33.7, 34.15); mkFill(H.PL, 'y-', 34.05, 34.25);
  mkFill(H.TR, 'x+', 33.55, 33.85); mkFill(H.BNK, 'x+', 33.8, 34.3); mkFill(H.PR, 'y-', 34.2, 34.4);
  mkFill({ x: H.LAD.x, y: [SNOWB, FL], zd: H.LAD.zd }, 'y+', 34.35, 34.45); mkFill({ x: H.LAD.x, y: [H.LAD.y[0], SNOWB], zd: H.LAD.zd }, 'y+', 34.42, 34.55); mkFill({ x: [-5.4, 0], y: H.LOW.y, zd: 2.0 }, 'x-', 34.5, 35.05); mkFill({ x: [0, 5.4], y: H.LOW.y, zd: 2.0 }, 'x+', 34.55, 35.1);
  // rooms (back walls + floors)
  const iT = iglooTex(5, 10); iT.wrapS = iT.wrapT = THREE.RepeatWrapping; const pl = TX.planks(4); const plankM = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8 }); plankM.map.repeat.set(2, 1);
  const ROOMS = new THREE.Group(); scene.add(ROOMS);
  const roomBack = (h, mat, rep) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(h.x[1] - h.x[0], h.y[1] - h.y[0]), mat); m.position.set((h.x[0] + h.x[1]) / 2, (h.y[0] + h.y[1]) / 2, -h.zd + 0.01); m.receiveShadow = true; ROOMS.add(m); return m; };
  const iceWallM = (rx, ry) => { const t = iT.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, color: 0xf0f6ff }); };
  roomBack(H.SPY, iceWallM(2.2, 1.2)); roomBack(H.BNK, iceWallM(2.2, 1.2)); roomBack(H.TL, iceWallM(1, 0.6)); roomBack(H.TR, iceWallM(1, 0.6));
  { const wT = TX.planks(6); const m = new THREE.MeshStandardMaterial({ map: wT.map, roughness: 0.85 }); m.map.repeat.set(4, 1.2); roomBack(H.LOW, m); }
  const floor = (h, mat) => { const f = new THREE.Mesh(new THREE.BoxGeometry(h.x[1] - h.x[0], 0.04, h.zd), mat); f.position.set((h.x[0] + h.x[1]) / 2, h.y[0] + 0.02, -h.zd / 2); f.receiveShadow = true; ROOMS.add(f); };
  floor(H.SPY, plankM); floor(H.BNK, plankM); floor(H.LOW, plankM);
  // furniture pops
  const pops = []; const pop = (obj, t0, parent = scene) => { parent.add(obj); pops.push({ obj, t0, s: obj.scale.clone() }); return obj; };
  const scrT = [0, 1, 2].map((i) => { const c = document.createElement('canvas'); c.width = 256; c.height = 170; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { c, i }; return t; });
  const radT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { c }; return t; })();
  const desk = pop(makeMonitorDesk(scrT), 34.0); desk.position.set(-4.65, FL + 0.04, -1.55);
  const chair = pop(makeChair(), 34.08); chair.position.set(-4.65, FL + 0.04, -0.8);
  const radar = pop(makeRadar(radT), 34.14); radar.position.set(-3.3, FL + 0.04, -1.6);
  const poster = pop(makePoster(), 34.2); poster.position.set(-5.75, -1.75, -1.97);
  const peris = []; for (const x of [-4.3, 4.3]) { const p = new THREE.Group(); cyl(p, 0.06, 0.06, 1.9, metal(0x6a7a6a, 0.4), 0, 0.95, 0, 12); box(p, 0.16, 0.12, 0.22, metal(0x4a5a4a, 0.4), 0, 0.02, 0.06); cyl(p, 0.035, 0.035, 0.24, sm(0x1a1a1a), 0.12, 0.02, 0.06, 8).rotation.z = Math.PI / 2; p.position.set(x, -1.75, SZ); shadowAll(p); pop(p, x < 0 ? 34.3 : 34.45); peris.push(p); }
  const bunk = pop(makeBunk(), 34.3); bunk.position.set(4.95, FL + 0.04, -1.5);
  const crA = pop(makeCrate(0.6, 0.45, 0.45, 'ПОДПИШИСЬ'), 34.36); crA.position.set(3.4, FL + 0.04, -1.05);
  const crB = pop(makeCrate(0.5, 0.4, 0.4, 'ЕДА'), 34.42); crB.position.set(3.35, FL + 0.49, -1.1); crB.rotation.y = 0.2;
  const stove = pop(makeStove(), 34.85); stove.position.set(-4.6, FL2 + 0.04, -1.55);
  const table = pop(makeTable(), 34.92); table.position.set(-3.0, FL2 + 0.04, -1.0);
  const shelf = pop(makeShelfCans(), 34.98); shelf.position.set(-1.45, FL2 + 0.04, -1.75);
  const crates2 = []; [[1.9, -1.5, 'ЛЫЖИ'], [2.6, -1.45, null], [2.25, -1.5, 'ПОДПИШИСЬ', 0.45], [4.4, -1.4, 'ТНТ?']].forEach(([x, z, l, y = 0], i) => { const c = pop(makeCrate(0.62, 0.45, 0.48, l), 34.95 + i * 0.05); c.position.set(x, FL2 + 0.04 + y, z); c.rotation.y = (hash(i + 3) - 0.5) * 0.3; crates2.push(c); });
  const ladder = new THREE.Group(); { const w = sm(0x9a6a3a); for (const s of [-1, 1]) box(ladder, 0.05, 2.65, 0.05, w, s * 0.2, 1.32, 0); for (let y = 0.25; y < 2.6; y += 0.3) box(ladder, 0.4, 0.04, 0.04, w, 0, y, 0); shadowAll(ladder); } ladder.position.set(0, FL2, -0.6); pop(ladder, 34.6);
  const lanterns = [V3(-3.0, FL2 + 0.79, -1.0), V3(3.2, FL + 0.93, -1.05), V3(-2.0, FL + 0.04, -0.6)].map((p, i) => { const l = pop(makeLantern(), 34.9 + i * 0.05); l.position.copy(p); return l; });
  const garl = [pop(makeGarland(-6.0, -3.1, -1.05, -1.9, 12), 34.25), pop(makeGarland(3.1, 6.0, -1.05, -1.9, 12), 34.45), pop(makeGarland(-5.2, 5.2, -3.85, -1.9, 26), 35.05)];
  const mug = makeMug(); scene.add(mug);
  // bunker floor rug (dome)
  const fur = new THREE.Mesh(new THREE.CircleGeometry(0.75, 28), new THREE.MeshStandardMaterial({ color: 0xc8a070, roughness: 1 })); fur.rotation.x = -Math.PI / 2; fur.position.set(0, FL + 0.012, -0.7); fur.scale.y = 0.6; scene.add(fur);
  const candle = new THREE.Group(); cyl(candle, 0.035, 0.035, 0.14, sm(0xfff4e0), 0, 0.07, 0, 10); { const f = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 8), new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false })); f.position.y = 0.18; candle.add(f); } candle.position.set(0.75, FL + 0.01, -0.9); scene.add(candle);

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const mkPuff = (col, op) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: col, transparent: true, opacity: op, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const puffs = []; for (let i = 0; i < 70; i++) puffs.push(mkPuff(0xffffff, 0.8));
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), sm(0xf4f8ff, { roughness: 0.8, flatShading: true }), 60); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0x6ab8ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 }), 80); drops.frustumCulled = false; scene.add(drops);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }), 24); sparks.frustumCulled = false; scene.add(sparks);
  // falling snow
  const SNF = 2600; const snowPts = new THREE.BufferGeometry(); { const r = rng(31); const a = new Float32Array(SNF * 3); for (let i = 0; i < SNF; i++) { a[i * 3] = r(); a[i * 3 + 1] = r(); a[i * 3 + 2] = r(); } snowPts.setAttribute('seed', new THREE.BufferAttribute(a, 3)); snowPts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SNF * 3), 3)); }
  const flakeT = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const snowFall = new THREE.Points(snowPts, new THREE.PointsMaterial({ map: flakeT, size: 0.05, transparent: true, depthWrite: false, opacity: 0.9 })); snowFall.frustumCulled = false; scene.add(snowFall);
  // heat glow sprite
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,170,90,0.75)'); gr.addColorStop(0.45, 'rgba(255,130,60,0.3)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const heatGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); heatGlow.scale.set(2.2, 2.2, 1); scene.add(heatGlow);
  const crate0 = makeCrate(0.5, 0.6, 0.45, null); crate0.position.set(1.08, 0, -0.85); scene.add(crate0);
  const hose = null;

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#e8452a', pants: '#2f4f8f', shoes: '#5a3a2a', sole: '#2a1d14', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#ffffff', scarf: '#ffd21f' }); scene.add(hero.group); hero.group.scale.setScalar(0.74);
  { const bm = sm(0x2f6ad8); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.335, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), bm); dome.scale.set(1.03, 0.95, 1.03); dome.position.y = 0.36; hero.head.add(dome);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.05, 10, 30), sm(0xffffff)); band.rotation.x = Math.PI / 2; band.position.y = 0.38; band.scale.set(1.03, 1.03, 1); hero.head.add(band);
    const pp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), sm(0xffffff)); pp.position.y = 0.7; hero.head.add(pp); hero.hair.scale.set(0.9, 0.75, 0.92);
    for (let i = 0; i < 3; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.022, 8, 24), sm(0xd03a22)); rg.rotation.x = Math.PI / 2; rg.scale.set(1, 0.74, 1); rg.position.y = 0.12 + i * 0.17; hero.spine.add(rg); } }
  const shades = new THREE.Group(); { const gm = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.05, clearcoat: 1, metalness: 0.3 }); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), gm); l.position.set(s * 0.12, 0, 0); l.scale.y = 0.75; shades.add(l); } box(shades, 0.1, 0.015, 0.01, gm, 0, 0.03, 0); shades.position.set(0, 0.3, 0.315); hero.head.add(shades); shades.visible = false; }
  const mkSoldier = (o) => { const s = new Char3D({ smooth: true, coat: '#5f6f3f', pants: '#4a5530', shoes: '#2a2a2a', sole: '#141414', hat: 'helmet', hatColor: '#56663a', coatLen: 0.25, buttons: '#2a2a1a', cuff: '#4a5530', skin: '#e8b48a', hair: '#3a2a1a', ...o }); scene.add(s.group); s.group.scale.setScalar(0.82);
    box(s.hips, 0.5, 0.07, 0.36, sm(0x3a2a1a), 0, 0.06, 0, 0.02); box(s.hips, 0.08, 0.07, 0.03, metal(0xc8a040), 0, 0.06, 0.18); return s; };
  const s1 = mkSoldier({ stubble: true }), s2 = mkSoldier({ mustache: '#3a2a1a' });
  const people = [hero, s1, s2];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const knife = makeKnife(); holdIn(knife, s1, 0, Math.PI / 2); knife.scale.setScalar(1.6); const flyKnife = makeKnife(); flyKnife.scale.setScalar(1.6); scene.add(flyKnife);
  const pencil = makePencil(); holdIn(pencil, hero, 0, Math.PI / 2);
  const spade = makeSpade(); holdIn(spade, hero, 1, 0.35);
  const pail = makePail(); scene.add(pail);
  const coalHand = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), sm(0x161616, { flatShading: true })); hero.hands[1].add(coalHand); coalHand.position.set(0, -0.1, 0.03);
  const glassHand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 14), SU.glass[0].material); hero.hands[1].add(glassHand); glassHand.position.set(0, -0.1, 0.03); glassHand.scale.set(1, 0.55, 1);
  const iceBlock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.2), new THREE.MeshStandardMaterial({ color: 0xe8f2ff, roughness: 0.5 })); hero.hands[1].add(iceBlock); iceBlock.position.set(0.12, -0.12, 0.08);
  hero.hands[0].add(mug); mug.position.set(0, -0.08, 0.06);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new SnowHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const SIT = { legR: [1.4, 0.12], legL: [1.4, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
  const CROSS = { legR: [1.45, 0.55], legL: [1.45, 0.55], kneeR: 2.4, kneeL: 2.4, hipY: -0.86, footR: 0.4, footL: 0.4 };
  const DIGDOWN = (ts) => { const sw = Math.sin(ts * 12); return { spine: [0.45 + sw * 0.12, 0, 0], armR: [0.9 + sw * 0.35, 0.15, 0], elbowR: 0.5, armL: [0.7 + sw * 0.35, -0.05, 0], elbowL: 0.7, kneeR: 0.5, kneeL: 0.5, hipY: -0.1, legR: [0.35, 0.08], legL: [0.45, 0.08], head: [0.15, 0, 0] }; };
  const heroY = (ts) => lerp(FEET, FL, smooth(seg(ts, 14.25, 15.55)));

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; pencil.visible = false; spade.visible = false; coalHand.visible = false; glassHand.visible = false; iceBlock.visible = false; mug.visible = false; shades.visible = false;
    hero.group.rotation.set(0, 0, 0); let blinkOK = true;
    if (ts < T_JUMP) { // sprint from the soldiers
      place(hero, heroRunX(ts), Math.abs(Math.sin(ts * 15)) * 0.08, SZ, Math.PI / 2 - 0.25); p = { ...walkPose(ts * 15, 0.75, 1) , head: [-0.25, -0.5, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false;
    } else if (ts < T_IN) { // head-first dive into the snowman
      const u = seg(ts, T_JUMP, T_IN); const x = lerp(-2.8, -1.3, u), y = lerp(0.1, 1.05, easeOut(u)) + Math.sin(u * Math.PI) * 0.4;
      hero.group.position.set(x, y, SZ); hero.group.rotation.set(lerp(0.2, 1.35, smooth(u * 1.4)), Math.PI / 2, 0, 'YXZ');
      p = { armR: [3.0, 0.1, 0], armL: [3.0, 0.1, 0], elbowR: 0.1, elbowL: 0.1, legR: [-0.3, 0.05], legL: [-0.1, 0.05], kneeR: 0.4, kneeL: 0.6, head: [-0.5, 0, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' };
    } else if (ts < T_SUSP && !(ts >= T_DIG && ts < T_SUSP)) { // inside the snowman
      place(hero, 0, FEET, SZ, 0); p = { armR: [0.15, 0.08, 0], armL: [0.15, 0.08, 0] }; f = { eyes: 'open', mouth: 'flat', brow: null };
      if (ts < T_MASK) { p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [0, Math.sin(ts * 6) * 0.3, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (ts < T_AIR) { p = { armR: [1.55, 0.35, -0.2], elbowR: 2.35, armL: [0.15, 0.1, 0], head: [0, Math.sin(ts * 2.5) * 0.35, 0] }; f = { eyes: 'half', mouth: 'blow', brow: null }; }
      else if (ts < T_STRAW + 0.1) { const sh = Math.sin(ts * 40) * 0.02 * seg(ts, T_AIR, 5.0); p = { armR: [1.25, 0.2, -0.3], elbowR: 2.5, armL: [1.25, 0.2, -0.3], elbowL: 2.5, spine: [0.05, 0, sh], head: [-0.1, sh * 3, 0] }; f = { eyes: ts > 4.6 ? 'squeeze' : 'wide', mouth: ts > 4.6 ? 'blow' : 'wavy', brow: 'worried' }; }
      else if (ts < T_BREATH) { // poke the carrot with a pencil
        pencil.visible = ts > 5.75; const k = seg(ts, T_POKE, T_HOLE); const jab = Math.sin(clamp(k) * Math.PI * 3) * 0.12;
        p = { armR: [1.65 + jab, 0.0, 0], elbowR: 1.5 - jab, armL: [0.2, 0.15, 0], head: [-0.05, 0, 0] }; f = { eyes: 'half', mouth: 'blow', brow: 'angry' }; if (ts > T_HOLE) f = { eyes: 'wide', mouth: 'grin', brow: 'up' };
      } else if (ts < T_EYES) { // breathe through the carrot
        const ph = Math.sin((ts - T_BREATH) * 4.4); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], spine: [0.02, 0, 0], head: [0.04, 0, 0] }; f = { eyes: ph > 0 ? 'closed' : 'happy', mouth: ph > 0 ? 'o' : 'blow' }; blinkOK = false;
      } else if (ts < 10.5) { // swap coal eyes for black glass
        const u1 = seg(ts, 8.5, T_COAL1), u2 = seg(ts, 9.25, T_GL1); const push = ts < 9.1 ? Math.sin(u1 * Math.PI) : Math.sin(u2 * Math.PI);
        p = { armL: [2.05 + push * 0.1, -0.12, 0], elbowL: 1.9 - push * 0.35, armR: [0.2, 0.15, 0], head: [0, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
        coalHand.visible = false; glassHand.visible = ts > 9.15 && ts < 9.85;
        if (ts > 9.6) { p.armR = [2.05 + Math.sin(seg(ts, 9.6, T_GL2) * Math.PI) * 0.1, -0.12, 0]; p.elbowR = 1.9; p.armL = [0.2, 0.15, 0]; }
        if (ts > 10.0) { p = { armR: [1.3, 0.3, 0], elbowR: 1.3, armL: [0.2, 0.15, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      } else if (ts < T_COLD) { p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0], head: [0, Math.sin(ts * 1.2) * 0.25, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'flat' }; }
      else if (ts < T_DIG) { const sh = Math.sin(ts * 55) * 0.025; p = { armR: [0.6, 0.55, 0.2], elbowR: 2.2, armL: [0.6, 0.55, 0.2], elbowL: 2.2, spine: [0.12 + sh, 0, sh], head: [0.05, sh * 2, sh], kneeR: 0.2, kneeL: 0.2, legR: [0.1, -0.05], legL: [0.1, -0.05] }; hero.group.position.x += sh * 0.3; f = { eyes: ts > 13.5 ? 'squeeze' : 'half', mouth: 'wavy', brow: 'worried' }; }
    }
    if (ts >= T_DIG && ts < T_WALLS) { // dig down
      place(hero, 0.0, heroY(ts), SZ + 0.05, 0.25); spade.visible = true; p = DIGDOWN(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts < 14.25) { place(hero, 0, FEET, SZ, 0); const k = seg(ts, T_DIG, 14.25); p = { spine: [0.2 * k, 0, 0], armR: [0.8, 0.1, 0], armL: [0.8, -0.1, 0], elbowR: 0.6, elbowL: 0.6 }; f = { eyes: 'open', mouth: 'o', brow: 'angry' }; }
      if (ts > 15.4) { place(hero, 0.0, FL, -0.75, 0); const k = smooth(seg(ts, 15.4, 15.6)); p = { ...DIGDOWN(15.4), spine: [0.45 * (1 - k), 0, 0] }; }
    } else if (ts >= T_WALLS && ts < T_WARM) { // packing igloo walls
      const side = Math.sin(ts * 2.2) > 0 ? 1 : -1; place(hero, side * 0.25, FL, -0.8, side * 0.9); iceBlock.visible = ts < 16.9; const sl = Math.abs(Math.sin(ts * 8));
      p = { armR: [1.4 + sl * 0.2, 0.1, 0], elbowR: 0.6, armL: [1.4 + sl * 0.2, -0.05, 0], elbowL: 0.6, spine: [0.15, 0, 0], head: [-0.15, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > 16.9) { place(hero, 0, FL, -0.75, 0); p = { armR: [0.5, 0.8, 0], armL: [0.5, 0.8, 0], elbowR: 1.4, elbowL: 1.4 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts >= T_WARM && ts < T_SUSP) { // warm in the bunker
      place(hero, 0, FL + 0.04, -0.72, 0); p = { ...CROSS, armR: [0.55, 0.25, 0], elbowR: 1.3, armL: [0.55, 0.25, 0], elbowL: 1.3, spine: [0.05, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > T_BUNK) { p.armR = [2.6, 0.3, 0]; p.elbowR = 0.3; f = { eyes: 'happy', mouth: 'grin' }; }
    }
    if (ts >= T_SUSP && ts < T_NIGHT + 0.2) { // back up in the snowman, watching
      place(hero, 0, FEET, SZ, 0); p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0], head: [0, -0.2, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'flat' };
      if (ts > 21.4) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (ts > T_STAB - 0.05) { const k = smooth(seg(ts, T_STAB - 0.05, T_STAB + 0.1)); p = { armR: [0.3, 0.6 * k, 0], armL: [0.6 * k, 0.9 * k, 0], elbowL: 1.0 * k, spine: [-0.08 * k, 0, 0.1 * k], head: [-0.1, 0.4 * k, 0.15 * k], hipY: 0.0 }; hero.group.position.x += 0.06 * k; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    } else if (ts >= T_NIGHT + 0.2 && ts < T_DAWN) { // night: pour water from a bucket, standing on a crate
      place(hero, 1.08, 0.6, -0.85, -0.55); const u = seg(ts, 23.7, 25.2); const tilt = smooth(seg(ts, T_POUR - 0.2, T_POUR + 0.2)) * (1 - smooth(seg(ts, 25.0, 25.25)));
      p = { armR: [2.7 - tilt * 0.25, 0.15, 0], elbowR: 0.35, armL: [2.7 - tilt * 0.25, -0.1, 0], elbowL: 0.35, head: [-0.35, 0.2, 0], spine: [-0.05, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts < 23.75) { const k = smooth(seg(ts, T_NIGHT + 0.2, 23.75)); p = { armR: [2.7 * k, 0.15, 0], elbowR: 0.35 + (1 - k), armL: [2.7 * k, -0.1, 0], elbowL: 0.35 + (1 - k) }; }
    } else if (ts >= T_DAWN && ts < T_BUILD) { // inside (hidden), smug at the bounce
      place(hero, 0, FEET, SZ, 0); p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'flat' };
      if (ts > 28.2) { const lg = Math.sin(ts * 22) * 0.06; p = { armR: [0.6, 0.6, 0], elbowR: 1.8, armL: [0.6, 0.6, 0], elbowL: 1.8, spine: [-0.1 + lg, 0, 0], head: [-0.2 + lg, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin' }; }
    } else if (ts >= T_BUILD && ts < T_EXP) { hero.group.visible = false; }
    else if (ts >= T_EXP && ts < T_READY) { // digging tunnels
      const u = seg(ts, 33.4, 34.1); place(hero, lerp(-1.4, -3.4, u), FL, -0.7, -1.2); spade.visible = true; const sw = Math.sin(ts * 10); p = { spine: [0.35 + sw * 0.12, 0, 0], armR: [1.0 + sw * 0.4, 0.1, 0], elbowR: 0.5, armL: [0.8 + sw * 0.4, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.05], legL: [0.35, 0.05] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 34.2) { place(hero, -4.65, FL + 0.17, -0.8, Math.PI); p = { ...SIT, armR: [1.3, 0.1, 0], elbowR: 0.6, armL: [1.3, -0.1, 0], elbowL: 0.6 }; }
    } else if (ts >= T_READY) { // spy chair: swivel to camera, shades, thumbs up, cocoa
      const k = smooth(seg(ts, 35.9, 36.4)); const ry = lerp(Math.PI, 0, k); place(hero, -4.65, FL + 0.17, -0.8, ry); chair.userData.top.rotation.y = ry; shades.visible = ts > 36.3; mug.visible = ts > 38.2;
      p = { ...SIT, armR: [1.3, 0.1, 0], elbowR: 0.6, armL: [1.3, -0.1, 0], elbowL: 0.6 }; f = { eyes: 'open', mouth: 'flat', brow: 'flat' };
      if (ts > 36.4) { p = { ...SIT, armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.5, 0.35, 0], elbowL: 0.6, head: [0, 0, 0.1] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      if (ts > 38.2) { p = { ...SIT, armL: [1.35, 0.35, 0], elbowL: 1.45, armR: [0.9, 0.3, 0], elbowR: 1.6, head: [0.05, 0, 0.1] }; f = { eyes: 'happy', mouth: Math.sin(ts * 3) > 0.6 ? 'o' : 'smile' }; }
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
  }

  // soldiers
  const S1P = V3(-1.45, 0, -1.55), S2P = V3(1.5, 0, -1.75), STAB = V3(-1.12, 0, -0.62);
  function soldiers(t, ts) {
    [[s1, 0], [s2, 1]].forEach(([so, i]) => {
      let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; so.group.visible = true; so.group.rotation.set(0, 0, 0); if (i === 0) knife.visible = false;
      const walk = (a, b, t0, t1, ry1, run = 0, sp = 10) => { const u = smooth(seg(ts, t0, t1)); const pos = a.clone().lerp(b, u); const moving = ts > t0 && ts < t1; place(so, pos.x, run && moving ? Math.abs(Math.sin(ts * 13 + i)) * 0.06 : 0, pos.z, moving ? Math.atan2(b.x - a.x, b.z - a.z) : ry1); if (moving) p = { ...walkPose(ts * sp + i, run ? 0.7 : 0.45, run) }; return moving; };
      if (ts < T_SUSP) {
        if (ts < T_IN + 0.1) { const hx = heroRunX(Math.min(ts, T_JUMP)) + (ts > T_JUMP ? (ts - T_JUMP) * 4 : 0); place(so, hx - 2.7 - i * 0.9, Math.abs(Math.sin(ts * 13 + i)) * 0.06, i ? -1.75 : -0.15, Math.PI / 2 - (i ? -0.15 : 0.2)); p = { ...walkPose(ts * 13 + i * 2, 0.7, 1), armR: [1.2, 0.2, 0], elbowR: 1.2 }; f = { eyes: 'open', mouth: talk(ts * 1.3 + i), brow: 'angry' }; }
        else if (ts < 4.0) { const a = V3(-3.6 - i * 0.9, 0, i ? -1.75 : -0.4), b = i ? S2P : S1P;
          if (!walk(a, b, T_IN + 0.1, 2.45 + i * 0.15, i ? -0.4 : 0.5, 1, 13)) { place(so, b.x, 0, b.z, (i ? -0.4 : 0.5) + Math.sin(ts * 2.4 + i * 2) * 0.7); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, Math.sin(ts * 3.1 + i) * 0.5, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
            if (i === 1 && ts > 3.2) { p = { armR: [2.7, 0.4, 0], elbowR: 2.0 + Math.sin(ts * 14) * 0.2, armL: [0.2, 0.15, 0], head: [0, -0.3, 0.2] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; } } }
        else if (ts < T_POV) { // leave to the right
          const b = V3(9.5, 0, -2.6 - i * 0.6); walk(i ? S2P : S1P, b, 4.0 + i * 0.2, 6.2, Math.PI / 2, 0, 8);
          if (ts > 6.2) so.group.visible = false; }
        else if (ts < T_POV1) { // patrol in front (seen through the glass eyes)
          const u = seg(ts, T_POV - 0.2, T_POV1 + 0.3); place(so, lerp(-3.8, 2.6, u) - i * 1.1, 0, 6.5 + i * 0.5, Math.PI / 2 - 0.5); p = walkPose(ts * 8 + i * 2, 0.45); f = { eyes: 'open', mouth: talk(ts + i, ts > 11.5 && ts < 12.0 && i === 0), brow: 'angry' }; }
        else so.group.visible = false;
      } else if (ts < T_NIGHT + 0.1) { // return; s1 suspects and stabs
        if (i === 0) { if (!walk(V3(-6, 0, -1.2), STAB, T_SUSP, 21.25, Math.PI / 2 - 0.1, 0, 9)) { place(so, STAB.x, 0, STAB.z, Math.PI / 2 - 0.1); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0.05, -0.15, 0], spine: [0.12, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
          if (ts > 21.95) { knife.visible = true; const wind = smooth(seg(ts, 21.95, 22.2)), jab = easeIn(seg(ts, 22.22, T_STAB)); p = { armR: [lerp(1.0, 1.55, jab), 0.12, 0], elbowR: lerp(1.9 * wind, 0.05, jab), armL: [0.3, 0.3, 0], spine: [0.15 + 0.15 * jab, 0, 0], legR: [0.25 * jab, 0.05], kneeR: 0.2 * jab }; f = { eyes: ts > T_STAB ? 'half' : 'squeeze', mouth: 'grin', brow: 'angry' }; } } }
        else { if (!walk(V3(-7, 0, -2.6), V3(0.9, 0, -2.25), T_SUSP + 0.15, 21.4, 0, 0, 9)) { place(so, 0.9, 0, -2.25, -0.4); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, 0.4, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; if (ts > 21.32 && ts < 22.0) { p.armR = [1.4, 0.3, 0]; p.elbowR = 0.2; f = { eyes: 'open', mouth: 'o', brow: 'angry' }; } } }
      } else if (ts < T_DAWN + 0.3) so.group.visible = false;
      else if (ts < T_LONE) { // morning: stab again, the knife bounces off
        if (i === 0) { place(so, STAB.x, 0, STAB.z, Math.PI / 2 - 0.1); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], spine: [0.12, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
          if (ts > 27.35) { knife.visible = ts < T_STAB2 + 0.02; const wind = smooth(seg(ts, 27.35, 27.6)), jab = easeIn(seg(ts, 27.62, T_STAB2)); p = { armR: [lerp(1.0, 1.5, jab), 0.12, 0], elbowR: lerp(1.9 * wind, 0.25, jab), armL: [0.3, 0.3, 0], spine: [0.15 + 0.12 * jab, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
          if (ts > T_STAB2) { const k = seg(ts, T_STAB2, T_STAB2 + 0.12); const sh = Math.sin(ts * 50) * 0.25 * (1 - seg(ts, 28.3, 28.95)); p = { armR: [1.1 - k * 0.3, 0.3 + sh, 0], elbowR: 0.9 + sh, armL: [0.9, 0.4, 0], elbowL: 1.8, spine: [-0.15 * k, 0, 0], head: [-0.2, 0, 0.1] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; so.group.position.x -= 0.12 * easeOut(k); } }
        else { place(so, 1.0, 0, -2.3, -0.5); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; if (ts > T_STAB2) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; p = { armR: [0.5, 0.6, 0], elbowR: 1.6, armL: [0.5, 0.6, 0], elbowL: 1.6 }; } }
      } else if (ts < T_EXP) { // suspicious lonely snowman → confused by ten
        const P0 = i ? V3(1.35, 0, 0.0 - 0.6) : V3(-1.4, 0, -0.5); place(so, P0.x, 0, P0.z, i ? -0.7 : 0.7); p = { armR: [1.45, 0.25, 0], elbowR: 0.15, armL: [0.3, 0.2, 0], head: [0.05, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
        if (ts > T_BUILD + 0.2) { const w = Math.sin(ts * 5 + i * 2); so.group.rotation.y = (i ? -0.7 : 0.7) + w * 0.9; p = { armR: [0.4, 0.5, 0], elbowR: 1.5, armL: [0.4, 0.5, 0], elbowL: 1.5, head: [0, w * 0.4, 0] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
      } else { // wander above the base, clueless
        const u = seg(ts, T_EXP, DURATION); place(so, lerp(i ? 6 : -7.5, i ? -2.5 : 1.5, u), 0, i ? -2.0 : -4.3, i ? -Math.PI / 2 : Math.PI / 2); p = walkPose(ts * 7 + i, 0.4); f = { eyes: 'half', mouth: 'flat', brow: 'worried' };
      }
      if (f.eyes === 'open' && blink(t, 1.1 + i)) f = { ...f, eyes: 'closed' };
      so.pose(p); so.setFace(f);
    });
  }

  // screens
  function drawScreens(t) {
    for (const T of scrT) { const { c, i } = T.userData; const g = c.getContext('2d'); g.fillStyle = '#062a1a'; g.fillRect(0, 0, 256, 170);
      if (i === 1) { g.strokeStyle = '#3aff8a'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x < 256; x += 4) g.lineTo(x, 85 + Math.sin(x * 0.08 + t * 6) * 30 * Math.sin(x * 0.02)); g.stroke(); }
      else { g.fillStyle = '#9adcff'; g.fillRect(0, 110, 256, 60); for (let k = 0; k < 3; k++) { const x = 40 + k * 80 + (i ? Math.sin(t + k) * 6 : 0); g.fillStyle = '#ffffff'; for (const [y, r] of [[118, 22], [88, 16], [64, 12]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } } g.fillStyle = '#3a5a2a'; g.fillRect(150 + Math.sin(t * 0.7 + i) * 60, 92, 10, 26); }
      g.fillStyle = '#ff3a2a'; if (Math.sin(t * 5) > 0) { g.beginPath(); g.arc(230, 18, 7, 0, 7); g.fill(); } g.fillStyle = '#3aff8a'; g.font = '800 18px Mont'; g.fillText('CAM ' + (i + 1), 10, 22); T.needsUpdate = true; }
    { const g = radT.userData.c.getContext('2d'); g.fillStyle = '#04200e'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#2aff6a'; g.lineWidth = 2; for (const r of [20, 40, 60]) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
      const a = t * 3; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); g.stroke(); g.fillStyle = '#ff4a3a'; for (const [x, y] of [[90, 40], [40, 85]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } radT.needsUpdate = true; }
  }

  return {
    render(t) {
      const PT0 = performance.now(); const gl = renderer.getContext();
      const ts = stateT(t); const pov = povMode(t) && !DBG; const nt = night(ts), dw = dawn(ts), cd = cold(ts); const xr = DBG && QS.get('xr') ? +QS.get('xr') : xrayK(ts); bloom.strength = 0.3 * (1 - Math.min(seg(ts, 9.1, 9.35), 1 - seg(ts, 10.55, 10.7)));
      const [, cpos] = camAt(t); const underground = cpos[1] < 0.0;
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x6aa8e8).lerp(new THREE.Color(0x0a1430), nt).lerp(new THREE.Color(0x8a9ad8), dw * 0.5); skyMat.uniforms.hor.value.setHex(0xe4eef8).lerp(new THREE.Color(0x24345a), nt).lerp(new THREE.Color(0xffb890), dw * 0.8); skyMat.uniforms.night.value = nt;
      scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff0dc).lerp(new THREE.Color(0x8aa8ff), nt).lerp(new THREE.Color(0xffa070), dw * 0.7); sun.intensity = lerp(2.4, 0.7, nt); sun.position.set(lerp(-9, -6, nt), lerp(16, 12, nt) - dw * 7, 13);
      hemi.intensity = lerp(1.0, 0.35, nt); hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0x4a5a9a), nt); hemi.groundColor.setHex(0x9aa8c0).lerp(new THREE.Color(0x1a2240), nt);
      moon.visible = nt > 0.01; moon.material.opacity = nt; scene.environmentIntensity = lerp(0.3, 0.12, nt);
      frontFill.intensity = underground ? (ts > 35.5 ? 0.3 : 0.6) : 0.12;
      FRONT.visible = pov;
      // ---- main snowman ----
      { const U = SU.U; U.xray.value = xr; const tr = xr > 0.001; if (SU.mat.transparent !== tr) { SU.mat.transparent = tr; SU.mat.needsUpdate = true; } SU.mat.depthWrite = xr < 0.5; SU.balls.forEach((b) => (b.castShadow = !tr));
        sman.visible = !pov;
        // jiggle on impact
        const jg = ts > T_IN ? wobble(ts, T_IN, 3.2, 4.5) : 0; sman.scale.set(1 + jg * 0.12, 1 - jg * 0.14, 1 + jg * 0.12); sman.rotation.z = ts > T_IN ? wobble(ts, T_IN + 0.05, 2.1, 4) * 0.08 : 0;
        // carrot straw
        SU.cM.transparent = xr > 0.01; SU.cM.opacity = lerp(1, 0.55, xr); SU.cM.depthWrite = xr < 0.5; SU.tube.visible = ts > T_HOLE && xr > 0.05; SU.holeD.visible = ts > T_HOLE;
        // eyes: coal pops out, glass goes in
        SU.eyes.forEach((e, k) => { const t0 = k ? T_COAL2 : T_COAL1; const u = seg(ts, t0, t0 + 0.7); const h = e.userData.home;
          const tau = clamp(ts - t0, 0, 1.2); if (ts < t0) e.position.copy(h); else e.position.set(h.x + (k ? 0.3 : -0.3) * tau, Math.max(0.04, h.y + 1.0 * tau - 4.9 * tau * tau), h.z + 0.7 * Math.min(tau, 0.85));
          e.rotation.x = Math.min(tau, 0.85) * 9; e.visible = true; });
        SU.glass.forEach((g, k) => { const t0 = k ? T_GL2 : T_GL1; const s = easeOutBack(seg(ts, t0, t0 + 0.2), 2.5); g.visible = s > 0.01; g.scale.set(s, s, 0.7 * s); });
        // ice coat
        const ik = smooth(seg(ts, T_DAWN + 0.15, T_ICE + 0.5)); SU.ice.visible = ik > 0.01; SU.iceM.opacity = 0.6 * ik; SU.ice.scale.setScalar(lerp(0.97, 1.0, ik));
        // after the ten decoys pop, x-ray is a visual for the section shots only
      }
      decoys.forEach((d, i) => { const t0 = T_BUILD + 0.18 + i * 0.14; const k = easeOutBack(seg(ts, t0, t0 + 0.3), 2.2); d.visible = k > 0.01 && !pov; d.scale.setScalar(Math.max(0.01, k) * d.userData.s); });
      // ---- digging fills ----
      for (const F of fills) { const k = smooth(seg(ts, F.t0, F.t1)); F.m.visible = k < 0.999; if (F.dir === 'x+' || F.dir === 'x-') F.m.scale.x = Math.max(0.001, 1 - k); else F.m.scale.y = Math.max(0.001, 1 - k); }
      IU.buildY.value = ts < T_WALLS ? -10 : lerp(FL - 0.05, -1.3, smooth(seg(ts, T_WALLS + 0.05, T_IGLU - 0.05)));
      igloo.visible = ts > T_WALLS; iglooBack.visible = ts > 14.75;
      for (const P of pops) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.35), 2.2); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      ROOMS.visible = ts > 33.4; fur.visible = ts > T_WARM - 0.4; candle.visible = ts > T_WARM - 0.4;
      // lights
      const lit = smooth(seg(ts, 34.6, 35.4)), lit2 = smooth(seg(ts, T_READY, T_READY + 0.4));
      roomL.forEach((l, i) => (l.intensity = i === 4 ? (ts > T_WARM - 0.3 ? 2.2 : 0) * (1 - lit * 0.3) : lit * (1.6 + Math.sin(t * 7 + i) * 0.08)));
      screenL.intensity = smooth(seg(ts, 34.1, 34.4)) * 2.5; heatL.intensity = smooth(seg(ts, T_WARM, 18.0)) * (ts < T_SUSP ? 3.0 : 0);
      garl.forEach((g) => g.userData.bulbs.forEach((m, i) => (m.emissiveIntensity = (lit + lit2) * (1.2 + Math.sin(t * 4 + i) * 0.8))));
      lanterns.forEach((l) => (l.userData.glass.emissiveIntensity = lit * 2.5)); stove.userData.door.visible = ts > 35.0;
      if (ts > 33.9) drawScreens(t);
      desk.userData.lamp.visible = Math.sin(t * 6) > 0;
      // heat glow around the hero
      heatGlow.visible = ts > T_WARM && ts < T_SUSP; if (heatGlow.visible) { heatGlow.position.set(0, FL + 0.6, -0.65); const k = smooth(seg(ts, T_WARM, 18.2)); heatGlow.material.opacity = k * (0.8 + 0.2 * Math.sin(t * 5)); heatGlow.scale.setScalar(1.8 + k * 0.8); }
      crate0.visible = ts > T_NIGHT && ts < T_DAWN + 0.3;
      // ---- characters ----
      heroUpdate(t, ts); soldiers(t, ts);
      // knife bouncing off the ice
      flyKnife.visible = ts > T_STAB2 && ts < 30.0 && !pov;
      if (flyKnife.visible) { const u = seg(ts, T_STAB2, T_STAB2 + 0.9); const p0 = V3(-0.5, 1.33, -0.62); flyKnife.position.set(p0.x - 1.4 * u, Math.max(0.05, p0.y + 3.4 * u - 4.9 * u * u * 1.9 * 0.9), p0.z + 0.6 * u); flyKnife.rotation.set(0.2, 0, u < 1 ? u * 22 : 2.3); }
      // pail (night)
      pail.visible = ts > T_NIGHT + 0.2 && ts < T_DAWN;
      if (pail.visible) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); const tmp2 = V3(); hero.hands[1].getWorldPosition(tmp2); pail.position.copy(tmp).add(tmp2).multiplyScalar(0.5).add(V3(0, 0.06, 0)); const tilt = smooth(seg(ts, T_POUR - 0.2, T_POUR + 0.2)) * (1 - smooth(seg(ts, 25.0, 25.25))); pail.rotation.set(0, 0, 1.9 * tilt); pail.userData.water.visible = tilt < 0.5; }
      // ---- particles: puffs (poof / breath / coal dust) ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > T_IN - 0.05 && ts < T_IN + 1.0 && !pov) { const u = seg(ts, T_IN - 0.05, T_IN + 1.0); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.2 + easeOut(u) * (0.7 + hash(i) * 0.5); put(V3(-0.35 + Math.cos(a) * r * 0.6, 1.4 + Math.sin(a) * r * 0.7 + u * 0.3, SZ + 0.2 + hash(i + 9) * 0.4), (0.4 + u * 0.9) * (0.7 + hash(i * 3) * 0.6), 0xffffff, 0.95 * (1 - u)); } }
        // breath through the carrot tip (cold air → visible puffs)
        if (ts > T_BREATH && ts < T_EYES) { sman.updateMatrixWorld(true); const tip = SU.carrot.localToWorld(V3(0, 0, 0.6)); for (let i = 0; i < 5; i++) { const ph = ((ts - T_BREATH) * 0.7 + i / 5) % 1; const out = Math.sin((ts - T_BREATH) * 4.4) < 0; if (!out && ph > 0.4) continue; put(tip.clone().add(V3(0, ph * 0.12, ph * 0.5)), (0.06 + ph * 0.3), 0xffffff, 0.75 * (1 - ph)); } }
        // carrot crumbs when the hole pops through
        if (ts > T_HOLE && ts < T_HOLE + 0.6) { const tip = SU.carrot.localToWorld(V3(0, 0, 0.58)); const u = seg(ts, T_HOLE, T_HOLE + 0.6); for (let i = 0; i < 6; i++) put(tip.clone().add(V3((hash(i) - 0.5) * 0.25 * u, -u * 0.3, u * 0.2 + hash(i + 2) * 0.1)), 0.05 + u * 0.08, 0xf09a4a, 0.9 * (1 - u)); }
        // coal dust
        for (const [t0, k] of [[T_COAL1, 0], [T_COAL2, 1]]) if (ts > t0 && ts < t0 + 0.5) { const u = seg(ts, t0, t0 + 0.5); put(SU.eyes[k].userData.home.clone().add(sman.position).add(V3(0, 0, 0.1 + u * 0.2)), 0.08 + u * 0.25, 0x555555, 0.7 * (1 - u)); }
        // cold breath inside (12.7–14)
        if (cd > 0.3 && ts > 12.8 && ts < T_DIG + 0.1) { hero.group.updateMatrixWorld(true); hero.head.localToWorld(tmp.set(0.0, 0.14, 0.36)); for (let i = 0; i < 3; i++) { const u = (ts * 0.9 + i / 3) % 1; put(tmp.clone().add(V3(u * 0.1, u * 0.18, u * 0.12)), (0.06 + u * 0.18), 0xffffff, 0.7 * (1 - u)); } }
        // snowmen popping up
        decoys.forEach((d, i) => { const t0 = T_BUILD + 0.18 + i * 0.14; const u = seg(ts, t0, t0 + 0.7); if (u > 0 && u < 1 && !pov) for (let k = 0; k < 4; k++) { const a = k * 1.57 + i; put(d.position.clone().add(V3(Math.cos(a) * (0.5 + u * 0.6), 0.3 + u * 0.4, Math.sin(a) * (0.5 + u * 0.6))), 0.6 + u * 1.2, 0xffffff, 0.9 * (1 - u)); } });
        // dig dust in tunnels
        if (ts > 33.45 && ts < 35.1) for (let i = 0; i < 6; i++) { const u = ((ts * 1.5) + i / 6) % 1; const x = ts < 34.4 ? (i % 2 ? lerp(-1.3, -6, seg(ts, 33.45, 34.15)) : lerp(1.3, 6, seg(ts, 33.55, 34.3))) : (i % 2 ? lerp(0, -5.4, seg(ts, 34.5, 35.05)) : lerp(0, 5.4, seg(ts, 34.55, 35.1))); const y = ts < 34.4 ? -2.3 : -4.6; put(V3(x, y + u * 0.5, -0.4), 0.3 + u * 0.6, 0xe8eef8, 0.7 * (1 - u)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- chunks: snow clods while digging / igloo / knife bits ----
      { let n = 0; const setC = (p, r, s) => { if (n >= 60) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)), V3(s, s, s)); chunks.setMatrixAt(n++, m4); };
        if (ts > 14.28 && ts < 15.55) { hero.group.updateMatrixWorld(true); spade.children[1].getWorldPosition(tmp); for (let i = 0; i < 24; i++) { const u = (ts * 2.4 + hash(i)) % 1; const v = V3((hash(i * 3) - 0.5) * 1.8, 1.0 + hash(i * 5) * 1.4, (hash(i * 7) - 0.3) * 0.5); setC(V3(tmp.x + v.x * u, tmp.y + v.y * u - 4.9 * u * u, Math.min(-0.1, tmp.z + v.z * u)), i + ts * 3, 1); } }
        if (ts > T_STAB && ts < T_STAB + 0.7) { const u = seg(ts, T_STAB, T_STAB + 0.7); for (let i = 0; i < 10; i++) setC(V3(-0.5 - u * (0.3 + hash(i) * 0.4), 1.35 + u * 0.4 - 2.5 * u * u, -0.6 + (hash(i + 4) - 0.5) * 0.4), i + u * 9, 0.6); }
        if (ts > T_IN - 0.05 && ts < T_IN + 0.9) { const u = seg(ts, T_IN - 0.05, T_IN + 0.9); for (let i = 0; i < 20; i++) { const a = i * 2.39; setC(V3(-0.45 + Math.cos(a) * u * (1 + hash(i)), Math.max(0.04, 1.4 + Math.sin(a) * u * 1.2 + 1.5 * u - 3.5 * u * u), SZ + Math.sin(a * 1.7) * u * 0.8), i + u * 7, 1.2); } }
        chunks.count = n; chunks.instanceMatrix.needsUpdate = true; chunks.visible = n > 0 && !pov; }
      // ---- water (night) ----
      { let n = 0; if (ts > T_POUR - 0.05 && ts < 25.2) { pail.updateMatrixWorld(true); const lip = pail.localToWorld(V3(-0.16, 0, 0)); for (let i = 0; i < 80; i++) { const u = ((ts - T_POUR) * 1.6 + i / 80) % 1; let p;
          if (u < 0.3) { const k = u / 0.3; p = V3(lerp(lip.x, 0.2, k), lerp(lip.y, SN.h[0] + 0.4, k) + Math.sin(k * Math.PI) * 0.08, lerp(lip.z, SZ + 0.05, k)); }
          else { const k = (u - 0.3) / 0.7; const a = lerp(0.3, 2.6, k) + (hash(i) - 0.5) * 0.4; const ball = k < 0.35 ? SN.h : k < 0.65 ? SN.m : SN.b; const az = (hash(i * 3) - 0.5) * 2.4; p = V3(Math.sin(a) * Math.cos(az) * (ball[1] + 0.04), ball[0] + Math.cos(a) * (ball[1] + 0.04), SZ + Math.sin(a) * Math.sin(az) * (ball[1] + 0.04)); }
          m4.compose(p, qq.identity(), V3(1, u < 0.3 ? 1.6 : 1, 1)); drops.setMatrixAt(n++, m4); } }
        drops.count = n; drops.instanceMatrix.needsUpdate = true; drops.visible = n > 0; }
      // ---- sparks (knife on ice) ----
      { let n = 0; if (ts > T_STAB2 && ts < T_STAB2 + 0.4) { const u = seg(ts, T_STAB2, T_STAB2 + 0.4); for (let i = 0; i < 24; i++) { const a = i * 2.39; m4.compose(V3(-0.47 - u * (0.3 + hash(i) * 0.5), 1.33 + Math.sin(a) * u * 0.5, -0.62 + Math.cos(a) * u * 0.4), qq.identity(), V3(1, 1, 1).multiplyScalar(1 - u)); sparks.setMatrixAt(n++, m4); } }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      // ---- falling snow (around the camera target) ----
      { const [, , ct] = camAt(t); const P = snowPts.attributes.position, S = snowPts.attributes.seed; const bx = 14, by = 9, bz = 14; const on = !underground || pov;
        snowFall.visible = on && ts < T_EXP; if (snowFall.visible) for (let i = 0; i < SNF; i++) { const sx = S.getX(i), sy = S.getY(i), sz = S.getZ(i); let y = ((sy * by - t * (0.5 + sx * 0.3)) % by + by) % by; P.setXYZ(i, ct[0] + (sx - 0.5) * bx + Math.sin(t * 0.8 + sz * 20) * 0.2, Math.max(0, ct[1] - 3) + y, ct[2] + (sz - 0.5) * bz + (pov ? 6 : 0)); }
        P.needsUpdate = true; snowFall.material.opacity = 0.85 * (1 - nt * 0.5); }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const warm = ts > T_WARM && ts < T_SUSP && underground ? smooth(seg(ts, T_WARM, 18.3)) * 0.6 : 0; const base = ts > 34.6 && underground ? 0.25 : 0;
      grade.uniforms.tint.value.set(1 - cd * 0.12 + warm * 0.08 + base * 0.1 - nt * 0.08 + dw * 0.05, 1 - cd * 0.02 + warm * 0.01 - nt * 0.03, 1 + cd * 0.14 - warm * 0.08 + nt * 0.12 - dw * 0.06);
      grade.uniforms.sat.value = 1.1 - cd * 0.25;
      grade.uniforms.vignette.value = pov ? 0.0 : 0.3;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_IN + 0.02, 0.1, 0.45) + fl(T_STAB2 + 0.02, 0.08, 0.35) + fl(T_POV, 0.08, 0.3) + fl(T_POV1, 0.08, 0.3) + fl(T_READY + 0.4, 0.1, 0.25);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d * (pov ? 2 : 1);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.07 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t < T_JUMP ? Math.sin(t * 15) * 0.02 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > T_IN && ts < T_IN + 0.5 ? wobble(ts, T_IN, 9, 7) * 0.06 : 0) + (ts > T_STAB && ts < T_STAB + 0.3 ? wobble(ts, T_STAB, 10, 9) * 0.03 : 0) + (ts > T_STAB2 && ts < T_STAB2 + 0.35 ? wobble(ts, T_STAB2, 10, 8) * 0.05 : 0) + (ts > 33.45 && ts < 35.1 ? Math.sin(t * 41) * 0.01 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3 || (t > T_POV - 0.034 && t < T_POV1 + 0.034)) vel.set(0, 0); if (t < T_JUMP) vel.multiplyScalar(0.3);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false; if (QS.get('nosnow')) snowFall.visible = false; if (QS.get('noG')) G.visible = false; if (QS.get('gk')) { const ks = QS.get('gk').split('_').map(Number); G.children.forEach((c, i) => (c.visible = !ks.includes(i))); } if (QS.get('glist') && t < 0.01) console.error('G', G.children.map((c, i) => i + ':' + (c.geometry ? c.geometry.attributes.position.count : 'grp') + ':' + (c.material && c.material.color ? c.material.color.getHexString() : '')).join(' ')); if (QS.get('lowsh')) { sun.shadow.mapSize.set(1024, 1024); }
      const PT1 = performance.now(); composer.render(); if (QS.get('prof')) gl.finish(); const PT2 = performance.now();
      hud.draw(t, cam, { ts, hero, s1, s2, sman, SU, decoys, pov, cold: cd, xr }); if (QS.get('prof')) { gl.finish(); console.error('prof', t, (PT1 - PT0).toFixed(0), (PT2 - PT1).toFixed(0), (performance.now() - PT2).toFixed(0), renderer.info.render.calls, renderer.info.render.triangles); }
    },
  };
}
