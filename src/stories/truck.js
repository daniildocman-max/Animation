// «Фура без тормозов» — a runaway truck, a nuclear station ahead, and how a gravel escape ramp is built (cutaway). 9:16, 30 fps, matte plasticine.
// Times = voice-over times (audio/truck_voice.mp3). Debug: --extra "cam=x,y,z,tx,ty,tz,fov", "st=<story time>", "poster=1".
// World: highway along +x (z = 0), the ramp leaves it at x = 0, shifts to z = LZ and becomes the gravel bed x = 30…88; section plane z = ZC.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, track } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { makeSoftHighlights, makeSmoothHair, STYLE1_BLOOM } from '../style1.js';
import { applyMatte, makeMatteSmooth } from '../matte.js';
import { makeDissolve } from '../real.js';
import { loadMatteFonts } from '../matte_hud.js';
import { TruckHUD } from './truck_hud.js';
import { clay } from './quicksand_models.js';
import { makeExcavator } from './bus_models.js';
import { makeCar } from './tornado_models.js';
import { buildScenery, makeTraffic, mountains, groundShader, makeAO } from './truck_scenery.js';
import { V3, sm, box, cyl, shadowAll, TR, makeTruck, makeDozer, makeRoller, makeTipper, makeStation, makePedals, makeBlueprint, makeBulb, makeBill, makeRoadSign, makeBarrier } from './truck_models.js';

export const DURATION = 46.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number), DBT = +QS.get('st') || 0, POSTER = !!QS.get('poster');

// ---------- layout ----------
const LZ = 11, HW = 2.6, ZC = 12.5, D = 1.5, P0 = 30, P1 = 88;
const zP = (x) => LZ * smoother(seg(x, 0, 28));
const cutMode = (t) => (t >= 21.12 && t < 29.6) || (t >= 38.8 && t < 42.0);
const pitX = (x) => smooth(seg(x, P0, P0 + 3)) * (1 - smooth(seg(x, P1 - 3, P1)));
const pitZ = (z) => smooth(seg(z, LZ - HW - 0.55, LZ - HW + 0.25)) * (1 - smooth(seg(z, LZ + HW - 0.25, LZ + HW + 0.55)));
const digFront = (t) => track([[21.12, P0 + 5], [22.9, 45], [23.3, 80]], t);
const digK = (x, t) => (t < 21.1 ? 0 : t >= 23.35 ? 1 : 1 - smooth(seg(x, digFront(t) - 1.2, digFront(t) + 0.6)));
const dozX = (t) => lerp(33, 58, seg(t, 18.9, 21.12));
const clearX = (t) => (t < 18.7 ? P0 - 2 : t > 21.1 ? 200 : dozX(t) + 2.6);
const fillK = (x, t) => (t < 26.5 ? 0 : t >= 29.45 ? 1 : clamp(smooth(seg(t, 26.75, 29.3)) * 1.12 - 0.1 * Math.abs(Math.sin(x * 0.62 + 0.8)) * Math.sin(Math.PI * seg(t, 26.6, 29.4))));
const bermK = (x, t) => (t < 32.2 ? 0 : t > 34.4 ? 1 : easeOut(seg(lerp(26, 100, seg(t, 32.35, 34.25)) - x, 0, 9)));
// ---------- the truck ----------
const T_PIT = 38.78, X_STOP = 72;
const runX = (t) => (t < T_PIT ? 31 - 27 * (T_PIT - t) : 31 + (X_STOP - 31) * (1 - Math.pow(1 - seg(t, T_PIT, 41.7), 27 * (41.7 - T_PIT) / (X_STOP - 31))));
const act1X = (t) => -230 + 30 * t;
const T_HIT = 0.26; // the road barrier is smashed
const STA = 96; // station gate in the chase
function truckAt(t) { // x of the tractor, lateral path, extra roll / slide
  if (t < 4.5) return { x: act1X(t), z: 0.3 * Math.sin(t * 2.3), wob: 1 };
  if (t < 5.76) return { x: Math.min(STA + 13.6, STA - 14 + (t - 4.5) * 36), z: 0, wob: 0.6 };
  if (t < 8.9) return { x: act1X(t) + 5 * smooth(seg(t, 5.76, 8.8)), z: 0.35 * Math.sin(t * 2.1), wob: 1 };
  if (t < 29.6) return { x: -500, z: 0, wob: 0 };
  if (t < 32.22) { const u = t - 29.7, x = 30 + 24 * (1 - Math.pow(1 - seg(u, 0, 1.9), 1.7)); return { x, z: LZ + 7.6 * smooth(seg(u, 0.25, 1.75)), slide: smooth(seg(u, 0.35, 1.5)) * -0.55, roll: easeIn(seg(u, 0.95, 1.75)) * 1.5, wob: 0.4 }; }
  if (t < 34.62) return { x: -500, z: 0, wob: 0 };
  const x = runX(t); return { x, z: zP(x), path: true, wob: t < T_PIT ? 1 : 0.6 * (1 - seg(t, T_PIT, 41.5)) };
}
const sinkAt = (x) => 0.52 * smooth(seg(x, P0 + 1, P0 + 13));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = { uniforms: { tDiffuse: { value: null }, vignette: { value: 0.24 }, sat: { value: 1.1 }, contrast: { value: 1.05 }, tint: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: BlurShader.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette, sat, contrast; uniform vec3 tint; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint; vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease, frame]; frame 'T' = relative to the tractor, 'S' = relative to the station gate ----------
const PX = -600; // pedal insert lives far away
const CK = [
  [0.0, [17, 2.5, 2.6], [1.6, 2.1, 0], 46, , 'T'], [1.1, [6.4, 2.0, 1.5], [1.4, 2.45, 0], 56, 'glide', 'T'],
  [1.12, [PX - 0.75, 1.0, 2.9], [PX + 0.12, 0.42, 0.05], 42, 'cut'], [1.98, [PX - 0.55, 0.8, 2.35], [PX + 0.15, 0.3, 0.05], 42],
  [2.0, [17, 3.4, 7.0], [5, 1.3, 0.8], 50, 'cut', 'T'], [2.6, [12, 5.0, 10], [3, 1.5, 1.0], 52, , 'T'], [2.75, [-15, 8.6, 6.9], [20, 3.2, 0], 53, 'cut', 'T'], [3.52, [-17, 9.5, 6.0], [30, 4.0, 0], 50, , 'T'],
  [3.54, [4.5, 2.95, 0.85], [1.0, 2.68, 0], 44, 'cut', 'T'], [4.48, [3.75, 2.9, 0.5], [1.0, 2.72, 0], 44, , 'T'],
  [4.5, [-8, 4.0, 21], [-1, 4.2, 0], 58, 'cut', 'S'], [5.05, [-3, 4.6, 24], [8, 5.6, 0], 60, , 'S'], [5.74, [0, 6.0, 30], [15, 9.0, 0], 60, , 'S'],
  [5.76, [-19, 5.0, 7.5], [2, 2.6, 0], 52, 'cut', 'T'], [7.2, [-16.5, 6.5, 6.5], [8, 3.0, 0], 52, , 'T'], [8.4, [-12, 9.5, 5.5], [34, 6.5, 0], 50, 'glide', 'T'], [8.88, [-10.5, 9.0, 5.0], [34, 7.5, 0], 47, , 'T'],
  // the day before: engineers
  [8.9, [-9.4, 2.0, 15.2], [-9.5, 1.25, 8], 46, 'cut'], [11.1, [-9.45, 1.95, 13.6], [-9.5, 1.3, 8], 46], [11.75, [-9.85, 3.9, 10.9], [-9.8, 0.95, 9.2], 46, 'glide'], [12.95, [-9.0, 3.7, 10.8], [-9.0, 0.95, 9.4], 45], [13.35, [-8.95, 3.4, 10.6], [-8.95, 0.95, 9.42], 44],
  // the ramp road
  [13.4, [-16, 7, 12], [-3, 0, 0.5], 50, 'cut'], [14.35, [-15, 11, 11], [2, 0, 1.2], 50, 'glide'], [15.5, [-13, 15, 14], [20, 0, 6], 50], [16.2, [-12, 24, 13], [30, 0, 6.5], 52, 'glide'], [17.0, [-10, 26, 12], [30, 0, 6.5], 52], [18.0, [-14, 27, 6], [14, 0, 5], 50, 'glide'], [18.75, [-13, 26, 6], [15, 0, 5], 50],
  // clearing, digging
  [18.95, [41.5, 4.6, 25.2], [36.2, 1.0, LZ], 50, 'cut'], [21.05, [63, 4.2, 24], [58, 0.9, LZ], 50], [21.12, [40.5, 2.4, 31], [40.8, -0.2, LZ], 48, 'cut'], [22.95, [46.2, 1.6, 30], [46.7, -0.3, LZ], 48],
  // drainage, filling
  [23.4, [44, 0.9, 22.5], [44, -0.15, LZ], 48, 'glide'], [26.3, [45.2, 0.7, 21.8], [45.2, -0.2, LZ], 48], [26.8, [46.5, 2.4, 26], [46.5, 0.5, LZ - 2], 48, 'glide'], [28.2, [46.5, 2.2, 25.5], [46.5, 0.4, LZ - 2], 48], [28.9, [46.5, 1.2, 22.5], [46.5, 0.05, LZ], 48, 'glide'], [29.58, [46.5, 1.2, 22.2], [46.5, 0.05, LZ], 48],
  // what if
  [29.6, [63, 5.0, 25], [40, 1.2, LZ], 54, 'cut'], [32.2, [65, 4.5, 28], [50, 1.4, 16], 54], [32.22, [23.5, 7.0, LZ], [52, -1.0, LZ], 50, 'cut'], [34.6, [25.5, 8.2, LZ], [56, -1.5, LZ], 50],
  // the run
  [34.62, [12, 1.2, 3.4], [1.0, 2.1, 0], 56, 'cut', 'T'], [35.64, [8.0, 1.6, 2.2], [1.2, 2.4, 0], 56, , 'T'], [35.66, [PX - 0.75, 1.0, 2.9], [PX + 0.12, 0.42, 0.05], 42, 'cut'], [36.7, [PX - 0.55, 0.8, 2.35], [PX + 0.15, 0.3, 0.05], 42],
  [36.72, [4.6, 3.0, 0.7], [1.2, 2.6, 0], 48, 'cut', 'T'], [37.45, [4.1, 2.95, 0.5], [1.2, 2.6, 0], 48, , 'T'], [37.47, [-20, 9.5, 7], [14, 0.5, 5], 54, 'cut', 'T'], [38.77, [-16, 7.5, 0], [16, 0.2, 0.5], 54, , 'T'],
  [38.8, [4.5, 3.0, 14.5], [0.9, 1.35, 0], 52, 'cut', 'T'], [40.4, [1.8, 2.0, 12.8], [0.3, 1.35, 0], 52, , 'T'], [41.96, [1.6, 1.9, 12.4], [0.5, 1.4, 0], 52, , 'T'],
  // the bill
  [42.0, [82.5, 2.3, 12.0], [76.8, 1.35, LZ], 46, 'cut'], [44.05, [81.6, 2.1, 11.8], [76.8, 1.3, LZ], 46], [44.9, [81.5, 2.2, 11.8], [76.8, 1.25, LZ], 46], [46.5, [86.5, 4.6, 13.5], [76, 1.6, LZ - 0.4], 48, 'glide'],
];
if (POSTER) { CK.length = 0; CK.push([0, [8.6, 1.35, 3.0], [1.0, 3.1, 0.2], 58, , 'T'], [99, [8.6, 1.35, 3.0], [1.0, 3.1, 0.2], 58, , 'T']); }

export async function init(renderer, W, Hh, Q) {
  await loadMatteFonts(); renderer.localClippingEnabled = true;
  const cutPlane = new THREE.Plane(V3(0, 0, -1), ZC), clearPlane = new THREE.Plane(V3(1, 0, 0), 0);
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd8e8f0, 130, 760); const cam = new THREE.PerspectiveCamera(48, W / Hh, 0.1, 2000); const C = (h) => new THREE.Color(h);
  // ---------- sky, lights ----------
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: C(0x2f8ce4) }, hor: { value: C(0xe4f0f4) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP; float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); s+=a*mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); p*=2.0; a*=0.5; } return s; }
      void main(){ vec3 d = normalize(vP); float h = clamp(d.y*1.5+0.04,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65)); vec2 q = d.xz/(d.y+0.25)*1.7; c = mix(c, vec3(1.0), smoothstep(0.5,0.82,fbm(q))*smoothstep(0.0,0.25,d.y)*0.28); gl_FragColor = vec4(c,1.0);
      #include <colorspace_fragment>
      }` })));
  scene.add(new THREE.HemisphereLight(0xe2f0ff, 0xb4aa80, 1.45)); const sun = new THREE.DirectionalLight(0xffecc8, 2.9); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.setScalar(Q === 'final' ? 4096 : 2048); sun.shadow.radius = 5; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  const fill = new THREE.DirectionalLight(0xd8e6ff, 0.8); fill.position.set(8, 3, 14); scene.add(fill);

  // ---------- ground: grass with a hole for the lane ----------
  const tG = TX.grass(8), tGr = TX.gravel(9), tSoil = TX.soil(7, '#dcc4a8'); const grassM = new THREE.MeshStandardMaterial({ map: tG.map, color: new THREE.Color(1.75, 1.6, 1.3), clippingPlanes: [cutPlane] });
  const uvWorld = (g, k) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / k, p.getZ(i) / k); return g; };
  const flatP = (x0, x1, z0, z1, m, y = 0, nx = 0, k = 5) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx || Math.ceil((x1 - x0) / 8), Math.max(1, Math.ceil((z1 - z0) / 8))); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const o = new THREE.Mesh(uvWorld(g, k), m); o.receiveShadow = true; scene.add(o); return o; };
  const HX0 = P0 - 2, HX1 = P1 + 2, HZ0 = LZ - 3.4, HZ1 = LZ + 3.4;
  const baseM = grassM.clone(); groundShader(grassM, 'grass'); groundShader(baseM, 'grass'); flatP(-500, 500, -300, 300, baseM, -12); // seen only through hairline seams
  flatP(-500, 500, -300, HZ0, grassM); flatP(-500, 500, HZ1, 300, grassM); flatP(-500, HX0, HZ0, HZ1, grassM); flatP(HX1, 500, HZ0, HZ1, grassM);
  const patchM = grassM.clone(); groundShader(patchM, 'grass'); patchM.clippingPlanes = [cutPlane, clearPlane]; const patch = flatP(HX0, HX1, HZ0, HZ1, patchM, 0.05);
  // lane bed (animated): grass -> bare earth -> pit -> gravel
  const LNX = 250, LNZ = 34; const laneG = new THREE.PlaneGeometry(HX1 - HX0, HZ1 - HZ0, LNX, LNZ); laneG.rotateX(-Math.PI / 2); laneG.translate((HX0 + HX1) / 2, 0, LZ); uvWorld(laneG, 3); const lp = laneG.attributes.position, lc = new Float32Array(lp.count * 3); laneG.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const laneM = new THREE.MeshStandardMaterial({ map: tGr.map, bumpMap: tGr.bump, bumpScale: 2.4, vertexColors: true, clippingPlanes: [cutPlane] }); const lane = new THREE.Mesh(laneG, laneM); lane.receiveShadow = true; lane.frustumCulled = false; scene.add(lane);
  const cE = C(0xc98f5c), cP = C(0xa8703f), cGr = C(0xd8d0c4), cS = C(0xffe2a8); let TS = null; // current truck state
  const floorY = (x, z, t) => -D * pitX(x) * pitZ(z) * digK(x, t);
  const bump = (x, z) => 0.05 * Math.sin(x * 2.1 + z) * Math.cos(z * 2.7 - x) + 0.03 * Math.sin(x * 5.3 + z * 4.1);
  function rut(x, z, t) { if (t < 38.6 || !TS) return 0; const xf = TS.x + TR.axF; const k = smooth(seg(x, P0, P0 + 5)); let y = 0; const gz = Math.exp(-((Math.abs(z - LZ) - 1.0) ** 2) / 0.09); if (x < xf + 0.2) y -= 0.34 * gz * smooth(seg(xf + 0.2 - x, 0, 0.7)) * k; const dx = x - xf - 0.95; y += 0.42 * k * Math.exp(-dx * dx / 0.35) * Math.exp(-((z - LZ) ** 2) / 2.6); const e = Math.exp(-((Math.abs(z - LZ) - 1.62) ** 2) / 0.05); if (x < xf + 0.6) y += 0.16 * e * k; return y; }
  function laneY(x, z, t) { const f = floorY(x, z, t), k = fillK(x, t); return k > 0 && f < -0.01 ? f * (1 - k) + bump(x, z) * k + rut(x, z, t) * k : f; }
  let laneKey = '';
  function updLane(t) { const key = t < 19 ? 'a' : t < 29.5 ? 't' + t : t < 38.6 ? 'b' : 't' + t; if (key === laneKey) return; laneKey = key; for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), z = lp.getZ(i); lp.setY(i, laneY(x, z, t)); const f = floorY(x, z, t), k = fillK(x, t); const c = cE.clone().lerp(cP, clamp(-f / D)); if (k > 0 && f < -0.05) { const s = smooth(seg(k, 0.62, 0.95)); c.lerp(cGr.clone().lerp(cS, s * 0.85), smooth(seg(k, 0.02, 0.12))); } c.toArray(lc, i * 3); } lp.needsUpdate = true; laneG.attributes.color.needsUpdate = true; laneG.computeVertexNormals(); }

  // ---------- section face ----------
  const SEC = new THREE.Group(); scene.add(SEC); const SX = []; for (let x = -40; x < 26; x += 3) SX.push(x); for (let x = 26; x <= 92; x += 0.2) SX.push(x); for (let x = 95; x < 160; x += 4) SX.push(x); const SR = 7;
  const mkStrip = (rows, m, order) => { const n = SX.length * rows, g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); for (let i = 0; i < SX.length - 1; i++) for (let k = 0; k < rows - 1; k++) { const q = i * rows + k; idx.push(q, q + 1, q + rows, q + 1, q + rows + 1, q + rows); } g.setIndex(idx); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; SEC.add(o); return g; };
  const soilCol = new Float32Array(SX.length * SR * 3); const soilG = mkStrip(SR, new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 1.5, vertexColors: true }), 0); soilG.setAttribute('color', new THREE.BufferAttribute(soilCol, 3));
  const curM = (tex, col, op) => new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: op, depthWrite: false }); const gravT = tGr.map.clone(); gravT.needsUpdate = true; const tSand = TX.sand(10); const sandT = tSand.map.clone(); sandT.needsUpdate = true;
  const gravM = curM(gravT, 0xe6ddd0, 0.8), sandM = curM(sandT, 0xf0cf90, 0.85); const gravG = mkStrip(2, gravM, 6), sandG = mkStrip(2, sandM, 7); const lipG = mkStrip(2, new THREE.MeshBasicMaterial({ color: 0xffedc4 }), 8); const turfG = mkStrip(2, new THREE.MeshBasicMaterial({ color: 0x86b04c }), 1);
  const setQ = (g, i, rows, k, x, y, z) => { const j = i * rows + k; g.attributes.position.setXYZ(j, x, y, z); g.attributes.uv.setXY(j, x / 2.6, y / 2.6); };
  const c1 = C(0xffeed4), c2 = C(0xe0b48c), c3 = C(0xb48a68);
  function updSec(t) { SX.forEach((x, i) => { const inL = x > HX0 && x < HX1; const f = inL ? floorY(x, ZC, t) : 0, top = inL ? laneY(x, ZC, t) : 0; for (let k = 0; k < SR; k++) { const y = lerp(f, -9, Math.pow(k / (SR - 1), 1.7)); setQ(soilG, i, SR, k, x, y, ZC); const d = clamp(-y / 5), c = d < 0.35 ? c1.clone().lerp(c2, d / 0.35) : c2.clone().lerp(c3, (d - 0.35) / 0.65); c.toArray(soilCol, (i * SR + k) * 3); }
      const has = top - f > 0.03, mid = has ? Math.min(top, Math.max(f, lerp(f, 0, 0.62))) : f; setQ(gravG, i, 2, 0, x, has ? mid : f, ZC + 0.002); setQ(gravG, i, 2, 1, x, f, ZC + 0.002); setQ(sandG, i, 2, 0, x, has ? Math.max(mid, top) : f, ZC + 0.003); setQ(sandG, i, 2, 1, x, mid, ZC + 0.003); setQ(lipG, i, 2, 0, x, has ? top + 0.01 : f, ZC + 0.01); setQ(lipG, i, 2, 1, x, has ? top - 0.05 : f, ZC + 0.01);
      const gr = !inL || (x > clearX(t) && f > -0.02) ; setQ(turfG, i, 2, 0, x, gr ? 0.06 : -8.9, ZC + 0.004); setQ(turfG, i, 2, 1, x, gr ? -0.16 - 0.05 * Math.sin(x * 3) : -8.95, ZC + 0.004); }); for (const g of [soilG, gravG, sandG, lipG, turfG]) { g.attributes.position.needsUpdate = true; g.attributes.uv.needsUpdate = true; } soilG.attributes.color.needsUpdate = true; const op = t > 38 ? 0.6 : 0.9; gravM.opacity = op; sandM.opacity = t > 38 ? 0.5 : 0.92; }
  { const r = rng(14); const sM = [sm(0xd8c4a4), sm(0xa8866a), sm(0xe9dcc4)]; for (let i = 0; i < 260; i++) { const x = 24 + r() * 60, y = -D - 0.35 - r() * 5; const m = new THREE.Mesh(new THREE.SphereGeometry(0.06 + r() * 0.16, 14, 10), sM[i % 3]); m.position.set(x, y, ZC); m.scale.set(1.25, 0.8, 0.3); m.rotation.z = r() * 3; SEC.add(m); } }

  const back = new THREE.Mesh(new THREE.PlaneGeometry(P1 - P0 - 1, 3.4), new THREE.MeshStandardMaterial({ map: tGr.map, color: 0xf2dcae })); back.position.set((P0 + P1) / 2 + 1, -1.77, LZ - HW + 0.3); { const uv = back.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 19, uv.getY(i) * 1.15); } SEC.add(back); // behind the translucent fill
  // ---------- asphalt ----------
  const asphT = TX.gravel(21); const asph = new THREE.MeshStandardMaterial({ map: asphT.map, color: 0x7c7a86, clippingPlanes: [cutPlane] }), white = new THREE.MeshStandardMaterial({ color: 0xfff7ea, clippingPlanes: [cutPlane] }), yell = new THREE.MeshStandardMaterial({ color: 0xffc23d, clippingPlanes: [cutPlane] });
  groundShader(asph, 'road'); flatP(-500, 500, -3.9, 3.9, asph, 0.03, 250, 3); for (const z of [-3.5]) flatP(-500, 500, z - 0.09, z + 0.09, white, 0.055, 250); flatP(-500, -2, 3.41, 3.59, white, 0.055, 120); flatP(20, 500, 3.41, 3.59, white, 0.055, 120);
  { const g = new THREE.PlaneGeometry(4, 0.2); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, white, 100); const q = new THREE.Matrix4(); for (let i = 0; i < 100; i++) m.setMatrixAt(i, q.makeTranslation(-450 + i * 9, 0.055, 0)); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); }
  const ribbon = (x0, x1, off, w, mat, y) => { const N = 120, pos = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const x = lerp(x0, x1, i / N), dz = (zP(x + 0.05) - zP(x - 0.05)) / 0.1, L = Math.hypot(1, dz), nx = -dz / L, nz = 1 / L; for (const s of [-1, 1]) { const px = x + nx * (off + s * w / 2), pz = zP(x) + nz * (off + s * w / 2); pos.push(px, y, pz); uv.push(px / 3, pz / 3); } if (i < N) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.N = N * 6; m.userData.x0 = x0; scene.add(m); return m; };
  const ramp = [ribbon(-6, P0 + 0.2, 0, 5.2, asph, 0.045), ribbon(7, P0, -2.35, 0.18, yell, 0.07), ribbon(0, P0, 2.35, 0.18, yell, 0.07)];
  const chev = new THREE.Group(); scene.add(chev); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const b = box(chev, 1.3, 0.02, 0.28, yell, 14 + k * 3.2, 0.075, zP(14 + k * 3.2) + s * 0.42); b.rotation.y = -Math.atan((zP(14.1 + k * 3.2) - zP(14 + k * 3.2)) / 0.1) + s * 0.6; }
  // survey stakes along the future lane
  const stakes = new THREE.Group(); scene.add(stakes); for (let x = P0; x <= P1; x += 5.8) for (const s of [-1, 1]) { const c = cyl(stakes, 0.07, 0.07, 1.1, sm(0xfff7ea), x, 0.55, LZ + s * 3.1, 10); c.castShadow = true; box(stakes, 0.5, 0.3, 0.04, sm(0xff5548), x + 0.25, 0.95, LZ + s * 3.1, 0.01); }

  // ---------- berms ----------
  const mkBerm = (z0, x0, x1, along = true) => { const N = 130, M = 14, g = new THREE.PlaneGeometry(1, 1, N, M); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, color: 0xf0dcc0, clippingPlanes: [cutPlane] })); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 3, uv.getY(i) * 1.5);
    o.userData.upd = (t) => { for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = 1 - j / M, x = lerp(x0, x1, u), a = (v - 0.5) * 2, n = 0.12 * Math.sin(x * 1.3 + z0) + 0.08 * Math.sin(x * 3.1 + v * 5); const k = along ? bermK(x, t) : bermK(P1 + 4, t); const e = smooth(seg(u, 0, 0.06)) * (1 - smooth(seg(u, 0.94, 1))); const h = (1.75 + n * 1.6) * Math.cos(a * Math.PI / 2) ** 1.25 * k * e - 0.02; const w = a * -1.75; p.setXYZ(j * (N + 1) + i, along ? x : P1 + 5 + w, h, along ? z0 + w : x); } p.needsUpdate = true; g.computeVertexNormals(); }; scene.add(o); return o; };
  const berms = [mkBerm(LZ - 4.7, 26, 94), mkBerm(LZ + 4.7, 26, 94), mkBerm(0, LZ - 6, LZ + 6, false)]; let bermKey = '';
  // lane signs (ready ramp)
  const rampSign = makeRoadSign('АВАРИЙНЫЙ\nСЪЕЗД', '#ffc93a', 3.6, 1.7); rampSign.position.set(6, 0, 8.2); scene.add(rampSign);

  // ---------- decor ----------
  const near = new THREE.Group(); scene.add(near); const free = (x, z, tree) => { if (z > -12.5 && z < 0 && tree) return false; if ((x > 70 && x < 150 || x > 162) && Math.abs(z) < 46) return false; if (tree) return !(z > 0 && z < 36 && x > -24 && x < 104); return !(z > 0 && z < 27 && x > -16 && x < 100); }; const world = buildScenery({ scene, near, ZC, free }), traffic = makeTraffic(scene); { const r = rng(31);
    for (const side of [0, 1]) { const N = 2400, tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.55, 6), sm(0x9ccc50), N), fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 8), sm(0xffffff), 700), q = new THREE.Matrix4(), e = new THREE.Euler(), qq = new THREE.Quaternion(), cs = [C(0xffffff), C(0xffc93a), C(0xff8fb0)]; const spot = () => { for (;;) { const x = -40 + r() * 145, z = side ? ZC + 0.6 + r() * 26 : ZC - 0.2 - r() * 40; if (Math.abs(z) < 4.8 || (x > -8 && x < 32 && Math.abs(z - zP(x)) < 3.6) || (x > 26 && x < 97 && Math.abs(z - LZ) < 6.8) || (x > 34 && x < 58 && z < LZ && z > 0) || (Math.abs(x + 9.5) < 3 && z > 6 && z < 13)) continue; return [x, z]; } };
      for (let i = 0; i < N; i += 3) { const [x, z] = spot(); for (let k = 0; k < 3; k++) { q.compose(V3(x + (k - 1) * 0.09, 0.18, z), qq.setFromEuler(e.set(0, r() * 6, (1 - k) * 0.35)), V3(1, 0.7 + r() * 0.6, 1)); tuft.setMatrixAt(i + k, q); } } let fc = [0, 0]; for (let i = 0; i < 700; i++) { if (i % 5 === 0) fc = spot(); const x = fc[0] + (i % 5 ? (r() - 0.5) * 1.1 : 0), z = fc[1] + (i % 5 ? (r() - 0.5) * 0.9 : 0); fl.setMatrixAt(i, q.makeTranslation(x, 0.16, z)); fl.setColorAt(i, cs[Math.floor(i / 5) % 3]); } for (const m of [tuft, fl]) { m.frustumCulled = false; m.receiveShadow = true; (side ? near : scene).add(m); } }
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), sm(0xfff7ea), 140), cap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), sm(0xff5548), 140); const q = new THREE.Matrix4(); for (let i = 0; i < 140; i++) { const s = i % 2, x = -250 + Math.floor(i / 2) * 6, hide = s && x > -4 && x < 24; q.makeTranslation(x, hide ? -5 : 0.47, s ? 4.4 : -4.4); post.setMatrixAt(i, q); q.makeTranslation(x, hide ? -5 : 0.8, s ? 4.4 : -4.4); cap.setMatrixAt(i, q); } post.castShadow = true; post.frustumCulled = cap.frustumCulled = false; scene.add(post, cap); scene.add(mountains()); }
  // bushes and stones on the lane, swept by the dozer
  const junk = []; { const r = rng(77); for (let i = 0; i < 34; i++) { const x = 32 + r() * 54, z = LZ - 2.4 + r() * 4.8; const o = i % 3 ? new THREE.Mesh(new THREE.SphereGeometry(0.28 + r() * 0.3, 18, 14), sm([0x7db355, 0x5fa348][i % 2])) : new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 + r() * 0.25, 1), sm(0xb8b0a4)); o.castShadow = true; o.position.set(x, 0.22, z); scene.add(o); junk.push({ o, x, z, r: r() }); } }
  const station = makeStation(); scene.add(station); const sign1 = makeRoadSign('АТОМНАЯ\nСТАНЦИЯ', '#ffc93a', 3.4, 1.8); scene.add(sign1); const barr = makeBarrier(); scene.add(barr); const car = makeCar(0xffc23d, 2); scene.add(car);

  // ---------- vehicles and people ----------
  const truck = makeTruck(); scene.add(truck); const U = truck.userData; const dozer = makeDozer(), dozer2 = makeDozer(), roller = makeRoller(), exc = makeExcavator(); scene.add(dozer, dozer2, roller, exc); const tips = [[41.2, 0x18a07a], [46.4, 0x3f8fe8], [51.6, 0xe0564a]].map(([x, c]) => { const g = makeTipper(c); g.position.set(x, 0, LZ - 6.35); g.rotation.y = Math.PI / 2; scene.add(g); return g; });
  const mkDriver = () => { const h = new Char3D({ smooth: true, coat: '#e8433a', pants: '#3a5fa8', shoes: '#b5622e', sole: '#f6efe0', coatLen: 0, hair: '#5a3422', skin: '#f2bf96', stubble: true }); const v = h.M.coat.clone(); v.color.set('#33427a'); v.side = THREE.DoubleSide; const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.247, 0.56, 48, 1, true, 0.42, Math.PI * 2 - 0.84), v); vest.scale.z = 0.76; vest.position.y = 0.33; h.spine.add(vest);
    h.hair.visible = false; h.head.add(makeSmoothHair('#5a3422')); const cg = new THREE.Group(); cg.position.set(0, 0.4, 0); cg.rotation.x = -0.12; h.head.add(cg); const cm = sm(0xffc23d); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.345, 40, 20, 0, 6.284, 0, Math.PI / 2), cm); dome.scale.set(1, 0.8, 1.02); cg.add(dome); const br = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 16), sm(0x2f7fe0)); br.scale.set(0.85, 0.09, 0.8); br.position.set(0, 0.03, 0.3); cg.add(br); clay(h); return h; };
  const drv = mkDriver(); drv.group.scale.setScalar(1.08); U.C.add(drv.group); drv.group.rotation.y = Math.PI / 2; drv.group.position.set(TR.seat[0], TR.seat[1] - 0.98 * 1.08, 0); const drv2 = mkDriver(); scene.add(drv2.group);
  const mkEng = (o, helm, vest) => { const h = new Char3D({ smooth: true, coatLen: 0, sole: '#f6efe0', ...o }); const v = sm(vest); v.side = THREE.DoubleSide; const w = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.25, 0.58, 48, 1, true, 0.3, Math.PI * 2 - 0.6), v); w.scale.z = 0.77; w.position.y = 0.33; h.spine.add(w); for (const y of [0.18, 0.4]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(lerp(0.249, 0.214, y / 0.62) , lerp(0.252, 0.217, y / 0.62), 0.055, 48, 1, true, 0.3, Math.PI * 2 - 0.6), sm(0xfff7ea)); s.material.side = THREE.DoubleSide; s.scale.z = 0.785; s.position.y = y; h.spine.add(s); }
    h.hair.visible = false; h.head.add(makeSmoothHair(o.hair)); const hg = new THREE.Group(); hg.position.set(0, 0.4, 0); hg.rotation.x = -0.1; h.head.add(hg); const hm = sm(helm); const dm = new THREE.Mesh(new THREE.SphereGeometry(0.355, 40, 20, 0, 6.284, 0, Math.PI / 2), hm); dm.scale.set(1, 0.9, 1.04); hg.add(dm); const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.035, 48), hm); rim.scale.z = 1.12; rim.position.set(0, 0.01, 0.03); hg.add(rim); const rd = box(hg, 0.09, 0.05, 0.66, hm, 0, 0.31, 0.02, 0.02); rd.scale.z = 0.5; void rd; clay(h); scene.add(h.group); return h; };
  const e1 = mkEng({ coat: '#5a80c8', pants: '#3a4a6a', shoes: '#8a5a34', hair: '#8a8078', skin: '#f6c8a0', mustache: '#8a8078' }, 0xfff7ea, 0xff8a2a), e2 = mkEng({ coat: '#f6efe0', pants: '#4a5a4a', shoes: '#6a4a34', hair: '#3a2418', skin: '#d99a6c' }, 0xffc23d, 0x9ad03a), e3 = mkEng({ coat: '#c85a4a', pants: '#3a4a6a', shoes: '#6a4a34', hair: '#a05a2a', skin: '#f6c8a0' }, 0xffc23d, 0xff8a2a);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.09, 8, 16), e1.M.skin); thumb.position.set(0, -0.15, 0.02); e1.hands[0].add(thumb);
  U.C.traverse((o) => { if (o.isMesh && o.getWorldPosition(V3()).y > 3.2) o.castShadow = false; }); const lampIn = new THREE.PointLight(0xfff0dc, 5, 5, 1.5); lampIn.position.set(3.0, 2.95, 0.5); U.C.add(lampIn);
  const table = makeBlueprint(); scene.add(table); table.position.set(-9.5, 0, 9.1); const bulb = makeBulb(); scene.add(bulb); const bill = makeBill(); scene.add(bill); const ped = makePedals(); ped.position.x = PX; scene.add(ped);
  // drainage: main pipe near the section + cross pipes
  const pipes = []; const holeM = sm(0x2a5a7a); for (let k = 0; k < 19; k++) { const g = new THREE.Group(); const m = sm(0x3f9fe0); const c = cyl(g, 0.24, 0.24, 2.94, m, 0, 0, 0, 28); c.rotation.z = Math.PI / 2; const j = cyl(g, 0.29, 0.29, 0.3, sm(0x2f7fc0), 1.45, 0, 0, 28); j.rotation.z = Math.PI / 2; for (let i = 0; i < 6; i++) for (const a of [0.35, 1.15]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), holeM); h.position.set(-1.2 + i * 0.48, Math.sin(a) * 0.235, Math.cos(a) * 0.235); g.add(h); } shadowAll(g); const x = 34 + k * 2.95; g.userData = { x, t0: 23.35 + Math.abs(x - 42) * 0.075 }; scene.add(g); pipes.push(g); }

  // ---------- instanced clay balls: smoke, dust, gravel, water, sparks ----------
  const NB = 1500; const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }), NB); balls.frustumCulled = false; balls.castShadow = true; for (let i = 0; i < NB; i++) balls.setColorAt(i, C(0xffffff)); scene.add(balls); let nb = 0; const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), vs = V3(), vv = V3();
  const ball = (x, y, z, r, col) => { if (nb >= NB || r < 0.004) return; m4.compose(vv.set(x, y, z), q0, vs.setScalar(r)); balls.setMatrixAt(nb, m4); balls.setColorAt(nb++, col); };
  const WH = [C(0xffffff), C(0xeee8e0), C(0xe0dad2)], DU = [C(0xf0d2a4), C(0xe2bd88), C(0xd4a870)], GRV = [C(0xd8d0c4), C(0xa8a096), C(0xf0cf90), C(0xc0a078)], FI = [C(0xffd24a), C(0xff8a2a), C(0xff5548), C(0x6a5a58)], WA = [C(0x5ab4f0), C(0x9ad4fa)];
  // stream(t, rate, life, fn(u, i, tb)): deterministic emitter
  const stream = (t, a, b, rate, life, fn) => { const i1 = Math.floor((Math.min(t, b) - a) * rate), i0 = Math.max(0, Math.ceil((t - life - a) * rate)); for (let i = i0; i <= i1; i++) { const tb = a + i / rate, u = (t - tb) / life; if (u >= 0 && u < 1) fn(u, i, tb, t - tb); } };
  const burst = (t, t0, n, life, fn) => { const dt = t - t0; if (dt < 0 || dt > life) return; for (let i = 0; i < n; i++) fn(dt / life, i, dt); };

  applyMatte(scene, { skip: (o, m) => m === drv.faceMat || m === drv2.faceMat || m === e1.faceMat || m === e2.faceMat || m === e3.faceMat });

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType) }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh); composer.addPass(new RenderPass(scene, cam));
  composer.addPass(makeAO(cam, W, Hh)); // contact shadows + NaN clamp
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM * 0.7, 0.5, 0.92)); composer.addPass(new OutputPass()); composer.addPass(makeMatteSmooth(W, Hh)); const grade = new ShaderPass(GradeShader); composer.addPass(grade); composer.addPass(makeSoftHighlights(0.78)); const hud = new TruckHUD(renderer, W, Hh);

  const win = (t, a, b, f = 0.2) => (t < a || t > b ? 0 : smooth(Math.min(seg(t, a, a + f), 1 - seg(t, b - f, b))));
  // ---------- truck pose ----------
  function truckPose(t) { const q = truckAt(t); const e = 1 / 120, x5 = q.x + TR.piv; let yaw = 0, ty = 0; if (q.path) { const f = (x) => Math.atan2(zP(x + 0.8) - zP(x - 0.8), 1.6); yaw = -f(q.x); const xr = q.x - 7.6; ty = -Math.atan2(zP(x5) - zP(xr), x5 - xr) - yaw; } else yaw = -(truckAt(t + e).z - truckAt(t - e).z) / Math.max(0.05, truckAt(t + e).x - truckAt(t - e).x) * 0.8; if (q.slide) { yaw = q.slide; ty = -q.slide * 0.8; }
    const v = clamp((truckAt(t + e).x - truckAt(t - e).x) / (2 * e), 0, 40); const wb = q.wob * Math.min(1, v / 12); const sk = q.path ? sinkAt(q.x) : 0, skT = q.path ? sinkAt(q.x - 8) : 0;
    truck.visible = q.x > -400; truck.position.set(q.x, -sk + 0.022 * wb * Math.sin(t * 8.3), q.z); truck.rotation.set(q.roll || 0, yaw, 0, 'YXZ'); if (q.roll) truck.position.y += Math.sin(Math.min(q.roll, 1.571)) * 1.25; U.C.rotation.set(0.014 * wb * Math.sin(t * 4.1), 0, 0.01 * wb * Math.sin(t * 5.7) - (q.path ? 0.05 * win(t, 38.9, 41.6, 0.5) : 0)); U.T.rotation.set(0.012 * wb * Math.sin(t * 3.7 + 1), ty, Math.atan2(skT - sk, 8) * -1);
    const spin = q.path && t > T_PIT ? runX(t) : q.x; U.wheels.forEach((w) => (w.rotation.z = -spin / 0.52)); const st = q.path ? clamp((zP(q.x + 4) - 2 * zP(q.x + 1) + zP(q.x - 2)) * 0.35, -0.5, 0.5) : 0.1 * wb * Math.sin(t * 2.6); const turn = win(t, 36.95, 38.3, 0.35); U.steer.forEach((s) => (s.rotation.y = -(st + 0.0))); U.sw.rotation.z = -(turn * 2.6 + 0.35 * Math.sin(t * 2.6) * wb); TS = { ...q, yaw, v }; return TS; }
  function peopleUpdate(t) {
    // driver in the cab
    { const sh = Math.sin(t * 5.5) * 0.045, turn = win(t, 36.95, 38.4, 0.3), relax = smooth(seg(t, 41.5, 41.9)); let p = { legR: [1.45, 0.1], legL: [1.45, 0.1], kneeR: 1.3, kneeL: 1.3, armR: [1.18, 0.12 + turn * 0.25, 0], armL: [1.18, 0.12 - turn * 0.1, 0], elbowR: 0.42 + turn * 0.35, elbowL: 0.42 - turn * 0.2, spine: [0.1 + sh * 0.6, turn * 0.25, sh * 0.8 - turn * 0.22], head: [-0.06 + sh, sh * 2, sh - turn * 0.1] }; let f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; if (t > 3.9 && t < 4.5) f = { eyes: t > 4.12 && t < 4.26 ? 'closed' : 'wide', mouth: 'wavy', brow: 'angry' }; if (t > 36.72 && t < 37.05) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; else if (t > 37.05 && t < 41.5) f = { eyes: 'open', mouth: 'scream', brow: 'worried' }; if (t > 38.8 && t < 41.4) f = { eyes: 'squeeze', mouth: 'wavy' }; if (relax > 0) { p = mixPose(p, { ...p, head: [0.1, 0, 0], spine: [-0.05, 0, 0] }, relax); f = { eyes: 'happy', mouth: 'grin' }; } if (t > 34.6 && t < 35.4) f = { eyes: 'open', mouth: 'smile', brow: null }; if (POSTER) f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; drv.pose(p); drv.setFace(f); drv.group.visible = t < 41.999 || POSTER; }
    const stand = (h, x, z, ry, p, f) => { h.group.position.set(x, 0.1, z); h.group.rotation.set(0, ry, 0); h.pose(p); h.setFace(f); }; const A = t > 8.899 && t < 13.4, B = t > 41.999; const br = Math.sin(t * 2.6) * 0.02;
    e1.group.visible = A || B; thumb.visible = t > 44.12; e2.group.visible = A; e3.group.visible = A || (t > 23.0 && t < 26.6); drv2.group.visible = B; bill.visible = t > 42.3; bulb.visible = t > 10.6 && t < 11.6; table.visible = t > 8.899 && t < 13.4;
    if (A) { const id = smooth(seg(t, 10.35, 10.8)), th = 1 - id; const j = Math.abs(wobble(t, 10.62, 2, 3)) * 0.12; stand(e1, -9.5, 7.85, 0, mixPose({ armR: [2.1, -0.25, 0.5], elbowR: 2.0, armL: [0.75, -0.2, 0.6], elbowL: 1.5, head: [0.12, Math.sin(t * 1.5) * 0.12, 0.1], spine: [0.04 + br, 0, 0] }, { armR: [3.0, -0.35, 0], elbowR: 0.1, armL: [0.5, 0.5, 0], elbowL: 1.2, head: [-0.05, 0, 0] }, id), th > 0.5 ? { eyes: 'open', mouth: 'flat', brow: 'worried' } : { eyes: 'happy', mouth: 'grin', brow: null }); e1.group.position.y += j; const lean = smooth(seg(t, 11.15, 11.7)); if (lean > 0) e1.pose(mixPose({ armR: [3.0, -0.35, 0], elbowR: 0.1, armL: [0.5, 0.5, 0], elbowL: 1.2, spine: [0.04 + br, 0, 0], head: [-0.05, 0, 0] }, { armR: [0.9, 0.05, 0], elbowR: 0.5, armL: [0.9, 0.05, 0], elbowL: 0.5, spine: [0.22, 0, 0], head: [0.25, 0, 0] }, lean));
      stand(e2, -10.7, 8.15, 0.35, { armR: [0.4, 0.3, 0], elbowR: 0.9, armL: [0.9, 0.1, 0], elbowL: 0.3, spine: [0.08, 0, 0], head: [0.1, 0.35 * id, Math.sin(t * 2) * 0.05] }, id > 0.5 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'open', mouth: 'flat', brow: null }); stand(e3, -8.3, 8.15, -0.35, { armR: [0.9, 0.1, 0], elbowR: 0.3, armL: [0.2, 0.2, 0], elbowL: 0.4, head: [0.1, -0.35 * id, 0] }, id > 0.5 ? { eyes: 'happy', mouth: 'smile', brow: null } : { eyes: 'half', mouth: 'flat', brow: null }); const k = easeOutBack(seg(t, 10.6, 10.9)); bulb.position.set(-9.5, 2.55 + 0.04 * Math.sin(t * 6), 7.9); bulb.scale.setScalar(Math.max(0.001, k * (1 - seg(t, 11.4, 11.6)))); }
    if (t > 23 && t < 26.6) { const g = Math.sin(t * 7); e3.group.position.set(47.6, floorY(47.6, LZ, t) + 0.1, LZ + 0.2); e3.group.rotation.set(0, -0.9, 0); e3.pose({ armR: [2.6, -0.5 - 0.2 * g, 0], elbowR: 0.2, armL: [1.2, 0.4 + 0.15 * g, 0], elbowL: 0.4, head: [0.05, 0, 0] }); e3.setFace({ eyes: 'happy', mouth: 'grin', brow: null }); }
    if (B) { const gx = 76.95, thumb = smooth(seg(t, 44.1, 44.3)), jaw = smooth(seg(t, 43.0, 43.2)), fall = easeIn(seg(t, 44.45, 45.0)); const wk = smooth(seg(t, 42.0, 42.7)); const R = Math.PI / 2;
      e1.group.position.set(gx, 0.1, LZ + 0.72); e1.group.rotation.set(0, R + 0.35, 0); e1.pose(mixPose(mixPose({ armR: [0.3, 0.15, 0], elbowR: 0.6, armL: [0.2, 0.1, 0], elbowL: 0.3, head: [0, 0.3, 0] }, { armL: [0.85, 0.22, 0], elbowL: 0.75, armR: [0.15, 0.2, 0], elbowR: 0.5, head: [0, 0.35, 0.08] }, wk), { armL: [0.85, 0.22, 0], elbowL: 0.75, armR: [1.0, -0.12, 0], elbowR: 1.75, head: [-0.05, 0.05, -0.08] }, thumb)); e1.setFace({ eyes: t > 44.1 ? 'happy' : 'open', mouth: t > 44.1 ? 'grin' : 'smile', brow: null });
      const dq = jaw * (1 - fall) * Math.sin(t * 9) * 0.035; drv2.group.position.set(gx - 0.1 - 0.1 * fall, 0.1 - 0.74 * fall + 0.1 * Math.abs(wobble(t, 45.0, 2.5, 5)), LZ - 0.72); drv2.group.rotation.set(0, R - 0.3, 0);  drv2.pose(mixPose(mixPose({ armR: [0.1, 0.25, 0], armL: [0.1, 0.25, 0], elbowR: 0.4, elbowL: 0.4, spine: [0.1 + Math.sin(t * 6) * 0.03, 0, 0], head: [0.05, -0.35, 0] }, { armR: [2.45, -0.1, 0.2], armL: [2.45, -0.1, -0.2], elbowR: 1.75, elbowL: 1.75, head: [0.08, -0.4, dq], spine: [0, 0, dq] }, jaw), { armR: [-0.3, 0.45, 0], armL: [-0.3, 0.45, 0], elbowR: 0.1, elbowL: 0.1, legR: [1.5, 0.22], legL: [1.5, 0.22], kneeR: 0.12, kneeL: 0.12, spine: [-0.12, 0, 0.08 * Math.sin(t * 5)], head: [0.05 + 0.08 * Math.sin(t * 5), -0.1, 0.16 * Math.cos(t * 5)] }, fall)); drv2.setFace(fall > 0.2 ? { eyes: 'dizzy', mouth: 'wavy', brow: null } : jaw > 0.3 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'happy', mouth: 'smile', brow: null });
      e1.group.updateMatrixWorld(true); const h = e1.hands[1].localToWorld(V3(0, -0.05, 0)); bill.position.set(h.x + 0.1, h.y + 0.2, h.z - 0.02); bill.rotation.set(0, R + 0.1, 0.04 * Math.sin(t * 5)); bill.scale.setScalar(0.95 * smooth(seg(t, 42.3, 42.6))); }
  }

  function propsUpdate(t) {
    const cut = cutMode(t), act1 = t < 8.9 || POSTER; station.position.x = act1 ? STA : 190; if (POSTER) { station.position.set(act1X(t) - 78, 0, -66); station.scale.setScalar(2.75); station.rotation.y = Math.PI; } // the cover: the station behind the truck sign1.position.set(act1 ? (t < 4 ? act1X(3.3) + 10 : -14) : 150, 0, 5.6);
    // the station gate in the imagined crash
    { const u = t - 4.98, hit = t > 4.5 && t < 5.76 && u > 0; station.userData.bar.position.set(hit ? u * 14 : 0, hit ? u * 7 - 9 * u * u : 0, 0); station.userData.bar.rotation.set(hit ? u * 5 : 0, hit ? u * 3 : 0, 0); }
    // act 1: road barrier + dodging car
    barr.position.set(act1X(T_HIT) + 3, 0, 0); barr.visible = t < 1.2 && !POSTER; barr.userData.P.forEach((b, i) => { const u = Math.max(0, t - T_HIT), h = (k) => hash(i * 7.3 + k); const p0 = b.userData.p0; b.position.set(p0.x + u * (31 + h(1) * 13), Math.max(0.1, p0.y + u * (1.5 + h(2) * 6) - 8 * u * u), p0.z + u * (h(3) - 0.5 + Math.sign(p0.z || 0.5) * 0.45) * 9); b.rotation.set(u * (h(4) - 0.5) * 16, u * (h(5) - 0.5) * 14, u * (h(6) - 0.5) * 16); });
    car.visible = t > 1.9 && t < 3.56; { const u = t - 2.0; car.position.set(act1X(2.45) + 8 - 6 * u + 14 * u, 0.03, 1.1 + 5.6 * smooth(seg(u, 0.15, 0.6))); car.rotation.set(0, -0.75 * win(t, 2.1, 2.7, 0.25) + 1.2 * smooth(seg(t, 2.6, 3.2)), 0.12 * win(t, 2.2, 2.7)); }
    // building
    const built = t >= 13.94, r = t < 13.4 ? (act1 || t < 13 ? 0 : 0) : smooth(seg(t, 13.95, 15.5)); ramp.forEach((m) => { m.visible = built; m.geometry.setDrawRange(0, Math.floor(m.userData.N / 6 * seg(lerp(-6, P0, r), m.userData.x0, P0)) * 6); }); chev.visible = t > 15.6; stakes.visible = t > 15.4 && t < 19.3; stakes.children.forEach((o, i) => { const x = P0 + Math.floor(i / 4) * 5.8; o.scale.y = o.scale.x = Math.max(0.001, easeOutBack(seg(t, 15.55 + (x - P0) * 0.01, 15.8 + (x - P0) * 0.01))); });
    roller.visible = t > 13.35 && t < 17.3; { const x = lerp(-6, P0, r); roller.position.set(x + 0.6, 0.05, zP(x + 0.6)); roller.rotation.y = -Math.atan((zP(x + 1) - zP(x - 1)) / 2); roller.userData.drum.rotation.z = -x / 0.72; roller.userData.wheels.forEach((w) => (w.rotation.z = -x / 0.62)); }
    clearPlane.constant = -clearX(t); patch.visible = t < 21.12; const dx = dozX(t); dozer.visible = t > 18.949 && t < 21.12; dozer.position.set(dx, 0, LZ); dozer.rotation.set(0, 0, 0);
    junk.forEach((j, i) => { const bx = dx + 2.75; const pushed = t > 18.8 && bx > j.x; j.o.visible = t < 21.12; j.o.position.set(pushed ? bx + 0.1 + j.r * 0.9 : j.x, pushed ? 0.2 + 0.3 * j.r + 0.15 * Math.abs(Math.sin(t * 9 + i)) : 0.2, pushed ? lerp(j.z, LZ + (j.r - 0.5) * 2.4, 0.6) : j.z); if (pushed) j.o.rotation.set(t * 6 + i, i, t * 5); });
    exc.visible = t > 21.12 && t < 23.6; { const fx = digFront(t); exc.position.set(fx + 6.0, 0, LZ - 0.4); exc.rotation.y = -Math.PI / 2; const c = ((t - 21.12) * 0.95 + 0.1) % 1, dig = c < 0.5 ? smooth(c / 0.5) : 1 - smooth((c - 0.5) / 0.5); exc.userData.setPose(c > 0.5 ? 1.1 * Math.sin((c - 0.5) * 2 * Math.PI) * 1 : 0, lerp(4.6, 3.3, dig), lerp(-2.7, -0.4, dig), lerp(-0.2, 0.9, dig)); exc.userData.dirtIn.visible = c > 0.3 && c < 0.8; }
    pipes.forEach((g) => { const u = g.userData, y = -D + 0.3, k = t - u.t0; g.visible = (k > 0 && t < 29.6 && (cut || t < 29.6)) || (t >= 38.8 && t < 42); const drop = Math.max(0, 1 - k / 0.32); g.position.set(u.x, y + 6 * drop * drop + Math.abs(wobble(t, u.t0 + 0.32, 3, 8)) * 0.15, ZC - 0.32); g.rotation.x = drop * 1.5; });
    tips.forEach((g, i) => { g.visible = t > 26.1 && t < 29.6; g.scale.setScalar(Math.max(0.001, smooth(seg(t, 26.1 + i * 0.06, 26.5 + i * 0.06)))); const k = smooth(seg(t, 26.5 + i * 0.1, 27.0 + i * 0.1)); g.position.z = LZ - 6.35 - 3 * (1 - smooth(seg(t, 26.2, 26.5))) + 0.0; g.userData.bed.rotation.z = k * 0.92; const e = 1 - smooth(seg(t, 27.0, 29.2)); g.userData.load.scale.set(2.3 * lerp(0.6, 1, e), 0.95 * e + 0.01, 1.35); g.userData.load.position.set(lerp(1.4, 2.05, e), 0.12, 0); });
    // berms
    const bk = t < 32.22 ? 'n' : t > 34.45 ? 'f' : 't' + t; if (bk !== bermKey) { bermKey = bk; berms.forEach((b) => { b.visible = t >= 32.22; b.userData.upd(t); }); } berms[1].visible = t >= 32.22 && !cut; const bx = lerp(26, 100, seg(t, 32.35, 34.25)); [dozer, dozer2].forEach((d, i) => { if (t > 32.22 && t < 34.62) { d.visible = true; d.position.set(bx + 1.0, 0, LZ + (i ? 4.7 : -4.7)); d.rotation.set(0, Math.PI, 0); } else if (i) d.visible = false; });
    rampSign.visible = t > 32.2 || (t > 16 && t < 18.9); near.visible = !cut;
    // pedal insert
    { const two = t > 30, a = two ? 35.76 : 1.16; const hits = [a, a + 0.24, a + 0.46]; let k = 0; for (const h of hits) k = Math.max(k, t < h ? 0 : t < h + 0.11 ? smooth(seg(t, h, h + 0.11)) : 1 - smooth(seg(t, h + 0.11, h + 0.23))); const u = Math.max(0, t - a - 0.56); if (u > 0) k = 1 - 0.9 * smooth(seg(u, 0.12, 0.3)); const B = ped.userData, off = u > 0; B.brake.rotation.z = off ? 0.42 + u * 5.5 * (u < 0.3 ? 1 : 0.3 / Math.max(u, 0.3)) : k * 0.42; B.brake.position.set(0.72 - Math.min(u, 0.3) * 1.0, off ? Math.max(0.42, 0.95 - 0.2 * u - 9 * u * u) : 0.95, Math.min(u, 0.4) * 1.9); B.boot.position.set(-0.1 + k * 0.49, 0.43 - k * 0.3, 0); B.boot.rotation.z = 0.86 + k * 0.2; }
    if (table.visible) { const T = table.userData, u = smooth(seg(t, 11.7, 12.95)); const P = [[0.08, 0.292], [0.3, 0.33], [0.42, 0.62], [0.6, 0.711], [0.8, 0.711]]; const crv = new THREE.CatmullRomCurve3(P.map(([a, b]) => { const [x, z] = T.at(a, b); return V3(x, 0, z); })); const p = crv.getPointAt(u * 0.98), q = crv.getTangentAt(Math.max(0.01, u * 0.98)); T.toy.position.set(p.x, 0.978 - 0.012 * smooth(seg(u, 0.6, 0.9)), p.z); T.toy.rotation.y = -Math.atan2(q.z, q.x); }
  }

  // ---------- traffic: oncoming cars swerve away from the runaway truck; calm two-way traffic otherwise ----------
  function trafficUpdate(t) {
    traffic.begin(); const V = 14, meet = (k, m, dir) => { const xm = truckAt(m).x, d = t - m, b = Math.exp(-((d / 0.8) ** 2)), db = -2 * d / 0.64 * b; traffic.put(k, xm + dir * V * d, dir * lerp(2.1, 3.05, b), dir, -dir * 0.95 * db / V * dir, 0.05 * dir * db); };
    const mod = (a, L) => ((a % L) + L) % L, lane = (list, dir, z, gap) => list.forEach((k, i) => { const L = gap * list.length; traffic.put(k, 25 - L / 2 + mod(i * gap + 9 * hash(i * 3.3 + dir) + dir * 13 * t, L), z, dir); });
    if (t < 4.5) [[5, -0.75], [2, -0.3], [1, 0.62], [3, 2.35], [0, 3.35], [7, 3.75], [4, 4.6]].forEach(([k, m]) => meet(k, m, -1)); else if (t < 5.76) { traffic.put(1, STA - 9, -2.4, -1, 0.1); }
    else if (t < 8.9) { [[2, 6.15], [6, 6.75], [5, 7.45], [3, 8.2], [0, 8.75]].forEach(([k, m]) => meet(k, m, -1)); [[8, 6.45], [10, 7.75]].forEach(([k, m]) => meet(k, m, 1)); }
    else if (t < 34.62 || t > 38.799) { lane([0, 3, 2, 6, 7, 5, 1, 4, 8, 11], -1, t > 13.4 && t < 18 ? -2.75 : -2.3, 34); if (t < 13.4 || t > 32.2) lane([9, 10, 12, 13], 1, 2.2, 80); }
    else { [[5, 35.05], [1, 35.5], [2, 37.75], [11, 38.25], [7, 38.6], [0, 39.3]].forEach(([k, m]) => { const xm = -82 + 27 * (m - 34.6); traffic.put(k, xm - V * (t - m), -lerp(2.1, 3.0, Math.exp(-(((t - m) / 0.8) ** 2))), -1); }); traffic.put(9, 62 + V * (t - 37.5), 2.2, 1); traffic.put(10, 100 + V * (t - 37.5), 2.2, 1); }
    traffic.end(); world.update(t);
  }

  function fx(t) {
    nb = 0; const h = (i, k) => hash(i * 7.13 + k * 3.7), S = TS, vis = truck.visible; const towers = station.userData.towers;
    // steam over the cooling towers
    const SK = POSTER ? 2.75 : 1, SD = POSTER ? -1 : 1;
    towers.forEach((p, k) => { for (let i = 0; i < 22; i++) { const u = (t * 0.1 + i / 22 + k * 0.3) % 1; ball(station.position.x + SK * (SD * p.x + u * 14 + (h(i, k) - 0.5) * 7), SK * (p.y - 1 + u * (POSTER ? 13 : 26)), station.position.z + SK * (SD * p.z + (h(i, k + 5) - 0.5) * 7), SK * (2.4 + 4.4 * u) * Math.min(1, u * 8) * (1 - u ** 3), WH[i % 3]); } });
    // running truck: brake smoke from the wheels, exhaust
    const hot = vis && (t < 4.5 || (t > 5.76 && t < 8.9) || (t > 34.6 && t < 38.9)) ; if (hot && !POSTER) stream(t, t < 4.5 ? -1 : t < 9 ? 4.8 : 33.8, 99, 34, 0.75, (u, i, tb) => { const q = truckAt(tb); if (q.x < -400) return; const s = i % 2 ? 1 : -1, ax = [TR.axR, TR.trAx[0], TR.trAx[2]][i % 3]; const x = q.x + ax + 14 * u * (1 - u * 0.5); const zz = q.path ? zP(q.x + ax) : q.z; ball(x, 0.35 + u * 1.8 + h(i, 1) * 0.3, zz + s * (1.3 + u * 1.1 + h(i, 2) * 0.3), 0.14 + 0.42 * Math.sin(Math.PI * Math.pow(u, 0.6)), WH[i % 3]); });
    if (POSTER) for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, u = h(i, 1); ball(S.x + 1.2 - u * 9, 0.3 + h(i, 2) * (0.6 + u * 2.2), S.z + s * (1.45 + h(i, 3) * 1.6), 0.2 + 0.45 * h(i, 4), WH[i % 3]); }
    if (hot) stream(t, t < 4.5 ? -1 : t < 9 ? 4.8 : 33.8, 99, 60, 0.28, (u, i, tb, d) => { const s = i % 2 ? 1 : -1; ball(S.x + TR.axF - 0.6 - d * 16, 0.12 + h(i, 1) * 0.3 + d * 4 * h(i, 2) - 10 * d * d, S.z + s * (1.2 + d * 3 * h(i, 3)), 0.05 * (1 - u), FI[i % 3]); });
    // barrier dust
    burst(t, T_HIT, 40, 0.7, (u, i, d) => ball(act1X(T_HIT) + 3 + d * (12 + 22 * h(i, 1)), 0.5 + h(i, 2) * 1.4 + d * 1.5, (h(i, 3) - 0.5) * 5 * (1 + 3 * d), (0.1 + 0.25 * h(i, 4)) * (1 - u), DU[i % 3]));
    // imagined explosion
    if (t > 5.1 && t < 5.76) { const d = t - 5.1, cx = station.position.x + 17, k = easeOut(seg(d, 0, 0.6)); for (let i = 0; i < 170; i++) { const a = h(i, 1) * 6.283, e = h(i, 2) * 1.5, r = k * (3 + 9.5 * h(i, 3)); ball(cx + Math.cos(a) * Math.cos(e) * r, 2.5 + Math.sin(e) * r * 1.35, Math.sin(a) * Math.cos(e) * r, (0.9 + 1.7 * h(i, 4)) * Math.min(1, d * 7), FI[h(i, 3) > 0.72 ? 3 : i % 3]); } }
    // roller / dozer / digging dust
    if (t > 13.9 && t < 15.6) stream(t, 13.9, 15.5, 18, 0.7, (u, i, tb) => { const x = lerp(-6, P0, smooth(seg(tb, 13.95, 15.5))); ball(x + (h(i, 1) - 0.5) * 1.5, 0.3 + u * 1.5, zP(x) + (h(i, 2) - 0.5) * 4, 0.35 * Math.sin(Math.PI * u), WH[i % 3]); });
    if (t > 18.94 && t < 21.12) stream(t, 18.6, 21.12, 42, 0.8, (u, i, tb) => { const x = dozX(tb) + 2.6; ball(x + (h(i, 1) - 0.2) * 1.6, 0.2 + u * 1.4 * h(i, 3), LZ + (h(i, 2) - 0.5) * 5.5, (0.1 + 0.2 * h(i, 4)) * Math.sin(Math.PI * Math.min(1, u + 0.2)), DU[i % 3]); }); if (t > 18.94 && t < 21.12) { for (let i = 0; i < 46; i++) ball(dozer.position.x + 2.75 + h(i, 1) * 1.2, 0.15 + h(i, 2) * 0.65 * (1.2 - h(i, 1)), LZ + (h(i, 3) - 0.5) * 3, 0.16 + 0.18 * h(i, 4), DU[i % 3]); }
    if (t > 21.15 && t < 23.1) stream(t, 21.15, 22.9, 60, 0.55, (u, i, tb, d) => { const x = digFront(tb) - 0.5; ball(x + (h(i, 1) - 0.3) * 1.6 + d * 2 * (h(i, 5) - 0.2), -1.0 + d * (2.5 + 4 * h(i, 2)) - 9 * d * d, LZ + (h(i, 3) - 0.3) * 2.6, 0.05 + 0.13 * h(i, 4), DU[i % 3]); });
    // water: rain drops into the pipe, flow inside
    if (t > 24.85 && t < 26.7) { stream(t, 24.85, 26.4, 150, 0.7, (u, i, tb, d) => { const x = 39 + h(i, 1) * 13; ball(x, 6 - d * 11.2 < -D + 0.5 ? -D + 0.5 : 6 - d * 11.2, ZC - 0.1 - h(i, 2) * 2.5, 0.085, WA[i % 2]); }); for (let i = 0; i < 90; i++) { const x = 36 + ((h(i, 1) * 20 + t * 4.2) % 20); ball(x, -D + 0.24 + 0.05 * Math.sin(x * 3 + t * 8), ZC + 0.02 + 0.05 * h(i, 3), (0.05 + 0.06 * h(i, 2)) * smooth(seg(t, 24.95, 25.3)) * (1 - seg(t, 26.4, 26.7)), WA[i % 2]); } }
    // gravel from the tippers
    if (t > 26.7 && t < 29.4) [41.2, 46.4, 51.6].forEach((x0, j) => stream(t, 26.8 + j * 0.1, 29.0, 95, 0.55, (u, i, tb, d) => { const y = 1.15 - d * 1.5 - 7 * d * d, x = x0 + (h(i, 1) - 0.5) * 2.1, fl = laneY(x, LZ, t); if (y < fl) return; ball(x, y, LZ - 3.5 + d * 6.5 * (0.6 + 0.8 * h(i, 2)), 0.06 + 0.11 * h(i, 3), GRV[tb > 28.1 ? 2 + (i % 2) : i % 4]); }));
    // what-if: dust of the fall
    if (t > 30 && t < 32.22) { stream(t, 30, 31.3, 40, 0.8, (u, i, tb) => { const q = truckAt(tb); ball(q.x - 2 - h(i, 1) * 5, 0.2 + u * 1.6 * h(i, 3), q.z + (h(i, 2) - 0.5) * 3.4, 0.45 * Math.sin(Math.PI * u), DU[i % 3]); }); burst(t, 31.45, 70, 1.0, (u, i, d) => ball(S.x - 9 + h(i, 1) * 12, 0.2 + d * 2.4 * h(i, 3), S.z + 2.2 + (h(i, 2) - 0.2) * (2 + 5 * d), (0.3 + 0.5 * h(i, 4)) * (1 - u), DU[i % 3])); }
    // berm soil
    if (t > 32.3 && t < 34.4) stream(t, 32.35, 34.25, 90, 0.5, (u, i, tb, d) => { const x = lerp(26, 100, seg(tb, 32.35, 34.25)) - 1.2, s = i % 2 ? 1 : -1; if (x > 94) return; ball(x - h(i, 1) * 3, 0.5 + d * 4.5 * h(i, 2) - 8 * d * d, LZ + s * 4.7 + (h(i, 3) - 0.5) * 3, 0.1 + 0.2 * h(i, 4), DU[i % 3]); });
    // gravel spray from the wheels in the bed
    if (t > T_PIT - 0.05 && t < 42.4) { stream(t, T_PIT, 41.55, 460, 0.7, (u, i, tb, d) => { const q = truckAt(tb), v = clamp((runX(tb + 0.01) - runX(tb - 0.01)) / 0.02 / 27); const ax = [TR.axF + 0.7, TR.axF + 0.7, TR.axR, TR.trAx[1]][i % 4], s = i % 2 ? 1 : -1; const y = 0.1 + d * (2.5 + 6.5 * h(i, 2)) * (0.35 + v) - 8 * d * d; if (y < -0.05) return; ball(q.x + ax + d * (h(i, 1) * 9 + 14) * v * 0.7, y, LZ + s * (0.8 + d * 3.4 * h(i, 3) * v + 0.4 * h(i, 5)), (0.05 + 0.13 * h(i, 4)) * (0.55 + 0.45 * v), GRV[i % 4]); }); stream(t, T_PIT, 41.4, 30, 0.9, (u, i, tb) => { const q = truckAt(tb), v = 1 - seg(tb, T_PIT, 41.6); ball(q.x - 2 - h(i, 1) * 7, 0.2 + u * 2.0 * h(i, 3), LZ + (i % 3 ? -1.5 - u * 1.5 : 1.6 + u), (i % 3 ? 0.6 : 0.4) * v * Math.sin(Math.PI * u), DU[i % 3]); }); }
    // sweat drops of the horrified driver
    balls.count = nb; balls.instanceMatrix.needsUpdate = true; if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
  }

  // ---------- camera ----------
  const off = (v, fr, t) => { if (!fr) return v; if (fr === 'S') return [v[0] + STA, v[1], v[2]]; const q = truckAt(t); return [v[0] + q.x, v[1] - (q.path ? 0.4 * sinkAt(q.x) : 0), v[2] + q.z]; };
  // monotone cubic (PCHIP): the speed never jumps at a key and never overshoots; every shot (between two 'cut' keys) is one flight
  const FL = CK.map((k) => [...k[1], ...k[2], k[3]]), S0 = []; CK.forEach((k, i) => (S0[i] = i === 0 || k[4] === 'cut' ? i : S0[i - 1])); const slope = (i, n) => (FL[i + 1][n] - FL[i][n]) / (CK[i + 1][0] - CK[i][0]);
  const TAN = CK.map((k, i) => FL[i].map((_, n) => { const a = i > S0[i], b = i < CK.length - 1 && S0[i + 1] === S0[i]; if (!a && !b) return 0; if (!a) return slope(i, n); if (!b) return slope(i - 1, n) * 0.6; const p = slope(i - 1, n), q = slope(i, n); return p * q <= 0 ? 0 : (2 * p * q) / (p + q); }));
  function camAt(t) { let i = 0; while (i < CK.length - 1 && t >= CK[i + 1][0] - 1e-4) i++; const a = CK[i], b = CK[i + 1]; let v = FL[i]; if (b && S0[i + 1] === S0[i] && t > a[0]) { const h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u; v = v.map((x, n) => (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * TAN[i][n] + (3 * u2 - 2 * u3) * FL[i + 1][n] + (u3 - u2) * h * TAN[i + 1][n]); } return [off(v.slice(0, 3), a[5], t), off(v.slice(3, 6), a[5], t), v[6]]; }
  const shake = (t) => (t < 1.12 ? 0.05 : t < 2 ? 0 : t < 4.5 ? 0.035 : t < 5.76 ? 0.02 + 0.12 * smooth(seg(t, 5.05, 5.15)) * Math.exp(-Math.max(0, t - 5.1) * 3) : t < 8.9 ? 0.035 : t > 34.6 && t < 38.8 ? 0.035 : 0);
  const setCam = (c, t) => { const [p, q, f] = DBG ? [DBG.slice(0, 3), DBG.slice(3, 6), DBG[6] || 45] : camAt(t); const k = DBG || POSTER ? 0 : shake(t); c.position.set(p[0], p[1] + k * Math.sin(t * 7.3), p[2] + k * 0.7 * Math.sin(t * 5.1 + 1)); c.fov = f; c.lookAt(q[0], q[1] + k * 0.5 * Math.sin(t * 6.1 + 2), q[2]); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return q; };

  const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]), DISS = 0.2, dissolve = makeDissolve(renderer, composer, W, Hh);
  function world3(t) {
      const cut = cutMode(t); cutPlane.constant = cut ? ZC : 1e4; SEC.visible = cut; back.visible = t > 38; truckPose(t); peopleUpdate(t); propsUpdate(t); trafficUpdate(t); fx(t); updLane(t); if (cut) updSec(t); lane.visible = t > 18.6;
      const q = setCam(cam, t); sun.target.position.set(q[0], 0, q[2]); const wide = t > 13.4 && t < 18.9 ? 1.7 : (t > 2.6 && t < 3.54) || (t > 7.2 && t < 8.9) || (t > 32.2 && t < 34.6) || (t > 37.4 && t < 38.8) ? 1.6 : 1; const sc = sun.shadow.camera; if (sc.right !== 26 * wide) { sc.left = -26 * wide; sc.right = 26 * wide; sc.top = 26 * wide; sc.bottom = -26 * wide; sc.updateProjectionMatrix(); } sun.position.set(q[0] + 13, 34, q[2] + 20); sun.target.updateMatrixWorld();
      const bad = t >= 4.5 && t < 5.76 ? 1 : 0, wi = t >= 29.6 && t < 32.22 ? 1 : 0; grade.uniforms.sat.value = 1.1 - bad * 0.35 - wi * 0.5; grade.uniforms.tint.value.set(1 + bad * 0.12, 1 - bad * 0.12, 1 - bad * 0.2 + wi * 0.03);
      return q;
    }

  return {
    render(tv) {
      const T = DBT || tv, c = POSTER || DBG ? null : CUTS.find((q) => T >= q - 1e-4 && T < q + DISS); let q; if (c != null) dissolve(smooth((T - c + 1 / 60) / DISS), () => world3(c - 0.002), () => (q = world3(T))); else { q = world3(T); composer.render(); }
      hud[POSTER ? 'poster' : 'draw'](T, cam, { x: TS.x, v: TS.v, stX: station.position.x, zP, ZC, D, camX: q[0] });
    },
  };
}
