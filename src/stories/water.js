// «Гайд на воду» — solar still on a desert island: pit in a sand cutaway, leaves, sea water, cup, plastic film, pebble. Style 1 (plasticine), 9:16, 30 fps.
// Times = voice-over times (audio/water_voice.mp3). Debug: --extra "cam=x,y,z,tx,ty,tz,fov", "st=<story time>", "full=1" / "full=0"; collision check: window.CHECK(t).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import { makeSoftHighlights } from '../style1.js';
import * as TX from '../tex.js';
import { WaterHUD } from './water_hud.js';
import { V3, sm, cyl, CLIP, CUP, cupR, BUCKET, makeCup, makeBucket, makeBag, makeShovel, makeCrate2, makeBoat, makeRock, makeSun, makePitFrond, makeUnderlay, makeFilm, makeRibbon,
  makePalm, makeStarfish, makeShell, makeCrab, makeFlatFrond, makeStone, makeBottle, makeFin } from './water_models.js';

export const DURATION = 48.7;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;
const stateT = (t) => (DBT ? DBT : t);

// ---------- island: ellipse centre (0, CZ0), radii RX/RZ; s = metres inland from the shore (s < 0 = sea) ----------
const RX = 26, RZ = 10, CZ0 = 4, ZC = 1.6; // ZC: cutaway plane = plane through the pit centre
const sOf = (x, z) => (1 - Math.hypot(x / RX, (z - CZ0) / RZ)) * RZ;
function raw0(x, z) {
  const s = sOf(x, z);
  if (s < 0) return Math.max(-4.2, s * 0.26) + 0.04 * Math.sin(x * 0.7 + z * 0.4);
  let y = s < 4 ? s * 0.05 : 0.2 + (s - 4) * 0.065; if (s > 8) y += (s - 8) * 0.06;
  return y + (0.018 * Math.sin(x * 1.9 + z * 0.7) + 0.012 * Math.sin(x * 0.6 - z * 2.3)) * clamp(s / 2);
}
const PZ = ZC, GY = raw0(0, PZ); // pit centre (0, PZ), rim height
const terrain = (x, z) => lerp(GY, raw0(x, z), smooth(seg(Math.hypot(x, z - PZ), 1.5, 2.8))); // flat platform around the pit
const zAtS = (x, s) => CZ0 - RZ * Math.sqrt(Math.max(0, (1 - s / RZ) ** 2 - (x / RX) ** 2));

// ---------- the pit ----------
const PIT = { D: 0.8, Rt: 0.8, Rb: 0.54 }, HEAP = [1.32, 0.95, 0.42];
const FILM_R = 1.04, LEAF = 0.035, FLOOR = GY - PIT.D;
const pitDepth = (r, k) => { if (k <= 0) return 0; const q = 0.4 + 0.6 * k; return PIT.D * k * (1 - smooth((r - PIT.Rb * q) / ((PIT.Rt - PIT.Rb) * q))); };
const pitSurf = (x, z) => GY - pitDepth(Math.hypot(x, z - PZ), 1); // finished pit
function pitR(y) { let a = 0, b = PIT.Rt + 0.02; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (GY - pitDepth(m, 1) + LEAF < y) a = m; else b = m; } return a; } // free radius at height y (over the leaves)
const S = { dig: 0, mound: 0, heap: 0 };
function ground(x, z) { // terrain + pit + sand mound on the film edge + heap of dug sand
  const dx = x, dz = z - PZ, r = Math.hypot(dx, dz); let y = terrain(x, z);
  if (r < 1.3) { y -= pitDepth(r, S.dig); if (S.mound > 0) { const u = (r - 1.02) / 0.2; if (u > -1 && u < 1) y += S.mound * (0.10 + 0.018 * Math.sin(Math.atan2(dz, dx) * 11)) * (1 - u * u) ** 1.5; } }
  if (S.heap > 0) { const q = Math.hypot(x - HEAP[0], z - HEAP[1]) / HEAP[2]; if (q < 1) y += S.heap * 0.34 * smooth(1 - q); }
  return y;
}

// ---------- layout ----------
const HK = [3.5, -2.2], HG = terrain(HK[0], HK[1]);       // hook spot
const SHX = -2.0, SHZ = zAtS(SHX, -0.85);                  // in shallow water
const LAND = [0.4, -3.4], LG = terrain(LAND[0], LAND[1]);  // crash landing
const H1 = PZ - 1.14, H2 = PZ - 1.52, H3 = PZ - 2.12;      // hero z behind the pit: digging / covering / sitting
const ROCK = [-0.6, -11.2], BHIT = -4.35, BZ = -11.0;

// ---------- key times ----------
const T = { DROP: 0.24, HIT: 0.95, EMPTY: 3.1, PANIC: 4.5, CALM: 5.36, CRASH: 6.36, BOOM: 7.42, LAND: 8.3, SEA: 10.54, SCOOP: 11.28, NO: 11.92, SALT: 12.45, KIT: 13.85,
  S1: 15.2, DIG: 15.8, LEAF: 17.14, S2: 19.04, POUR: 21.25, WHY: 22.84, S3: 25.12, PLACE: 25.96, DROPCUP: 26.9, FILM: 28.08, SPREAD: 28.7, EDGE: 30.9, STONE: 32.3, WAIT: 34.14, SUN: 36.02, VAPOR: 37.5, COND: 38.7, RUN: 41.1, WIN: 44.08, SIP: 46.6 };
const isFull = (t) => t < 13.9 || (t >= 19.2 && t < 21.02);

// ---------- state curves ----------
const digK = (ts) => smooth(seg(ts, T.DIG + 0.05, 17.15)) * 0.9 + seg(ts, T.DIG, 17.15) * 0.1;
const LVB = FLOOR + LEAF * 0.55, LV0 = FLOOR + LEAF + 0.004, LV1 = GY - 0.43; // water level: empty / half full
const levelY = (ts) => (ts < T.POUR + 0.2 ? LV0 : lerp(LV0, LV1, Math.pow(smooth(seg(ts, T.POUR + 0.22, 22.62)), 0.8)) - 0.05 * seg(ts, 37, 44));
const CUPY = FLOOR + LEAF + 0.004;
const cupFill = (ts) => 0.68 * seg(ts, T.RUN + 0.45, 44.4);
// film height above GY as a function of radius (dip = cone made by the pebble)
const DIP = 0.2;
const filmDip = (ts) => 0.03 + (ts < 33.42 ? 0 : (DIP - 0.03) * (easeOut(seg(ts, 33.42, 33.62)) + wobble(ts, 33.6, 3.2, 5) * 0.22));
const filmY = (r, dip) => (r >= PIT.Rt ? 0.014 : 0.014 - dip * (dip > 0.05 ? lerp(1 - (r / PIT.Rt) ** 2, Math.sqrt((1 - r / PIT.Rt) ** 2 + 0.002) , 0.8) : 1 - (r / PIT.Rt) ** 2) * smooth(seg(PIT.Rt - r, 0, 0.12)));

// boat: arrives, hits the rock, stays as a wreck
function boatAt(ts) {
  const b = (x) => 0.1 * Math.sin(ts * 3.1 + x) ;
  if (ts >= T.CRASH && ts < T.BOOM) { const u = seg(ts, 6.2, T.BOOM); return { broken: false, x: lerp(-12.2, BHIT, u * 0.75 + u * u * 0.25), y: b(0) + 0.05, z: BZ, rz: 0.13 * Math.sin(ts * 7), rx: 0.08 * Math.sin(ts * 5), k: 1 }; }
  const k = ts >= T.BOOM && ts < 9 ? seg(ts, T.BOOM, T.BOOM + 0.35) : 1;
  return { broken: true, x: BHIT - 0.25 * k + (k < 1 ? wobble(ts, T.BOOM, 5, 7) * 0.2 : 0), y: -0.1 * k + 0.03 * Math.sin(ts * 1.3), z: BZ, rz: 0.32 * k + 0.02 * Math.sin(ts * 1.1), rx: 0.28 * k, k };
}
// water drop of the hook
const DZ = HK[1] + 0.45, DX = HK[0] - 0.02;
const NECK = HG + 1.56;
const dropAt = (ts) => { const u = ts - T.DROP, y0 = NECK - 0.05; const a = 2 * (y0 - HG) / (T.HIT - T.DROP) ** 2; return u < 0 ? y0 - 0.02 * smooth(seg(ts, 0, T.DROP)) : y0 - 0.02 - 0.5 * a * u * u; };

// ---------- held props: pure functions of time (hands follow them with IK) ----------
function bottleAt(ts) { // [x, y, z, rotX (neck direction)], centre of the bottle; neck = +z of the model
  if (ts < 1.4) { const w = Math.sin(ts * 34) * 0.012 * (1 - seg(ts, 0.0, 0.3)); return { p: V3(DX + w, NECK + 0.2, DZ), rx: Math.PI / 2, rz: 0 }; }
  if (ts < T.PANIC) { const sh = Math.sin(ts * 26) * seg(ts, 3.0, 3.2); return { p: V3(HK[0] - 0.1, HG + 1.26 + sh * 0.07, HK[1] + 0.5), rx: Math.PI / 2, rz: 0.1 * sh }; }
  const u = ts - T.PANIC; return { p: V3(HK[0] - 0.1 - u * 3.2, HG + 1.26 + 3.0 * u - 5.5 * u * u, HK[1] + 0.5 - u), rx: Math.PI / 2 + u * 9, rz: u * 4, gone: u > 0.85 };
}
function bucketAt(ts) {
  if (ts > 19.2 && ts < 21.02) { // scoop at the shore
    const d = smooth(seg(ts, 19.6, 20.0)), up = smooth(seg(ts, 20.2, 20.6)); const y = lerp(lerp(0.5, -0.1, d), 0.55, up); const tl = 0.75 * d * (1 - up) * (1 - smooth(seg(ts, 20.0, 20.2)) * 0.6);
    return { p: V3(SHX, y, SHZ + lerp(lerp(0.45, 0.48, d), 0.45, up)), rx: tl, full: ts > 20.05, vis: true };
  }
  if (ts >= 21.02 && ts < 23.1) { const k = smooth(seg(ts, T.POUR, 21.75)), b = smooth(seg(ts, 22.5, 22.8)); const rx = 1.95 * k * (1 - b); const hc = V3(0, GY + 0.86, H1 + 0.5); return { p: hc.sub(V3(0, BUCKET.h * 0.8 * Math.cos(rx), BUCKET.h * 0.8 * Math.sin(rx))), rx, full: ts < 22.55, vis: true, pour: ts > 21.42 && ts < 22.6 }; }
  return null;
}
function cupAt(ts) {
  if (ts >= T.S3 + 0.1 && ts < T.PLACE) return V3(0, GY + 0.72 + 0.03 * Math.sin(ts * 6), H1 + 0.5);
  if (ts >= T.PLACE && ts < 27.12) { const u = smooth(seg(ts, T.PLACE, T.DROPCUP)); const a = V3(0, GY + 0.72, H1 + 0.5), b = V3(0, GY + 0.1, PZ - 0.42); if (ts < T.DROPCUP) return a.lerp(b, u).add(V3(0, Math.sin(u * Math.PI) * 0.1, 0)); const v = seg(ts, T.DROPCUP, 27.1); return V3(0, lerp(b.y, CUPY, v * v), lerp(b.z, PZ, easeOut(v))); }
  return V3(0, CUPY, PZ);
}
function pebbleAt(ts) {
  const a = V3(-0.08, GY + 0.92, H2 + 0.46); if (ts < 33.0) return a.add(V3(0, 0.03 * Math.sin(ts * 7), 0));
  if (ts < 33.42) { const u = seg(ts, 33.0, 33.42); return V3(lerp(a.x, 0, u), lerp(a.y, GY + 0.05, u) + Math.sin(u * Math.PI) * 0.3, lerp(a.z, PZ, u)); }
  return V3(0, GY + filmY(0, filmDip(ts)) + 0.055, PZ);
}
// shovel: hands at H, tip follows the digging stroke
function shovelAt(ts) { const c = ((ts - T.DIG) * 2.6) % 1; const up = c < 0.45 ? smooth(c / 0.45) : 1 - smooth((c - 0.45) / 0.55); const k = digK(ts);
  const Hh = V3(lerp(-0.02, 0.12, up), GY + lerp(0.6, 0.85, up), H1 + lerp(0.48, 0.42, up)); const aim = V3(lerp(-0.05, 0.4, up), GY + lerp(-0.72 * k - 0.12, 0.42, up), PZ + lerp(-0.25, -0.35, up)); const dir = Hh.clone().sub(aim).normalize(); return { tip: Hh.clone().addScaledVector(dir, -0.92), dir, up, c }; }

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.14 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, film: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, film; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv; if (film > 0.0) uv += film * vec2(0.0, 0.0015 * sin(time * 50.0));
      vec3 c = texture2D(tDiffuse, uv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (film > 0.0) { vec3 sep = vec3(l*1.08+0.05, l*0.93+0.02, l*0.72); c = mix(c, sep, film*0.85); float sc = step(0.997, h(vec2(floor(vUv.x*res.x*0.5), floor(time*24.0)))); c = mix(c, vec3(0.95,0.9,0.8), sc*film*0.6); c *= 1.0 - film*0.08*sin(time*40.0)*sin(time*40.0); }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + film*0.07);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const X = HK[0], Z = HK[1];
const CK = [
  // hook: the last drop -> sand -> rocket up: a tiny island in the endless ocean -> dive back
  [0.0, [X + 1.2, HG + 1.72, Z + 1.55], [X + 0.02, HG + 1.55, Z + 0.24], 38],
  [0.26, [X + 1.05, HG + 1.66, Z + 1.42], [X + 0.02, HG + 1.5, Z + 0.26], 38],
  [0.95, [X + 0.75, HG + 0.62, Z + 1.95], [X, HG + 0.3, Z + 0.4], 42, 'glide'],
  [1.12, [X + 0.75, HG + 0.66, Z + 2.05], [X, HG + 0.3, Z + 0.4], 42],
  [2.1, [9.0, 80, 4.0], [0, 0, 4.0], 50, 'rocket'],
  [2.5, [9.0, 84, 4.6], [0, 0, 4.0], 50, 'lin'],
  [3.1, [X + 0.1, HG + 1.55, Z + 3.8], [X, HG + 1.12, Z], 42, 'rocket'],
  [4.45, [X, HG + 1.5, Z + 3.1], [X, HG + 1.28, Z], 42],
  [4.75, [X, HG + 1.7, Z + 4.4], [X, HG + 1.05, Z], 42, 'glide'],
  [5.3, [X, HG + 1.65, Z + 4.2], [X, HG + 1.05, Z], 42],
  [5.7, [X, HG + 1.6, Z + 2.9], [X, HG + 1.5, Z], 42, 'glide'],
  [6.28, [X, HG + 1.58, Z + 2.8], [X, HG + 1.5, Z], 42],
  // shipwreck
  [6.42, [-5.0, 1.9, -2.6], [-10.4, 1.15, -11], 52, 'whip'],
  [7.42, [-3.2, 1.7, -2.8], [-3.5, 1.2, -11], 52, 'lin'],
  [7.65, [-2.4, 1.9, -3.0], [-3.0, 1.5, -11], 54],
  [8.25, [1.0, 1.35, 0.9], [LAND[0], 0.65, LAND[1]], 46, 'glide'],
  [9.2, [0.9, 1.2, 0.3], [LAND[0], 0.65, LAND[1]], 46],
  [10.05, [-9.0, 82, 4.0], [0, 0, 4.0], 50, 'rocket'],
  [10.5, [-9.0, 80, 4.0], [0, 0, 4.0], 50, 'lin'],
  // salt water
  [10.95, [SHX + 0.3, 1.25, SHZ + 4.4], [SHX, 0.62, SHZ], 42, 'rocket'],
  [11.85, [SHX + 0.15, 1.35, SHZ + 3.6], [SHX, 0.88, SHZ], 42],
  [12.4, [SHX, 1.3, SHZ + 2.9], [SHX, 1.2, SHZ], 42],
  [13.7, [SHX - 0.1, 1.3, SHZ + 2.7], [SHX, 1.2, SHZ], 42],
  // the kit
  [14.0, [0, 1.75, 7.3], [0, 0.95, 0.9], 40, 'whip'],
  [15.15, [0, 1.65, 7.0], [0, 0.95, 0.9], 40],
  // step 1: digging, leaves
  [15.6, [0.5, 1.65, 6.7], [0.03, 0.72, 1.0], 40],
  [17.05, [-0.25, 1.55, 6.4], [0.03, 0.7, 1.0], 40],
  [17.5, [0.2, 2.9, 5.9], [0, 0.6, 1.0], 42],
  [19.0, [0.35, 2.75, 5.7], [0, 0.6, 1.0], 42],
  // step 2: sea water
  [19.28, [SHX + 0.5, 1.35, SHZ + 4.0], [SHX, 0.6, SHZ], 42, 'whip'],
  [20.9, [SHX + 0.2, 1.3, SHZ + 3.4], [SHX, 0.65, SHZ], 42],
  [21.12, [-0.45, 1.6, 6.6], [0, 0.72, 1.0], 40, 'whip'],
  [22.7, [-0.2, 1.5, 6.2], [0, 0.66, 1.0], 40],
  [23.2, [-0.12, 0.85, 4.75], [-0.02, -0.14, 1.6], 38],
  [25.05, [0.12, 0.8, 4.55], [0.02, -0.14, 1.6], 38],
  // step 3: cup, film, sand, pebble
  [25.4, [0, 1.6, 6.5], [0, 0.74, 0.9], 40, 'glide'],
  [25.96, [0, 1.55, 6.4], [0, 0.72, 0.9], 40],
  [27.0, [0.1, 1.5, 6.0], [0, 0.62, 1.1], 42],
  [28.0, [0.15, 1.45, 5.9], [0, 0.62, 1.1], 42],
  [28.4, [0, 2.0, 6.7], [0, 0.72, 0.9], 42],
  [30.6, [0.1, 1.95, 6.3], [0, 0.62, 0.9], 42],
  [31.1, [-0.45, 1.65, 5.9], [-0.03, 0.55, 1.1], 42],
  [32.2, [-0.25, 1.6, 5.9], [0, 0.6, 1.0], 42],
  [32.7, [0.15, 1.65, 6.3], [0, 0.68, 1.0], 42],
  [34.0, [0.1, 1.5, 6.1], [0, 0.66, 1.1], 42],
  // waiting, the sun
  [34.55, [0, 1.35, 7.6], [0, 1.0, 1.0], 50],
  [36.0, [0, 1.3, 7.2], [0, 0.95, 1.0], 50],
  [37.5, [0, 1.0, 6.2], [0, 0.6, 1.6], 50],
  [38.2, [0, 0.75, 4.75], [0, -0.05, 1.6], 38],
  [38.9, [0, 0.72, 4.6], [0, -0.05, 1.6], 38],
  [39.6, [-0.42, 0.42, 3.35], [-0.3, 0.13, 1.6], 36],
  [41.0, [-0.3, 0.42, 3.3], [-0.2, 0.12, 1.6], 36],
  [41.7, [0, 0.55, 3.9], [0, -0.06, 1.6], 38],
  [43.9, [0, 0.55, 3.6], [0, -0.06, 1.6], 38],
  // success
  [44.35, [0, 1.65, 7.5], [0, 0.98, 1.0], 42, 'glide'],
  [46.4, [0.15, 1.6, 7.1], [0, 0.98, 1.0], 42],
  [46.65, [1.5, GY + 1.5, H2 + 2.6], [0, GY + 1.4, H2 + 0.12], 40, 'whip'],
  [48.7, [1.0, GY + 1.5, H2 + 2.75], [0, GY + 1.42, H2 + 0.12], 40],
];
const EASE = { whip: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), glide: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u), lin: (u) => u };
function camAt(t) {
  if (t <= CK[0][0]) return [CK[0][1], CK[0][2], CK[0][3]];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1]; if (t > b[0]) continue; const u = (t - a[0]) / (b[0] - a[0]);
    if (b[4] === 'rocket') { // the distance to the target changes exponentially: constant feeling of speed between 2 m and 80 m
      const k = smooth(u); const tg = a[2].map((v, j) => lerp(v, b[2][j], k)); const da = a[1].map((v, j) => v - a[2][j]), db = b[1].map((v, j) => v - b[2][j]); const la = Math.hypot(...da), lb = Math.hypot(...db); const L = Math.exp(lerp(Math.log(la), Math.log(lb), k));
      const kd = lb > la ? smooth(clamp(u * 1.5)) : smooth(clamp(u * 1.5 - 0.5)); const d = V3(...da).normalize().lerp(V3(...db).normalize(), kd).normalize(); const up = lb > la ? k : 1 - k; void up;
      return [[tg[0] + d.x * L, tg[1] + d.y * L, tg[2] + d.z * L], tg, lerp(a[3], b[3], k)]; }
    const k = (EASE[b[4]] || smoother)(u); return [a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
  const L = CK[CK.length - 1]; return [L[1], L[2], L[3]];
}
const whipNow = (t) => { for (let i = 0; i < CK.length - 1; i++) if (t <= CK[i + 1][0]) return CK[i + 1][4] === 'whip'; return false; };

// ---------- hero performance: pure function of time -> pose, face, place, hand targets ----------
const P0 = { armR: [0, 0.12, 0], armL: [0, 0.12, 0], elbowR: 0.2, elbowL: 0.2, legR: [0, 0.06], legL: [0, 0.06], kneeR: 0, kneeL: 0, footR: 0, footL: 0, spine: [0, 0, 0], head: [0, 0, 0], hipY: 0 };
const BEND = (k) => ({ spine: [1.2 * k, 0, 0], legR: [1.1 * k, 0.16], legL: [1.1 * k, 0.16], kneeR: 1.7 * k, kneeL: 1.7 * k, footR: 0.6 * k, footL: 0.6 * k, head: [-0.5 * k, 0, 0] });
const KNEEL = { legR: [0.15, 0.14], legL: [1.25, 0.14], kneeR: 1.75, kneeL: 1.45, footR: -0.3, footL: 0.2 };
const SITG = { legR: [1.5, 0.16], legL: [1.5, 0.16], kneeR: 0.12, kneeL: 0.12, spine: [-0.18, 0, 0] };
const CHEER = (ts) => { const w = Math.sin(ts * 14); return { armR: [2.75, -0.6 + w * 0.2, 0], armL: [2.75, -0.6 - w * 0.2, 0], elbowR: 0.3, elbowL: 0.3 }; };
const CUTS = [0, T.CRASH, 9.9, T.KIT, 19.18, 21.02, 46.5]; // the hero teleports here (camera is whipping)
const side = (c, r, dy = 0, dz = 0) => ({ R: V3(c.x - r, c.y + dy, c.z + dz), L: V3(c.x + r, c.y + dy, c.z + dz) });
function perform(ts) {
  const o = { p: {}, f: { eyes: 'open', mouth: 'smile', brow: null }, x: 0, z: 0, ry: 0, air: 0, R: null, L: null, body: null }; const P = (q) => Object.assign(o.p, q); const F = (eyes, mouth, brow = null) => (o.f = { eyes, mouth, brow });
  if (ts < T.CRASH) { // ---- hook ----
    [o.x, o.z] = HK; const b = bottleAt(ts);
    if (ts < T.PANIC) { o.R = b.p.clone().add(ts < 1.4 ? V3(-0.09, -0.12, -0.05) : V3(-0.1, 0.03, -0.02));
      if (ts < 1.4) { const k = seg(ts, T.DROP, T.HIT); P({ spine: [0.04, 0, 0], head: [lerp(-0.5, 0.28, k * k), 0.25, 0], armL: [0.5, 0.5, 0], elbowL: 1.5 }); F('wide', ts < 0.55 ? 'scream' : 'o', ts < 0.8 ? 'up' : 'worried'); }
      else { P({ head: [0.08, -0.12, Math.sin(ts * 26) * 0.03], armL: [0.3, 0.5, 0], elbowL: 1.5 }); F(ts < 3.55 ? 'wide' : 'squeeze', ts < 3.55 ? 'o' : 'wavy', 'worried'); } }
    else if (ts < T.CALM) { const a = (ts - T.PANIC) * 7.2; o.x += Math.sin(a) * 0.62; o.z += (1 - Math.cos(a)) * -0.5; o.ry = a + Math.PI / 2; const w = walkPose(ts * 26, 0.75, 1); P({ ...w, ...CHEER(ts * 1.6), spine: [0.12, 0, 0] }); F('wide', 'scream', 'worried'); }
    else { const k = smooth(seg(ts, T.CALM, 5.75)), br = Math.sin(seg(ts, 5.4, 6.3) * Math.PI); P({ armR: [0.35 * k, lerp(2.5, 0.55, k), 0], armL: [0.35 * k, lerp(2.5, 0.55, k), 0], elbowR: lerp(0.3, 1.0, k), elbowL: lerp(0.3, 1.0, k), spine: [-0.08 * br, 0, 0], head: [-0.12 * br, 0, 0] }); if (ts < 5.5) F('wide', 'o', 'up'); else F(ts < 6.0 ? 'closed' : 'happy', ts < 6.0 ? 'blow' : 'smile'); }
  } else if (ts < 9.9) { // ---- shipwreck ----
    const b = boatAt(ts);
    if (ts < T.BOOM) { o.body = { pos: V3(b.x - 0.45, b.y + 0.17, b.z), rx: 0, ry: Math.PI / 2, rz: b.rz * 0.6 }; const sc = ts > 7.0; P({ legR: [0.1, 0.22], legL: [0.1, 0.22], kneeR: 0.2, kneeL: 0.2 }); if (sc) { P({ armR: [0, 2.4, 0], armL: [0, 2.4, 0] }); F('wide', 'scream', 'up'); } else { P({ armR: [0, 2.4 + Math.sin(ts * 14) * 0.25, 0], elbowR: 0.3, armL: [0.3, 0.6, 0], elbowL: 1.6 }); F('open', 'grin'); } }
    else { const u = seg(ts, T.BOOM, T.LAND); const c = V3(lerp(b.x, LAND[0], u), lerp(1.0, LG + 0.52, u) + 4 * u * (1 - u) * 2.6, lerp(BZ, LAND[1], u)); const sq = wobble(ts, T.LAND, 4, 7) * 0.04; o.body = { center: c.add(V3(0, u >= 1 ? sq : 0, 0)), rx: Math.PI * 3 * u, ry: 0, rz: u >= 1 ? 0.06 * Math.sin(ts * 9) : 0, planted: u >= 1 };
      if (u < 1) { P({ armR: [0.3, 2.0, 0], armL: [0.3, 2.0, 0], legR: [0.5, 0.4], legL: [-0.3, 0.4], kneeR: 0.8, kneeL: 0.3 }); F('wide', 'scream', 'up'); }
      else { const w = Math.sin(ts * 20); P({ armR: [0, 1.32, 0], armL: [0, 1.32, 0], elbowR: 0.1, elbowL: 0.1, legR: [0.35 + w * 0.5, 0.2], legL: [0.35 - w * 0.5, 0.2], kneeR: 0.6 + w * 0.4, kneeL: 0.6 - w * 0.4 }); } }
  } else if (ts < T.KIT) { // ---- the sea is salty ----
    o.x = SHX; o.z = SHZ;
    if (ts < T.SCOOP) { P(CHEER(ts)); P({ armR: [0.1, 1.7 + Math.sin(ts * 9) * 0.15, 0], armL: [0.1, 1.7 - Math.sin(ts * 9) * 0.15, 0], head: [-0.15, Math.sin(ts * 5) * 0.4, 0] }); F('happy', 'grin'); o.air = Math.abs(Math.sin(ts * 9)) * 0.06; }
    else if (ts < 12.35) { const d = smooth(seg(ts, T.SCOOP, 11.5)), up = smooth(seg(ts, 11.55, 11.85)); P(BEND(1.0 * d * (1 - up))); P({ head: [lerp(0, -0.28, up), 0, 0] }); const y = lerp(lerp(0.7, 0.05, d), 1.05, up), z = SHZ + lerp(lerp(0.4, 0.5, d), 0.36, up); o.R = V3(SHX - 0.075, y, z); o.L = V3(SHX + 0.075, y, z); o.sw = 0.8; F(ts < 11.8 ? 'happy' : 'closed', 'open'); if (ts > 12.1) F('wide', 'o', 'up'); }
    else { const w = Math.sin(ts * 30); P({ armR: [0.5, 0.5, 0], armL: [0.5, 0.5, 0], elbowR: 1.7, elbowL: 1.7, spine: [0.16, 0, w * 0.02], head: [0.1, w * 0.12, w * 0.05] }); F('squeeze', ts < 13.1 ? 'scream' : 'wavy', 'worried'); }
  } else if (ts < 19.18) { // ---- the kit, step 1 ----
    o.z = H1;
    if (ts < T.S1) { const k = smooth(seg(ts, 13.9, 14.1)); P({ armR: [0, 0.12 + 2.45 * k, 0], elbowR: 0.2, armL: [0.35, 0.75, 0], elbowL: 1.7, head: [0, 0, 0.06] }); F('happy', 'grin'); if (ts > 14.55) { P({ armR: [0.9, 0.7, 0], elbowR: 0.5, armL: [0.9, 0.7, 0], elbowL: 0.5, head: [0.15, Math.sin(ts * 4) * 0.25, 0] }); F('open', 'grin'); } }
    else if (ts < T.LEAF) { const s = shovelAt(Math.max(ts, T.DIG)); o.R = s.tip.clone().addScaledVector(s.dir, 0.83); o.L = s.tip.clone().addScaledVector(s.dir, 0.975); o.sw = 0.75; const k = lerp(0.62, 0.34, s.up); P(BEND(k)); P({ spine: [1.2 * k, 0.12 * s.up, 0], head: [-0.3 * k, 0, 0] }); F(ts < T.DIG ? 'open' : 'squeeze', 'grin', 'angry'); }
    else { const c = Math.sin((ts - T.LEAF) * 17); const on = ts > 17.3 && ts < 18.6; const m = V3(0, GY + 0.8, H1 + 0.42); if (on) { o.R = m.clone().add(V3(-0.2, 0.1 * c, 0.12 * c)); o.L = m.clone().add(V3(0.2, -0.1 * c, -0.12 * c)); P(BEND(0.25)); P({ head: [0.2, 0, 0] }); F('open', 'grin'); } else if (ts < 17.4) { o.R = m.clone().add(V3(-0.2, 0, 0)); o.L = m.clone().add(V3(0.2, 0, 0)); F('open', 'smile'); } else { P({ armR: [0.35, 0.75, 0], elbowR: 1.7, armL: [0.35, 0.75, 0], elbowL: 1.7 }); F('happy', 'grin'); } }
  } else if (ts < 21.02) { // ---- step 2: at the shore ----
    o.x = SHX; o.z = SHZ; const b = bucketAt(Math.max(ts, 19.21)); Object.assign(o, bucketHands(b)); const low = smooth(seg(0.55 - bucketAt(Math.min(Math.max(ts, 19.21) + 0.08, 21.0)).p.y, 0, 0.6)); P(BEND(0.12 + 0.9 * low)); P({ head: [0.12 - 0.5 * low, 0, 0] }); F(ts < 20.1 ? 'open' : 'happy', 'grin', ts < 20.1 ? 'angry' : null);
  } else if (ts < T.S3) { // pour, then admire
    o.z = H1; const b = ts < 22.95 ? bucketAt(ts) : null; if (b) { Object.assign(o, bucketHands(b)); P(BEND(0.3)); P({ head: [0.1, 0, 0] }); F('open', 'grin'); } else { P({ armR: [0.35, 0.75, 0], elbowR: 1.7, armL: [0.35, 0.75, 0], elbowL: 1.7, head: [0.25, Math.sin(ts * 2) * 0.1, 0] }); F('happy', 'smile'); }
  } else if (ts < T.FILM) { // cup
    o.z = H1; const c = cupAt(ts); if (ts > T.S3 + 0.27 && ts < T.DROPCUP) { Object.assign(o, side(c, CUP.r1 + 0.06, 0.2)); const k = smooth(seg(ts, T.PLACE, T.DROPCUP - 0.08)); P(BEND(0.08 + 0.92 * k)); P({ head: [0.1 - 0.55 * k, 0, 0] }); F(ts < T.PLACE ? 'happy' : 'open', 'grin'); }
    else if (ts <= T.S3 + 0.27) { P({ armL: [0, 0.2, 0], head: [0.1, 0.35, 0] }); F('happy', 'grin'); }
    else { const k = 1 - smooth(seg(ts, T.DROPCUP, 27.35)); P(BEND(k)); P({ armR: [1.1 * k + 0.3, 0.4, 0], armL: [1.1 * k + 0.3, 0.4, 0], elbowR: 0.4, elbowL: 0.4 }); F('happy', 'grin'); if (ts > 27.4) P({ armR: [0.35, 0.75, 0], elbowR: 1.7, armL: [0.35, 0.75, 0], elbowL: 1.7 }); }
  } else if (ts < T.EDGE) { // film
    const st = smooth(seg(ts, T.FILM, 28.4)); o.z = lerp(H1, H2, st); if (st < 1 && st > 0) P(walkPose(ts * 18, 0.25, 0));
    const u = smooth(seg(ts, T.SPREAD, 29.7)), dn = smooth(seg(ts, 29.8, 30.4)); const c = V3(0, GY + 0.9 - 0.68 * dn, o.z + lerp(0.42, 0.5, dn)); const w = lerp(0.17, 0.36, u); o.R = V3(-w, c.y, c.z); o.L = V3(w, c.y, c.z); P(BEND(0.08 + 0.92 * smooth(seg(ts, 29.72, 30.3)))); P({ head: [0.12 - 0.6 * dn, 0, 0] }); F('open', 'grin', ts > 28.7 && ts < 29.8 ? 'up' : null);
  } else if (ts < T.STONE) { // sand on the edges
    o.z = H2; const c = Math.sin((ts - T.EDGE) * 16); P(BEND(1)); P({ head: [-0.5, 0, 0] }); const y = GY + 0.1 + S0mound(ts) * 0.1; o.R = V3(-0.3, y + 0.1 * Math.max(0, c), H2 + 0.52); o.L = V3(0.3, y + 0.1 * Math.max(0, -c), H2 + 0.52); F('squeeze', 'grin', 'angry');
  } else if (ts < T.WAIT) { // pebble
    o.z = H2; const c = pebbleAt(Math.min(ts, 33.0)); const k = smooth(seg(ts, T.STONE, 32.55)); if (ts < 33.05) { o.R = c.clone().add(V3(-0.085, -0.02, 0)).lerp(V3(-0.3, GY + 0.2, H2 + 0.52), 1 - k); P(BEND(1 - k)); P({ armL: [0.35, 0.75, 0], elbowL: 1.7, head: [0.12, 0, 0] }); F('open', 'smile'); } else { const q = smooth(seg(ts, 33.05, 33.3)); P({ armR: [lerp(1.3, 0.35, q), lerp(0.1, 0.75, q), 0], elbowR: lerp(0.2, 1.7, q), armL: [0.35, 0.75, 0], elbowL: 1.7, head: [0.25, 0, 0] }); F(ts < 33.45 ? 'wide' : 'happy', ts < 33.45 ? 'o' : 'grin', null); }
  } else if (ts < T.WIN) { // sits and waits
    o.z = H3; P(SITG); o.sit = true; const sip = ts < 36 && Math.sin(ts * 3.4) > 0.3; P({ armR: [-0.35, 0.32, 0], elbowR: 0.1, armL: [-0.35, 0.32, 0], elbowL: 0.1, head: [0.02, 0, 0.05 * Math.sin(ts * 5)] }); F(ts < 36 ? 'half' : 'open', sip ? 'blow' : 'smile'); if (ts > 36.05 && ts < 37.9) { P({ head: [-0.3, 0, 0] }); F('happy', 'smile'); } else if (ts > 37.9) { P({ head: [0.3, 0, 0] }); F('wide', 'open', 'up'); }
  } else if (ts < 46.5) { o.z = H2; P(CHEER(ts)); P({ head: [-0.05, 0, Math.sin(ts * 7) * 0.08] }); o.air = Math.abs(Math.sin((ts - T.WIN) * 7.5)) * 0.22; F('happy', 'grin'); }
  else { o.z = H2; o.sip = true; const k = smooth(seg(ts, 46.7, 47.0)) * (1 - smooth(seg(ts, 47.75, 48.0))); P({ head: [lerp(0.02, -0.3, k), 0, 0], spine: [-0.06 * k, 0, 0], armR: [0.35, 0.75, 0], elbowR: 1.7 }); if (k > 0.5) F('closed', 'flat'); else if (ts < 47) F('happy', 'open'); else F('happy', 'grin'); }
  return o;
}
const S0mound = (ts) => smooth(seg(ts, T.EDGE + 0.05, 32.1));
function bucketHands(b) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.rx, 0, 0)); const a = (sx) => V3(sx * (BUCKET.r1 + 0.072), BUCKET.h * 0.8, 0).applyQuaternion(q).add(b.p); return { R: a(-1), L: a(1) }; }
// temporal smoothing: average of the last 0.13 s inside one scene, so poses never snap
function performSmooth(ts) {
  let cut = 0; for (const c of CUTS) if (ts >= c) cut = c; const N = 6, W0 = 0.13; const main = perform(ts); const list = []; for (let i = 0; i < N; i++) list.push(i ? perform(Math.max(cut, ts - W0 * i / (N - 1))) : main);
  const out = { ...main }; const avg = (g) => list.reduce((a, q) => a + g(q), 0) / N; out.p = {};
  for (const k in P0) { const d = P0[k]; const v = (q) => q.p[k] ?? d; out.p[k] = Array.isArray(d) ? d.map((_, j) => avg((q) => v(q)[j] ?? 0)) : avg(v); }
  out.x = avg((q) => q.x); out.z = avg((q) => q.z); out.w = {};
  for (const h of ['R', 'L']) { const has = list.filter((q) => q[h]); out.w[h] = has.length / N; if (has.length) { const g = main[h] || has[0][h]; out[h] = g.clone(); } }
  return out;
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe8f2, 90, 320);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.1, 2000); const camPrev = cam.clone(); scene.add(cam);

  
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
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcdcff, 0.6); fill.position.set(6, 3, 20); scene.add(fill);
  // ---------- terrain: one rectilinear grid (fine around the pit), no seams; pit vertices are rewritten when the pit changes ----------
  const tSand = TX.sand(10);
  const sandM = new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 });
  const C1 = new THREE.Color(0.86, 0.74, 0.55), C2 = new THREE.Color(0.5, 0.74, 0.34), C3 = new THREE.Color(0.55, 0.7, 0.66), CD = new THREE.Color(0.74, 0.58, 0.38);
  const sandCol = (y, x, z) => { const c = new THREE.Color(); const s = sOf(x, z);
    if (s > 0) { c.setRGB(1.0, 0.96, 0.86); c.lerp(C1, clamp(1 - s / 1.25) * 0.85); const gr = clamp((s - 9.5) / 1.5) * smooth(seg(Math.hypot(x, z - PZ), 3.5, 6)); c.lerp(C2, gr * 0.9); if (Math.abs(x) < 2 && Math.abs(z - PZ) < 2) { c.lerp(CD, clamp((GY - y) / 0.35) * 0.75 + clamp((y - GY - 0.02) / 0.1) * 0.3); } }
    else c.setRGB(0.9, 0.84, 0.66).lerp(C3, clamp(-y / 3)); return c; };
  const axis = (a, b, fa, fb, step, fine) => { const o = []; const n1 = Math.max(0, Math.round((fa - a) / step)), n2 = Math.round((fb - fa) / fine), n3 = Math.max(0, Math.round((b - fb) / step)); for (let i = 0; i < n1; i++) o.push(lerp(a, fa, i / n1)); for (let i = 0; i < n2; i++) o.push(lerp(fa, fb, i / n2)); for (let i = 0; i <= n3; i++) o.push(n3 ? lerp(fb, b, i / n3) : fb); return o; };
  const grids = [];
  function gridMesh(xs, zs) {
    const nx = xs.length, nz = zs.length; const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [], dyn = [];
    const put = (i, j) => { const k = j * nx + i, x = xs[i], z = zs[j], y = ground(x, z), e = 0.03; pos.set([x, y, z], k * 3); const a = ground(x + e, z) - ground(x - e, z), b = ground(x, z + e) - ground(x, z - e); const L = Math.hypot(a, 2 * e, b); nor.set([-a / L, 2 * e / L, -b / L], k * 3); const c = sandCol(y, x, z); col.set([c.r, c.g, c.b], k * 3); };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { put(i, j); uv.set([xs[i] / 3, zs[j] / 3], (j * nx + i) * 2); if (Math.abs(xs[i]) < 1.9 && Math.abs(zs[j] - PZ) < 1.5) dyn.push([i, j]); if (i < nx - 1 && j < nz - 1) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, sandM); m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; grids.push(() => { for (const [i, j] of dyn) put(i, j); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.color.needsUpdate = true; }); return m;
  }
  const XS = axis(-70, 70, -1.9, 1.9, 0.5, 0.038);
  scene.add(gridMesh(XS, axis(-60, ZC, 0.1, ZC, 0.4, 0.038)));
  const FRONT = new THREE.Group(); scene.add(FRONT);
  FRONT.add(gridMesh(XS, axis(ZC, 40, ZC, 3.1, 0.5, 0.038)));
  // sand section at z = ZC
  const SEC = new THREE.Group(); scene.add(SEC);
  let updSection;
  { const xs = axis(-RX + 0.6, RX - 0.6, -1.4, 1.4, 0.2, 0.02), n = xs.length, R = 7; const pos = new Float32Array(n * R * 3), col = new Float32Array(n * R * 3), uv = new Float32Array(n * R * 2), idx = []; const cA = new THREE.Color(0xf0d49c), cB = new THREE.Color(0x8a6238), c = new THREE.Color();
    for (let i = 0; i < n - 1; i++) for (let r = 0; r < R - 1; r++) { const a = i * R + r; idx.push(a, a + 1, a + R, a + 1, a + R + 1, a + R); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); const nr = new Float32Array(n * R * 3); for (let i = 2; i < nr.length; i += 3) nr[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
    const DR = [0, 0.05, 0.16, 0.5, 1.2, 2.6, 6.4];
    updSection = () => { for (let i = 0; i < n; i++) { const x = xs[i], top = ground(x, ZC), base = terrain(x, ZC); for (let r = 0; r < R; r++) { const k = i * R + r, y = r === R - 1 ? base - 6.4 : top - DR[r] * (r > 4 ? 1 : 1); pos.set([x, y, ZC], k * 3); uv.set([x / 2.5, y / 2.5], k * 2); c.copy(cA).lerp(cB, clamp((base - y) / 4.2) ** 0.8); c.multiplyScalar(r === 0 ? 1.04 : r === 1 ? 0.97 : 0.93); col.set([c.r, c.g, c.b], k * 3); } } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.uv.needsUpdate = true; };
    const tS = TX.soil(7, '#d8b880'); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tS.map, bumpMap: tS.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 })); m.frustumCulled = false; m.receiveShadow = false; SEC.add(m);
    const r = rng(14); const stM = sm(0xb8a890, { roughness: 0.9 }); const inPit = (x, y) => Math.abs(x) < 1.0 && y > GY - PIT.D - 0.16;
    for (let i = 0; i < 230; i++) { const x = -12 + r() * 24; const y = terrain(x, ZC) - 0.22 - Math.pow(r(), 1.2) * 4; const rr = 0.025 + r() * 0.06; if (inPit(x, y)) continue; const s = new THREE.Mesh(new THREE.IcosahedronGeometry(rr, 1), stM); s.position.set(x, y, ZC); s.scale.set(1, 0.75, 0.35); s.rotation.z = r() * 3; SEC.add(s); }
    for (let i = 0; i < 26; i++) { const x = -9 + r() * 18; const y = terrain(x, ZC) - 0.4 - r() * 2.5; if (inPit(x, y)) continue; const sh = makeShell(); sh.rotation.set(Math.PI / 2, 0, r() * 6); sh.position.set(x, y, ZC); sh.scale.setScalar(0.7); SEC.add(sh); }
    const sf = makeStarfish(0xffb02a); sf.rotation.set(Math.PI / 2, 0.4, 0); sf.position.set(-0.75, GY - 1.25, ZC - 0.01); SEC.add(sf);
    const bur = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), sm(0x5a4028)); bur.scale.set(1.5, 0.95, 1); bur.position.set(0.72, GY - 1.35, ZC + 0.004); SEC.add(bur); const cr = makeCrab(); cr.scale.setScalar(0.75); cr.position.set(0.72, GY - 1.45, ZC + 0.05); SEC.add(cr); SEC.userData.crab = cr; }

  // ---------- water (shader from help.js) ----------
  const waterU = { time: { value: 0 }, tide: { value: 0 }, sunDir: { value: new THREE.Vector3(-0.4, 0.8, 0.5).normalize() }, fogCol: { value: new THREE.Color(0xcfe8f2) }, fogNF: { value: new THREE.Vector2(60, 260) },
    cShallow: { value: new THREE.Color(0x7ff0e0) }, cMid: { value: new THREE.Color(0x2ec0d0) }, cDeep: { value: new THREE.Color(0x1478b0) } };
  const waterM = new THREE.ShaderMaterial({ uniforms: waterU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float ground; uniform float time, tide; varying float vD; varying vec3 vN; varying vec3 vW; varying float vFoam;
      float wv(vec2 p, float a){ return tide + a * (0.06*sin(1.1*p.x+0.4*p.y-1.6*time) + 0.04*sin(0.7*p.y-0.5*p.x-1.2*time+1.3) + 0.03*sin(1.6*p.y - 2.1*time) + 0.015*sin(2.3*p.x+1.7*p.y-2.9*time)); }
      void main(){ vec3 p = position; float a = clamp((tide - ground) / 0.9, 0.12, 1.0); p.y = wv(p.xz, a);
        float e = 0.15; float hx = wv(p.xz + vec2(e,0.0), a) - wv(p.xz - vec2(e,0.0), a); float hz = wv(p.xz + vec2(0.0,e), a) - wv(p.xz - vec2(0.0,e), a);
        vN = normalize(vec3(-hx/(2.0*e), 1.0, -hz/(2.0*e))); vD = p.y - ground; vFoam = 0.5 + 0.5 * sin(p.z * 3.0 - time * 2.4 + sin(p.x * 0.9) * 1.5);
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 cShallow, cMid, cDeep, sunDir, fogCol; uniform vec2 fogNF; varying float vD; varying vec3 vN; varying vec3 vW; varying float vFoam;
      void main(){ if (vD < -0.02) discard; vec3 c = mix(cShallow, cMid, smoothstep(0.1, 1.4, vD)); c = mix(c, cDeep, smoothstep(1.4, 4.0, vD));
        float foam = (1.0 - smoothstep(0.0, 0.035, vD)) + (1.0 - smoothstep(0.035, 0.16, vD)) * smoothstep(0.6, 0.95, vFoam) * 0.8; foam = clamp(foam, 0.0, 1.0);
        vec3 V = normalize(cameraPosition - vW); vec3 n = normalize(vN); float ndl = max(dot(n, sunDir), 0.0); vec3 hh = normalize(sunDir + V); float sp = pow(max(dot(n, hh), 0.0), 90.0);
        float fr = pow(1.0 - max(dot(n, V), 0.0), 3.0); c = c * (0.78 + 0.3 * ndl) + vec3(1.0) * sp * 0.9 + vec3(0.75,0.9,1.0) * fr * 0.25; c = mix(c, vec3(0.97,1.0,1.0), foam);
        float al = mix(0.55, 0.93, smoothstep(0.0, 1.2, vD)); al = max(al, foam * 0.95);
        float f = smoothstep(fogNF.x, fogNF.y, length(vW - cameraPosition)); c = mix(c, fogCol, f); gl_FragColor = vec4(c, al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });  function waterMesh(x0, x1, z0, z1, nx, nz) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position; const gr = new Float32Array(p.count); for (let i = 0; i < p.count; i++) gr[i] = terrain(p.getX(i), p.getZ(i)); g.setAttribute('ground', new THREE.BufferAttribute(gr, 1)); const m = new THREE.Mesh(g, waterM); m.renderOrder = 4; m.frustumCulled = false; return m; }
  scene.add(waterMesh(-70, 70, -60, ZC - 0.02, 350, 155)); FRONT.add(waterMesh(-70, 70, ZC, 40, 140, 80));
  const farM = new THREE.MeshStandardMaterial({ color: 0x1f8ab0, roughness: 0.35 }); // two halves: the front one hides together with FRONT
  for (const [par, z0, z1] of [[scene, -1500, ZC - 0.3], [FRONT, ZC - 0.3, 1500]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3000, z1 - z0, 80, 40), farM); m.rotation.x = -Math.PI / 2; m.position.set(0, -0.47, (z0 + z1) / 2); par.add(m); }

  // ---------- island decor ----------
  const palms = []; const addPalm = (x, z, h, seed, lean, ry, parent = scene) => { const p = makePalm(h, seed, lean); p.position.set(x, terrain(x, z) - 0.05, z); p.rotation.y = ry; parent.add(p); palms.push(p); };
  [[-3.6, -2.0, 4.3, 1, 0.4, 2.6], [-4.6, -0.4, 3.7, 2, 0.35, 3.4], [-8.6, -0.4, 4.4, 9, 0.35, 0.6], [-11.2, -1.6, 3.9, 10, 0.45, 2.2], [5.4, -1.2, 4.4, 3, 0.35, 0.3], [6.6, 0.4, 3.9, 4, 0.45, -0.6], [9.6, -0.2, 4.6, 5, 0.35, -2.4], [12.1, -1.3, 4.0, 6, 0.45, -1.0], [-14.2, -0.2, 4.2, 7, 0.3, 1.4], [14.8, 0.2, 4.4, 8, 0.3, -1.8]].forEach(([x, z, h, s, l, ry]) => addPalm(x, z, h, s, l, ry));
  { const r = rng(91); for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 44, z = 2.4 + r() * 9.5; if (sOf(x, z) < 2.4) continue; if (Math.abs(x) < 5.5 && z < 7.5) continue; addPalm(x, z, 3.4 + r() * 1.8, 20 + i, 0.15 + r() * 0.35, r() * 6, FRONT); }
    const bushM = [sm(0x3f8a34), sm(0x4c9a3a), sm(0x2f7a2c)]; for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * 46, z = 2.0 + r() * 10; if (sOf(x, z) < 2.5) continue; if (Math.abs(x) < 6 && z < 8) continue; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 + r() * 0.7, 2), bushM[i % 3]); b.position.set(x, terrain(x, z) + 0.15, z); b.scale.y = 0.7; b.castShadow = true; if (z - 1.25 < ZC) continue; FRONT.add(b); } }
  { const r = rng(31); for (let i = 0; i < 30; i++) { const x = (r() - 0.5) * 30, z = -5 + r() * 5.4; if (sOf(x, z) < 0.6 || (Math.abs(x) < 1.9 && z > -2.6) || Math.hypot(x - HK[0], z - HK[1]) < 1.8 || Math.hypot(x - LAND[0], z - LAND[1]) < 1.3) continue; const st = makeStone(0.1 + r() * 0.18, i); st.position.set(x, terrain(x, z) + 0.03, z); st.rotation.y = r() * 6; scene.add(st); }
    const wM = [sm(0x4a4a22), sm(0x5a4a24), sm(0x3a4220)]; for (let i = 0; i < 260; i++) { const x = -22 + i * 0.17 + (r() - 0.5) * 0.2; const z = zAtS(x, 1.7 + (r() - 0.5) * 0.3); if (Math.hypot(x - LAND[0], z - LAND[1]) < 0.6) continue; const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05 + r() * 0.09, 3, 6), wM[i % 3]); m.rotation.set(Math.PI / 2, 0, r() * 3); m.position.set(x, terrain(x, z) + 0.015, z); m.receiveShadow = true; scene.add(m); }
    [[-3.0, -3.6], [-6.5, -3.2], [4.4, -3.6], [1.8, -4.4], [8, -3.0]].forEach(([x, z], i) => { const sf = makeStarfish([0xff6a4a, 0xffb02a, 0xff5a9a][i % 3]); sf.position.set(x, terrain(x, z) + 0.01, z); sf.rotation.y = hash(i * 3) * 6; scene.add(sf); }); }
  const crate = makeCrate2(0.62); crate.position.set(1.72, terrain(1.72, -1.15) - 0.03, -1.15); crate.rotation.y = -0.22; scene.add(crate);
  const crab = makeCrab(); scene.add(crab);
  const rock = makeRock(1.35, 2); rock.position.set(ROCK[0], -0.45, ROCK[1]); scene.add(rock); { const r2 = makeRock(0.7, 5); r2.position.set(ROCK[0] + 1.5, -0.4, ROCK[1] + 0.5); scene.add(r2); }
  const boatOK = makeBoat(false), boatBad = makeBoat(true); scene.add(boatOK, boatBad);
  const fins = [0, 1, 2].map(() => { const f = makeFin(); scene.add(f); return f; });
  const sunBall = makeSun(); scene.add(sunBall);

  // ---------- still ----------
  const cupPit = makeCup(true), cupHand = makeCup(false); scene.add(cupPit, cupHand); { const w = new THREE.Mesh(new THREE.CircleGeometry(CUP.r1 - 0.035, 28), sm(0x58d4f4, { roughness: 0.1 })); w.rotation.x = -Math.PI / 2; w.position.y = CUP.h * 0.8; cupHand.add(w); cupHand.userData.water = w; }
  cupPit.traverse((q) => { q.receiveShadow = false; });
  const bucket = makeBucket(), bag = makeBag(), pebble = makeStone(0.085, 1), shovel = makeShovel(); scene.add(bucket, bag, pebble, shovel); pebble.material.color.set(0x8c8c90);
  const leafPile = new THREE.Group(); for (let i = 0; i < 9; i++) { const f = makeFlatFrond(0.62, 0.32); const a = hash(i * 5) * 6.28; f.rotation.y = a; f.position.set(-Math.cos(a) * 0.3, 0.02 + i * 0.022, Math.sin(a) * 0.3); leafPile.add(f); } scene.add(leafPile);
  const underlay = makeUnderlay(0.66, 0.008, pitSurf, 0, FLOOR, PZ); scene.add(underlay);
  const fronds = []; for (let i = 0; i < 16; i++) { const a = (i * 7 % 16) / 16 * Math.PI * 2 + 0.1; const f = makePitFrond(a, 0.74, 0.36, 0.013 + (i % 4) * 0.005, pitSurf, 0, FLOOR, PZ); f.userData = { a, t: 17.32 + i * 0.075 }; scene.add(f); fronds.push(f); }
  const SECT = new THREE.Group(); scene.add(SECT); // things that live in the section plane
  const leafBand = makeRibbon(80, ZC + 0.0012, sm(0x3f9a34, { roughness: 0.8, side: THREE.DoubleSide })); SECT.add(leafBand); leafBand.userData.set((u) => { const x = lerp(-0.71, 0.71, u), y = pitSurf(x, PZ); return [x, y - 0.002, y + LEAF * (0.85 + 0.25 * Math.sin(x * 40)) * smooth(seg(0.71 - Math.abs(x), 0, 0.05))]; });
  // salt water in the pit: ring surface (hole = cup) + front curtains left / right of the cup
  const pwM = new THREE.MeshStandardMaterial({ color: 0x1fb6c8, transparent: true, opacity: 0.78, roughness: 0.12, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: [CLIP] });
  const ringG = new THREE.RingGeometry(0.5, 1, 56, 1); ringG.rotateX(-Math.PI / 2); const ringB = ringG.attributes.position.array.slice(); const pitWater = new THREE.Mesh(ringG, pwM); pitWater.renderOrder = 8; pitWater.frustumCulled = false; scene.add(pitWater);
  const curM = new THREE.MeshStandardMaterial({ color: 0x18a4bc, transparent: true, opacity: 0.72, roughness: 0.3, side: THREE.DoubleSide, depthWrite: false });
  const rowsMesh = (mat, z) => { const n = 16, pos = new Float32Array((n + 1) * 6), nr = new Float32Array((n + 1) * 6), idx = []; for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (let i = 2; i < nr.length; i += 3) nr[i] = 1; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.set = (y0, y1, fn, ys = null) => { for (let i = 0; i <= n; i++) { const y = ys === null ? lerp(y0, y1, i / n) : i <= 3 ? lerp(y0, ys, i / 3) : lerp(ys, y1, (i - 4) / (n - 4)); const [a, b] = fn(y, ys === null || i > 3); /* ys: a sharp step (rows 3 and 4 share it) */ pos.set([a, y, z, b, y, z], i * 6); } g.attributes.position.needsUpdate = true; }; return m; };
  const curL = rowsMesh(curM, ZC + 0.0016), curR = rowsMesh(curM, ZC + 0.0016); curL.renderOrder = curR.renderOrder = 9; SECT.add(curL, curR);
  const waterLine = makeRibbon(60, ZC + 0.003, new THREE.MeshBasicMaterial({ color: 0xb8f6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); waterLine.renderOrder = 10; SECT.add(waterLine);
  const cupCur = rowsMesh(new THREE.MeshStandardMaterial({ color: 0x5cd2ff, roughness: 0.15, side: THREE.DoubleSide, emissive: 0x2090d0, emissiveIntensity: 0.25 }), ZC + 0.0024); SECT.add(cupCur);
  const cupTop = new THREE.Mesh(new THREE.CircleGeometry(1, 36), new THREE.MeshStandardMaterial({ color: 0xa8ecff, roughness: 0.08, clippingPlanes: [CLIP], side: THREE.DoubleSide })); cupTop.rotation.x = -Math.PI / 2; scene.add(cupTop);
  const film = makeFilm(FILM_R); scene.add(film);
  const filmLine = makeRibbon(120, ZC + 0.004, new THREE.MeshBasicMaterial({ color: 0xf4fcff, side: THREE.DoubleSide })); filmLine.renderOrder = 15; SECT.add(filmLine);
  // vapour (soft sprites), droplets, drips
  const puffT = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(255,255,255,0.9)'); q.addColorStop(0.5, 'rgba(255,255,255,0.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const puffs = []; for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 12; scene.add(s); puffs.push(s); }
  const beadM = new THREE.MeshPhysicalMaterial({ color: 0x9fe6ff, roughness: 0.05, clearcoat: 1, emissive: 0x3ab0e8, emissiveIntensity: 0.25 });
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), beadM, 200); beads.frustumCulled = false; beads.renderOrder = 13; scene.add(beads);

  // ---------- hero ----------
  const hero = new Char3D({ smooth: true, coat: '#f6f1e6', pants: '#e8872a', shoes: '#f2c49b', sole: '#d8a07a', coatLen: 0, hair: '#5a3018', skin: '#f2c49b', cuff: '#f6f1e6', stubble: true });
  scene.add(hero.group); hero.group.scale.setScalar(0.8);
  { for (const kn of hero.knees) kn.children.forEach((o) => { if (o.isMesh) o.material = hero.M.skin; });
    for (const th of hero.legs) { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.07, 32), hero.M.pants); cuff.position.y = -0.4; th.add(cuff); }
    const bl = sm(0x2a5cb8); // sailor stripes: rings that follow the torso and the sleeves (no boxes sticking out)
    for (let k = 0; k < 5; k++) { const y = 0.142 + k * 0.105; const rr = (yy) => lerp(0.235, 0.2, (yy - 0.02) / 0.62) + 0.004; const m = new THREE.Mesh(new THREE.CylinderGeometry(rr(y + 0.025), rr(y - 0.025), 0.05, 40, 1, true), bl); m.scale.z = 0.72; m.position.y = y; hero.spine.add(m); }
    for (let i = 0; i < 2; i++) { for (const y of [-0.12, -0.23]) { const r = lerp(0.085, 0.075, -y / 0.34) + 0.003; const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.045, 32, 1, true), bl); m.position.y = y; hero.arms[i].add(m); } const m = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.077, 0.045, 32, 1, true), bl); m.position.y = -0.13; hero.elbows[i].add(m); }
    const bm = new THREE.MeshStandardMaterial({ color: '#e8302a', roughness: 0.6 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.045, 12, 48), bm); band.rotation.x = Math.PI / 2 - 0.2; band.position.set(0, 0.48, -0.02); band.scale.set(1, 0.96, 1); hero.head.add(band);
    const kt = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), bm); kt.position.set(0, 0.5, -0.33); hero.head.add(kt); for (const s of [-1, 1]) { const tl = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.13, 4, 10), bm); tl.scale.z = 0.5; tl.position.set(s * 0.05, 0.41, -0.38); tl.rotation.set(0.25, 0, s * 0.35); hero.head.add(tl); } }
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); hero.group.traverse((o) => { if (!o.isMesh || o === hero.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    hero.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }  const faceSkin = hero.M.skin.clone(); hero.head.children.forEach((o) => { if (o.isMesh && o.material === hero.M.skin) o.material = faceSkin; }); // only the face turns green
  const skin0 = hero.M.skin.color.clone(), skinG = new THREE.Color('#8fc46a');
  const bottle = makeBottle(0xbfe8f8, null, 2); bottle.children.filter((o) => o.geometry.type === 'CylinderGeometry' && !o.material.map).forEach((o) => (o.visible = false)); scene.add(bottle); // cap off
  bottle.traverse((o) => { if (o.isMesh && o.material.transparent) { Object.assign(o.material, { transparent: false, opacity: 1, depthWrite: true, needsUpdate: true }); o.renderOrder = 0; o.castShadow = true; } }); // solid plastic: a see-through bottle was overpainted by the ocean
  const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 12), sm(0x5fe0e8, { roughness: 0.1 })); scoop.scale.set(1.2, 0.5, 1); scene.add(scoop);
  const stream = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x58dcea, roughness: 0.1, transparent: true, opacity: 0.88, emissive: 0x1890a8, emissiveIntensity: 0.2 })); stream.renderOrder = 11; stream.frustumCulled = false; scene.add(stream);

  // ---------- particles ----------
  const inst = (geo, mat, n, ro) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = ro; m.castShadow = false; scene.add(m); return m; };
  const drops = inst(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd8fbff, roughness: 0.08, emissive: 0x58c8e8, emissiveIntensity: 0.25 }), 400, 0);
  const sandP = inst(new THREE.IcosahedronGeometry(0.03, 1), new THREE.MeshStandardMaterial({ color: 0xe8c88a, roughness: 1 }), 300, 0);
  const planks = inst(new THREE.BoxGeometry(0.5, 0.04, 0.11), sm(0xa8642e, { roughness: 0.8 }), 26, 0); planks.castShadow = true;

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  /* clamp NaN/Inf/over-bright pixels before bloom */
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { vec4 c = texture2D(tDiffuse, vUv); if (!(c.r == c.r && c.g == c.g && c.b == c.b)) c = vec4(0.5, 0.5, 0.5, 1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0); }' }));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.18, 0.5, 0.92));
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade); composer.addPass(makeSoftHighlights());
  const hud = new WaterHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  updSection();
  // ---------- hero: pose + grounding + arm IK ----------
  const LA = 0.33, LB = 0.375; const v1 = V3(), v2 = V3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function reach(i, target, w = 1, swv = 0.35) { // two-bone IK: fist centre of arm i -> world point
    const sh = hero.arms[i], el = hero.elbows[i]; hero.spine.updateWorldMatrix(true, false); v1.copy(target); hero.spine.worldToLocal(v1).sub(sh.position); const d = clamp(v1.length(), 0.16, LA + LB - 0.004);
    const e = Math.acos(clamp((d * d - LA * LA - LB * LB) / (2 * LA * LB), -1, 1)); v2.set(0, -LA - LB * Math.cos(e), LB * Math.sin(e)).normalize(); qa.setFromUnitVectors(v2, v1.normalize());
    const sw = (i === 0 ? -1 : 1) * swv; qb.setFromAxisAngle(v1, sw); qa.premultiply(qb); // elbows slightly outwards
    qb.setFromEuler(sh.rotation); sh.quaternion.copy(qb.slerp(qa, w)); el.rotation.set(lerp(el.rotation.x, -e, w), 0, 0);
  }
  const FP = [V3(0, -0.12, -0.1), V3(0, -0.12, 0.2)], KP = V3(0, 0, 0), HP0 = V3(0, -0.06, -0.06);
  let lastO = null;
  function heroUpdate(ts) {
    const o = performSmooth(ts); lastO = o; const g = hero.group; hero.pose(o.p); hero.setFace(o.f); g.rotation.order = 'YXZ'; g.rotation.set(0, o.ry, 0); g.position.set(o.x, 0, o.z);
    if (o.body) { g.rotation.set(o.body.rx, o.body.ry, o.body.rz); if (o.body.pos) { g.position.copy(o.body.pos); } else { v1.set(0, 0.8, 0).applyEuler(g.rotation); g.position.copy(o.body.center).sub(v1); } g.updateMatrixWorld(true); }
    else { // stand on the ground: the lowest of soles / knees / seat touches it
      g.updateMatrixWorld(true); let lift = -1e9; const tst = (ob, p, r) => { v1.copy(p); ob.localToWorld(v1); lift = Math.max(lift, ground(v1.x, v1.z) - (v1.y - r)); };
      for (let i = 0; i < 2; i++) { for (const p of FP) tst(hero.feet[i], p, 0); tst(hero.knees[i], KP, 0.075); } if (o.sit) tst(hero.hips, HP0, 0.05); g.position.y = lift + 0.004 + o.air; g.updateMatrixWorld(true); }
    // sip: the cup rim is attached to the mouth of the already posed head
    cupHand.visible = false;
    if (o.sip) { const k = smooth(seg(ts, 46.7, 47.0)) * (1 - smooth(seg(ts, 47.75, 48.0))); const M = hero.head.localToWorld(V3(0, 0.2, 0.335)); const th = 1.05 * k; cupHand.visible = true; cupHand.rotation.set(-th, Math.PI, 0, 'XYZ'); const rim = V3(0, CUP.h, CUP.r1).applyEuler(cupHand.rotation); const rest = V3(0, GY + 0.74, H2 + 0.42); const at = M.clone().sub(rim); cupHand.position.copy(rest).lerp(at, k); cupHand.userData.water.visible = k < 0.05 && ts < 46.9;
      const c = V3(0, CUP.h * 0.45, 0).applyEuler(cupHand.rotation).add(cupHand.position); o.R = c.clone().add(V3(-0.222, 0, 0)); o.L = c.clone().add(V3(0.222, 0, 0)); o.w = { R: 1, L: 1 }; }
    if (o.R) reach(0, o.R, o.w.R, o.sw); if (o.L) reach(1, o.L, o.w.L, o.sw);
    g.updateMatrixWorld(true);
    // sick green face after the salt water
    const gk = smooth(seg(ts, 12.35, 12.8)) * (1 - seg(ts, 13.8, 13.95)); faceSkin.color.copy(skin0).lerp(skinG, gk * 0.85);
  }
  // items of the kit: pop in a row, hop to the storage place, later taken from there
  const ROW = [[-0.86, 1.05], [-0.42, 1.08], [0.03, 1.14], [0.47, 1.08], [0.88, 1.1]], STORE = [[-1.35, 0.3], [-1.05, -0.5], [0.95, 0.0], [1.36, -0.35], [1.28, 0.3]];
  const itemPos = (i, ts, dy) => { const u = smooth(seg(ts, 15.18 + i * 0.05, 15.5 + i * 0.05)); const x = lerp(ROW[i][0], STORE[i][0], u), z = lerp(ROW[i][1], STORE[i][1], u) + (i === 2 ? 0.4 * Math.sin(u * Math.PI) : 0); return V3(x, ground(x, z) + dy + Math.sin(u * Math.PI) * 0.5, z); };
  const itemPop = (i, ts) => easeOutBack(seg(ts, 14.2 + i * 0.15, 14.42 + i * 0.15), 2.2);
  const takeTo = (from, to, k) => from.clone().lerp(to, k).add(V3(0, Math.sin(k * Math.PI) * 0.12, Math.sin(k * Math.PI) * 0.4));

  function propsUpdate(t, ts, full) {
    // ---- pit state ----
    const dig = digK(ts), mound = S0mound(ts), heap = dig * (1 - 0.75 * mound);
    if (Math.abs(dig - S.dig) + Math.abs(mound - S.mound) + Math.abs(heap - S.heap) > 1e-5) { S.dig = dig; S.mound = mound; S.heap = heap; grids.forEach((f) => f()); updSection(); }
    CLIP.constant = full ? 1000 : ZC + 0.0006; FRONT.visible = full; SEC.visible = SECT.visible = !full;
    // ---- items ----
    const kit = ts > 14.2; const pop = (m, i, p) => { const s = itemPop(i, ts); m.visible = kit && s > 0.01; m.position.copy(p); m.scale.setScalar(Math.max(0.01, s)); m.rotation.set(0, 0, 0); };
    pop(leafPile, 0, itemPos(0, ts, 0.0)); { const n = Math.round(9 * (1 - seg(ts, 17.3, 18.5))); leafPile.children.forEach((f, i) => (f.visible = i < n)); if (n === 0) leafPile.visible = false; }
    { const b = bucketAt(ts); pop(bucket, 1, itemPos(1, ts, 0.002)); if (b) { bucket.position.copy(b.p); bucket.rotation.x = b.rx; } bucket.userData.water.visible = !!b && b.full && b.rx < 0.75; }
    { pop(cupPit, 2, itemPos(2, ts, 0.002)); if (ts > T.S3) { const k = smooth(seg(ts, T.S3, T.S3 + 0.25)); cupPit.position.copy(takeTo(itemPos(2, ts, 0.002), cupAt(Math.max(ts, T.S3 + 0.11)), k)); } cupPit.userData.cap.visible = !full && Math.abs(cupPit.position.z - PZ) < 0.002; cupPit.visible = cupPit.visible && ts < 46.5; }
    { const hold = V3(0, GY + 0.86, lerp(H1, H2, smooth(seg(ts, T.FILM, 28.4))) + 0.44); pop(bag, 3, itemPos(3, ts, 0.09)); if (ts > T.FILM - 0.1) bag.position.copy(takeTo(itemPos(3, ts, 0.09), hold, smooth(seg(ts, T.FILM - 0.1, T.FILM + 0.15)))); if (ts > T.SPREAD) bag.scale.setScalar(Math.max(0.01, 1 - seg(ts, T.SPREAD, T.SPREAD + 0.25))); if (ts > T.SPREAD + 0.24) bag.visible = false; }
    { pop(pebble, 4, itemPos(4, ts, 0.04)); if (ts > T.STONE - 0.15) pebble.position.copy(takeTo(itemPos(4, ts, 0.04), pebbleAt(ts), smooth(seg(ts, T.STONE - 0.15, T.STONE + 0.15)))); }
    shovel.visible = ts > T.S1 && ts < 17.3; if (shovel.visible) { const s = shovelAt(Math.max(ts, T.DIG)); shovel.position.copy(s.tip); shovel.quaternion.setFromUnitVectors(V3(0, 1, 0), s.dir); shovel.scale.setScalar(easeOutBack(seg(ts, T.S1, T.S1 + 0.2), 1.5) * (1 - seg(ts, 17.14, 17.28)) + 0.001); }
    // ---- leaves in the pit ----
    for (const f of fronds) { const u = f.userData, k = seg(ts, u.t, u.t + 0.36); f.visible = k > 0; if (k > 0 && k < 1) { const e = 1 - smooth(k); f.position.set(Math.sin(u.a) * 0.1 * e, FLOOR + e * 1.55, PZ - 0.62 * e); f.scale.set(1 - 0.5 * e, 1 - 0.6 * e, 1 - 0.5 * e); f.rotation.set(e * 1.2, e * 2.2, 0); } else { f.position.set(0, FLOOR, PZ); f.scale.setScalar(1); f.rotation.set(0, 0, 0); } }
    { const k = smooth(seg(ts, 17.9, 18.5)); underlay.visible = k > 0.01; underlay.scale.set(k, 1, k); leafBand.visible = k > 0.98; }
    // ---- salt water ----
    { const y = levelY(ts), on = ts > T.POUR + 0.24 && ts < 46.5, R = pitR(y) + 0.012, cb = ts > T.PLACE ? cupAt(ts).y : 9, cupIn = cb < y - 0.004, rc = cupIn ? cupR(y - cb) : 0.0; /* cb = cup bottom: water parts only where the cup already is */ pitWater.visible = on; curL.visible = curR.visible = waterLine.visible = on;
      if (on) { const p = ringG.attributes.position; const rip = (seg(ts, 21.4, 21.6) * (1 - seg(ts, 22.6, 23.2)) + (ts > 27.05 ? Math.exp(-(ts - 27.05) * 3) : 0)) * 0.012 + 0.0015; const wy = (x) => rip * Math.sin(Math.abs(x) * 26 - ts * 17);
        for (let i = 0; i < p.count; i++) { const bx = ringB[i * 3], bz = ringB[i * 3 + 2], l = Math.hypot(bx, bz); const r = l > 0.75 ? R : rc; p.setXYZ(i, bx / l * r, y + (l > 0.75 ? 0 : wy(r)), PZ + bz / l * r); } p.needsUpdate = true; ringG.computeVertexNormals();
        const ys = cupIn ? Math.max(cb, LVB + 0.001) : null; const f = (sx) => (yy, up) => { const a = sx * (cupIn && up ? cupR(yy - cb) + 0.001 : 0), b = sx * pitR(Math.max(yy, LV0)); return [a, b]; }; curL.userData.set(LVB, y, (yy, up) => f(-1)(yy, up).reverse(), ys); curR.userData.set(LVB, y, f(1), ys); waterLine.userData.set((u) => { const n = Math.round(u * 60); let x = lerp(-R, R, u), w = 0.005; if (cupIn) { x = n <= 30 ? lerp(-R, -rc, n / 30) : lerp(rc, R, (n - 31) / 29); if (n === 30 || n === 31) w = 0; } return [x, y - w + wy(x), y + w + wy(x)]; }); /* two halves, zero width across the cup */ } }
    // ---- clean water in the cup ----
    { const k = cupFill(ts); const y0 = CUPY + CUP.th + 0.002, y = lerp(y0, CUPY + CUP.h - 0.01, k); cupCur.visible = cupTop.visible = k > 0.01 && ts < 46.5; if (k > 0.01) { const ri = (yy) => cupR(yy - CUPY) - CUP.th - 0.001; cupCur.userData.set(y0, y, (yy) => [-ri(yy), ri(yy)]); cupTop.position.set(0, y, PZ); cupTop.scale.setScalar(ri(y)); } }
    // ---- film ----
    { const dip = filmDip(ts); film.visible = ts > T.SPREAD && ts < 46.5; filmLine.visible = ts > 30.38 && ts < 46.5;
      if (film.visible) { const u = smooth(seg(ts, T.SPREAD, 29.7)), dn = smooth(seg(ts, 29.8, 30.4)), hx = lerp(0.35, 1, u); film.userData.set((r, a) => { const x = Math.cos(a) * r, z = Math.sin(a) * r; const yF = GY + filmY(r, dip) + (dn >= 1 ? 0 : 0.002); if (dn >= 1) return [x, yF, PZ + z]; const zz = -FILM_R + (z + FILM_R) * lerp(0.06, 1, u); const q = (zz + FILM_R) / (2 * FILM_R); const yA = GY + 0.9 - 0.2 * q + Math.sin(q * 11 - ts * 15) * 0.09 * q * (1 - dn) + Math.cos(x * 9 + ts * 8) * 0.02; return [x * hx, lerp(yA, yF, dn), PZ + zz]; }); }
      if (filmLine.visible) filmLine.userData.set((u) => { const x = lerp(-FILM_R, FILM_R, u); const y = GY + filmY(Math.abs(x), dip); return [x, y - 0.007, y + 0.007]; }); }
    // ---- vapour ----
    { const k = smooth(seg(ts, 36.9, 38.2)) * (1 - 0.65 * seg(ts, 41.5, 43)) * (1 - seg(ts, 43.9, 44.4)); const y0 = levelY(ts); puffs.forEach((s, i) => { const u = (ts * (0.32 + hash(i) * 0.16) + hash(i * 3)) % 1; const sx = i % 2 ? 1 : -1; const x = sx * lerp(0.2, 0.56, hash(i * 7)) + Math.sin(u * 9 + i) * 0.03; const z = -hash(i * 11) * 0.3 - 0.01; const r = Math.hypot(x, z); const yt = GY + filmY(r, filmDip(ts)) - 0.05; s.visible = k > 0.02 && ts > 36.9; s.position.set(x, lerp(y0 + 0.02, yt, u), PZ + z); s.scale.setScalar(0.09 + 0.09 * u); s.material.opacity = k * Math.sin(Math.min(1, u * 1.05) * Math.PI) * 0.75; }); }
    // ---- condensate: beads grow on the underside of the film, run down the cone and drip into the cup ----
    { let n = 0; const dip = filmDip(ts); const put = (x, y, z, sx, sy) => { if (n < 200) { m4.compose(V3(x, y, z), qq.identity(), V3(sx, sy, sx)); beads.setMatrixAt(n++, m4); } };
      if (ts > T.COND && ts < 46.5) { for (let i = 0; i < 96; i++) { const t0 = 38.8 + hash(i * 3) * 2.0; const g0 = easeOut(seg(ts, t0, t0 + 0.7)); if (g0 <= 0) continue; const onCut = i % 3 === 0; const a = onCut ? (i % 2 ? 0 : Math.PI) : Math.PI + hash(i * 5) * Math.PI; const r0 = lerp(0.1, 0.72, Math.sqrt(hash(i * 13))); let r = r0, sz = (0.009 + hash(i * 17) * 0.012) * g0; if (ts > T.RUN) { const u = ((ts - T.RUN) * (0.42 + hash(i * 19) * 0.3) + hash(i * 23) * 0.4 * seg(ts, T.RUN, T.RUN + 1)) % 1; r = lerp(r0, 0.015, u * u); sz *= u > 0.92 ? (1 - u) / 0.08 : 1 + 0.35 * u; } const x = Math.cos(a) * r, z = Math.min(-0.004, Math.sin(a) * r); put(x, GY + filmY(r, dip) - 0.008 - sz * 0.9, PZ + z + (onCut ? 0.006 : 0), sz, sz * 1.2); }
        if (ts > T.RUN + 0.2) { const yT = GY + filmY(0, dip) - 0.03, yB = lerp(CUPY + CUP.th, CUPY + CUP.h - 0.01, cupFill(ts)); const per = 0.36, u = ((ts - T.RUN) % per) / per; if (u < 0.45) { const s = 0.022 * smooth(u / 0.45); put(0, yT - s * 0.6, PZ + 0.006, s, s * 1.35); } else { const q = (u - 0.45) / 0.55; put(0, lerp(yT - 0.015, yB, q * q), PZ + 0.006, 0.02, 0.03); } } }
      beads.count = n; beads.instanceMatrix.needsUpdate = true; }
    // ---- hook bottle, scooped water, pouring stream ----
    { const b = bottleAt(ts); bottle.visible = ts < T.PANIC + 0.85; bottle.position.copy(b.p); bottle.rotation.set(b.rx, 0, b.rz); }
    scoop.visible = ts > 11.52 && ts < 11.98; if (scoop.visible) { const a = hero.hands[0].getWorldPosition(V3()), b = hero.hands[1].getWorldPosition(V3()); scoop.position.copy(a.lerp(b, 0.5)).add(V3(0, 0.03, 0.02)); scoop.scale.set(1.0, 0.5, 0.9).multiplyScalar(1 - 0.8 * seg(ts, 11.8, 11.96)); }
    { const b = bucketAt(ts); stream.visible = !!b && !!b.pour; if (stream.visible) { const q = new THREE.Quaternion().setFromEuler(eu.set(b.rx, 0, 0)); const a = V3(0, BUCKET.h, BUCKET.r1 - 0.01).applyQuaternion(q).add(b.p); const y1 = levelY(ts) - 0.02, zE = PZ - 0.2; const p = []; const k = seg(ts, 21.42, 21.6); for (let i = 0; i <= 8; i++) { const u = i / 8 * k; p.push(V3(0.012 * Math.sin(u * 8 - ts * 20), lerp(a.y, y1, u * u), lerp(a.z - 0.04, zE, 1 - (1 - u) ** 2))); } stream.geometry.dispose(); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 20, 0.05 * (1 - seg(ts, 22.4, 22.6) * 0.8), 12, false); stream.geometry = g; } }
    // ---- boat, sharks, crab, palms, sun ----
    { const b = boatAt(ts); boatOK.visible = !b.broken; boatBad.visible = b.broken; const m = b.broken ? boatBad : boatOK; m.position.set(b.x, b.y, b.z); m.rotation.set(b.rx, 0, b.rz); }
    const aer = (ts > 1.3 && ts < 3.0) || (ts > 9.4 && ts < 10.8); fins.forEach((f, i) => { const a = ts * (aer ? 0.75 : 0.12) + i * 2.1; if (aer) { f.scale.setScalar(6); f.position.set(Math.cos(a) * 30, -0.6, CZ0 + Math.sin(a) * 15); f.rotation.y = -a - Math.PI / 2; f.visible = true; } else { f.scale.setScalar(1.1); const u = ((ts * 0.55 + i * 9) % 26) - 13; f.position.set(u, -0.12, -14.5 - i * 2.2); f.rotation.y = 0; f.visible = !(ts > T.CRASH && ts < 9); } });
    crab.position.set(-2.1 + Math.sin(ts * 0.7) * 0.3, 0, -3.3); crab.position.y = terrain(crab.position.x, crab.position.z) + 0.07; crab.rotation.y = 0.2; if (SEC.userData.crab) SEC.userData.crab.rotation.z = Math.sin(ts * 5) * 0.08;
    palms.forEach((p, i) => { p.userData.crown.rotation.z = Math.sin(t * 1.3 + i) * 0.03; p.userData.crown.rotation.x = Math.sin(t * 1.1 + i * 2) * 0.03; });
    // ---- particles ----
    { let n = 0; const put = (x, y, z, s) => { if (n < 400) { m4.compose(V3(x, y, z), qq.identity(), V3(s, s, s)); drops.setMatrixAt(n++, m4); } };
      if (ts < T.HIT) { const u = seg(ts, 0, T.DROP), y = dropAt(ts); const st = ts < T.DROP ? 1 + 0.4 * u : 1.25; m4.compose(V3(DX, y, DZ), qq.identity(), V3(0.85, st, 0.85)); drops.setMatrixAt(n++, m4); }
      const SPL = [[T.HIT, DX, DZ, 0.16, HG], [T.BOOM, -2.0, -10.6, 1.5, 0], [T.BOOM + 0.05, -3.2, -10.2, 1.2, 0], [11.5, SHX, SHZ + 0.66, 0.35, 0.05], [20.0, SHX, SHZ + 0.55, 0.5, 0.0], [27.05, 0, PZ - 0.2, 0.25, levelY(ts)]];
      for (const [t0, x, z, sz, y0] of SPL) { const u = ts - t0; if (u < 0 || u > 1.1) continue; const N = Math.round(20 + 26 * sz); for (let i = 0; i < N; i++) { const a = hash(i * 3 + t0) * 6.283, sp = (0.5 + hash(i * 5 + t0)) * 1.8 * sz, vy = (2.2 + hash(i * 7 + t0) * 3) * Math.sqrt(sz); const y = vy * u - 4.9 * u * u; if (y < -0.02) continue; const zz = z + Math.sin(a) * sp * u * 0.6; if (!full && zz > ZC) continue; put(x + Math.cos(a) * sp * u, y0 + y, zz, (1 - u * 0.6) * (0.4 + hash(i) * 0.8) * (0.4 + sz * 0.7)); } }
      if (ts > 12.38 && ts < 13.35) { const M = hero.head.localToWorld(V3(0, 0.17, 0.33)); const tt = ts - 12.38; for (let i = 0; i < 46; i++) { const b = hash(i) * 0.55, u = tt - b; if (u < 0 || u > 0.55) continue; put(M.x + (hash(i * 3) - 0.5) * 0.9 * u, M.y + 0.6 * u - 4.2 * u * u + (hash(i * 5) - 0.5) * 0.2 * u, M.z + 1.7 * u * (0.7 + hash(i * 7) * 0.5), 0.22 + hash(i * 9) * 0.3); } }
      { const b = bucketAt(ts); if (b && b.pour && ts > 21.55) for (let i = 0; i < 16; i++) { const u = (ts * 3 + hash(i)) % 1; const a = Math.PI + hash(i * 3) * Math.PI; put(Math.cos(a) * u * 0.28, levelY(ts) + u * 0.5 - u * u * 0.6, PZ - 0.2 + Math.sin(a) * u * 0.2, 0.4 * (1 - u * 0.5)); } if (b && ts > 20.3 && ts < 20.95) for (let i = 0; i < 12; i++) { const u = (ts * 2 + hash(i)) % 1; put(b.p.x + (hash(i * 3) - 0.5) * 0.3, b.p.y - u * u * 0.6, b.p.z + (hash(i * 7) - 0.5) * 0.25, 0.35); } }
      drops.count = n; drops.instanceMatrix.needsUpdate = true; }
    { let n = 0; const put = (x, y, z, s) => { if (n < 300) { m4.compose(V3(x, y, z), qq.identity(), V3(s, s, s)); sandP.setMatrixAt(n++, m4); } };
      if (ts > T.DIG && ts < 17.3) { for (let k = 0; k < 4; k++) { const t0 = T.DIG + (k + 0.36) / 2.6; const u = (ts - t0) / 0.42; if (u < 0 || u > 1) continue; for (let i = 0; i < 34; i++) { const a = V3(0.3, GY + 0.35, PZ - 0.5); const ex = HEAP[0] + (hash(i * 3 + k) - 0.5) * 0.5, ez = HEAP[1] + (hash(i * 5 + k) - 0.5) * 0.45; const uu = clamp(u * (0.8 + hash(i) * 0.4)); if (uu >= 1) continue; const y = lerp(a.y, ground(ex, ez), uu) + Math.sin(uu * Math.PI) * (0.35 + hash(i * 7) * 0.35); put(lerp(a.x, ex, uu), y, Math.min(ZC - 0.05, lerp(a.z, ez, uu)), 0.6 + hash(i * 9) * 0.9); } } }
      if (ts > T.LAND && ts < T.LAND + 0.8) { const u = ts - T.LAND; for (let i = 0; i < 60; i++) { const a = hash(i) * 6.283, v = 0.8 + hash(i * 3) * 1.6; const y = (1.6 + hash(i * 5) * 2) * u - 4.9 * u * u; if (y > 0) put(LAND[0] + Math.cos(a) * v * u, LG + y, LAND[1] + Math.sin(a) * v * u, 0.8 + hash(i * 7)); } }
      if (ts > T.HIT && ts < T.HIT + 0.35) { const u = ts - T.HIT; for (let i = 0; i < 14; i++) { const a = hash(i) * 6.283; const y = 1.1 * u - 4.9 * u * u; if (y > 0) put(DX + Math.cos(a) * u * 0.5, HG + y, DZ + Math.sin(a) * u * 0.5, 0.45); } }
      if (ts > T.EDGE && ts < 32.2) for (let i = 0; i < 60; i++) { const u = (ts * 2.4 + hash(i)) % 1; const a = Math.PI + hash(i * 3) * Math.PI; const r = 1.02 + (hash(i * 5) - 0.5) * 0.2; const x = Math.cos(a) * r, z = PZ + Math.sin(a) * r; put(x, ground(x, z) + (1 - u) * 0.4, Math.min(z, ZC - 0.03), 0.7); }
      sandP.count = n; sandP.instanceMatrix.needsUpdate = true; }
    { const u = ts - T.BOOM; let n = 0; if (u > 0 && u < 1.5) for (let i = 0; i < 26; i++) { const a = hash(i) * 6.283, v = 1.5 + hash(i * 3) * 3; const y = 0.5 + (3 + hash(i * 5) * 3.5) * u - 4.9 * u * u; if (y < -0.3) continue; m4.compose(V3(-2.4 + Math.cos(a) * v * u, y, -9.4 + Math.max(-0.2, Math.sin(a)) * v * u * 0.8), qq.setFromEuler(eu.set(u * 9 + i, u * 7 * hash(i), i)), V3(0.5 + hash(i), 1, 1)); planks.setMatrixAt(n++, m4); } planks.count = n; planks.instanceMatrix.needsUpdate = true; }
  }

  function lightUpdate(ts, cpos, ctgt) {
    const st = smooth(seg(ts, 6.3, 6.45)) * (1 - smooth(seg(ts, 7.75, 8.2))); skyMat.uniforms.top.value.set(0x3a8ee8).lerp(new THREE.Color(0x4a5a74), st); skyMat.uniforms.hor.value.set(0xd8f0f8).lerp(new THREE.Color(0x9aa8b8), st); scene.fog.color.set(0xcfe8f2).lerp(new THREE.Color(0x9aa8b8), st); waterU.fogCol.value.copy(scene.fog.color); sun.intensity = lerp(2.7, 1.5, st); hemi.intensity = lerp(1.2, 0.95, st);
    const dist = Math.hypot(cpos[0] - ctgt[0], cpos[1] - ctgt[1], cpos[2] - ctgt[2]); const ext = clamp(dist * 0.6, 4.5, 34); const sc = sun.shadow.camera; if (Math.abs(sc.right - ext) > 0.01) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix(); }
    const fx = clamp(ctgt[0], -30, 30), fz = clamp(ctgt[2], -30, 20); sun.target.position.set(fx, 0, fz);
    const k = seg(ts, 34.2, 35.95), on = ts > 34.1 && ts < 46.5; const a = lerp(Math.PI * 0.94, Math.PI * 0.5, smooth(k)); sunBall.visible = on && ts < 44.12; sunBall.position.set(Math.cos(a) * 17, 0.5 + Math.sin(a) * 10.6, -32); sunBall.scale.setScalar(1.75 + 0.1 * Math.sin(ts * 5)); sunBall.userData.rays.rotation.z = ts * 0.5;
    const w = on ? 1 - seg(ts, 46.3, 46.5) : 0; const base = V3(-12, 26, 16), arc = V3(Math.cos(a) * 26 - 3, 9 + Math.sin(a) * 18, 13); base.lerp(arc, w); sun.position.set(fx + base.x, base.y, fz + base.z); waterU.sunDir.value.copy(base).normalize();
  }

  // ---------- collision check (debug): deepest penetration of the hero into the ground / props, arms into the head / body ----------
  window.CHECK = (t) => { const ts = stateT(t); S.dig = -1; propsUpdate(t, ts, isFull(t)); heroUpdate(ts); propsUpdate(t, ts, isFull(t)); hero.group.updateMatrixWorld(true); const out = {}; const rec = (k, d, info) => { if (d > 0.012 && d > (out[k]?.[0] || 0)) out[k] = [+d.toFixed(3), info]; }; const v = V3(), l = V3();
    const parts = []; const add = (n, root, skip = []) => root.traverse((o) => { if (o.isMesh && o.visible && !skip.some((q) => { let p = o; while (p) { if (p === q) return true; p = p.parent; } return false; })) parts.push([n, o]); });
    for (let i = 0; i < 2; i++) { add('arm' + 'RL'[i], hero.arms[i]); add('leg' + 'RL'[i], hero.legs[i]); } add('head', hero.head); parts.push(['torso', hero.spine.children[0]]);
    crate.updateMatrixWorld(true); const crateI = crate.matrixWorld.clone().invert(); const cone = (m, H, r0, r1) => { m.updateMatrixWorld(true); const I = m.matrixWorld.clone().invert(); return (p) => { l.copy(p).applyMatrix4(I); if (l.y < 0 || l.y > H) return 0; return lerp(r0, r1, l.y / H) - Math.hypot(l.x, l.z); }; };
    const cones = []; if (bucket.visible) cones.push(['bucket', cone(bucket, BUCKET.h, BUCKET.r0, BUCKET.r1)]); if (cupPit.visible) cones.push(['cup', cone(cupPit, CUP.h, CUP.r0, CUP.r1)]); if (cupHand.visible) cones.push(['cupHand', cone(cupHand, CUP.h, CUP.r0, CUP.r1)]);
    const hi = hero.head.matrixWorld.clone().invert(), si = hero.spine.matrixWorld.clone().invert();
    for (const [n, o] of parts) { const p = o.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 160)); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (!(lastO.body)) rec(n + '/ground', ground(v.x, v.z) - v.y - (n.startsWith('leg') ? 0.02 : 0), t);
        if (film.visible && ts > 30.4) { const r = Math.hypot(v.x, v.z - PZ); if (r < 0.95) rec(n + '/film', GY + filmY(r, filmDip(ts)) - v.y, t); } for (const [cn, f] of cones) rec(n + '/' + cn, f(v), t);
        l.copy(v).applyMatrix4(crateI); if (Math.abs(l.x) < 0.31 && l.y > 0 && l.y < 0.62 && Math.abs(l.z) < 0.31) rec(n + '/crate', 0.31 - Math.max(Math.abs(l.x), Math.abs(l.z)), t);
        if (n.startsWith('arm')) { l.copy(v).applyMatrix4(hi); l.y -= 0.3; const q = Math.hypot(l.x / 0.3, l.y / 0.32, l.z / 0.29); if (q < 1) rec(n + '/head', (1 - q) * 0.3, t); if (o.parent !== hero.arms[0] && o.parent !== hero.arms[1]) { l.copy(v).applyMatrix4(si); if (l.y > 0.05 && l.y < 0.62) { const rr = lerp(0.235, 0.2, l.y / 0.62); const q2 = Math.hypot(l.x / rr, l.z / (rr * 0.72)); if (q2 < 1) rec(n + '/torso', (1 - q2) * rr, t); } } } } }
    const gap = []; for (const [i, h] of [[0, 'R'], [1, 'L']]) if (lastO[h] && lastO.w[h] > 0.99) { const w = hero.hands[i].localToWorld(V3(0, -0.045, 0)); const d = w.distanceTo(lastO[h]); if (d > 0.03) gap.push(h + d.toFixed(2)); } if (gap.length) out.handGap = [gap.join(' '), t]; return out; };

  return {
    render(t) {
      const ts = stateT(t); const fq = QS.get('full'); const full = fq != null ? fq === '1' : isFull(ts);
      const [cpos, ctgt, fov] = camAt(t); waterU.time.value = t; waterU.tide.value = 0;
      lightUpdate(ts, cpos, ctgt); S.busy = 1; const d0 = digK(ts), m0 = S0mound(ts); if (S.dig !== d0 || S.mound !== m0) { /* the pit first: the hero stands on it */ propsUpdate(t, ts, full); } heroUpdate(ts); propsUpdate(t, ts, full);
      grade.uniforms.time.value = t; grade.uniforms.film.value = 0; const fl = (a, w, k) => Math.max(0, 1 - Math.abs(ts - a) / w) * k; grade.uniforms.flash.value = fl(T.BOOM, 0.12, 0.2) + fl(6.75, 0.07, 0.15); grade.uniforms.flashCol.value.set(1, 1, 1);
      let shake = 0; if (ts > T.BOOM && ts < T.BOOM + 0.4) shake = 0.1 * (1 - (ts - T.BOOM) / 0.4); if (ts > T.LAND && ts < T.LAND + 0.25) shake = 0.05 * (1 - (ts - T.LAND) / 0.25);
      const [cp0, ct0, fov0] = camAt(t - 1 / 30); cam.up.set(0, 1, 0); cam.position.set(...cpos); cam.position.y += Math.sin(t * 90) * shake; cam.position.x += Math.sin(t * 77) * shake; cam.lookAt(...ctgt); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const a = V3(...ctgt).project(cam), b = V3(...ctgt).project(camPrev); const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08); if (!whipNow(t) || vel.length() < 0.004) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      if (QS.get('hud') !== '0') hud.draw(t, cam, { ts, hero, full, T, GY, PZ, PIT, terrain, HK, HG, DX, DZ, SHX, SHZ, LAND, CUPY, FLOOR, levelY, cupFill, filmY, filmDip, dropAt, itemPos, itemPop, sunBall, boat: boatAt(ts), bucket: bucketAt(ts) });
    },
  };
}
