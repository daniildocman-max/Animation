// «Спасение от лавины» — plasticine story, 9:16, 30 fps. Times = voice-over times (audio/avalanche_voice.mp3).
// Hook (0–3.55): a skier races a giant avalanche toward the camera, panics, falls → freeze «НЕ ПАНИКУЙТЕ!» → VHS rewind.
// Calm ski run → crack at the summit → the flow rushes at you → PAUSE (plan of 4 steps).
// Step 1: traverse aside to a hillock, the flow splits around it. Step 2: «не успели» → engulfed → cutaway under the snow:
// swim up, drop skis/poles/backpack (they sink to the bottom). Step 3: air pocket at the face, the flow stops, spit test
// (up / down). Step 4: phone «112», rescuer on the surface digs you out → «ВЫ ВЫЖИЛИ!».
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
import { makeSoftHighlights, STYLE1_BLOOM } from '../style1.js';
import { AvalancheHUD } from './avalanche_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, makePine, makeSpade, snowMap, snowBump, gh, SLOPE, makeSlope, makeRange, makeHillock, makeSki, makePole, dressSkier, makeBackpack, makePhone, makeRescuerGear,
  makeAvalanche, updateAvalanche, makeFlowBody, updateFlowBody, plasticine } from './avalanche_models.js';

export const DURATION = 44.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = QS.get('st') != null ? +QS.get('st') : null;

// ---------- key times (voice) ----------
export const T = {
  FREEZE: 3.55, REW0: 3.95, REW1: 4.38, CRACK: 6.28, SEE: 6.86, FLOW: 6.95, RUSH: 8.68, PAUSE: 10.06, PLAY: 12.7,
  S1: 12.66, SIDE: 13.34, HILL: 14.74, HIDE: 15.6, S2: 17.78, COVER: 19.5, CUT: 20.05, ROW: 20.64, BOTTOM: 21.66, DROP: 23.3, S3: 26.26,
  POCKET: 27.02, STOP: 30.3, LOST: 31.36, SPIT: 32.12, DIR: 33.2, NOREF: 34.38, S4: 36.3, PHONE: 37.14, DIG: 39.68, OUT: 40.3, END: 44.5,
};
// hook world-time: runs, freezes, rewinds back
const wsOf = (t) => (t < T.FREEZE ? t : t < T.REW0 ? T.FREEZE : lerp(T.FREEZE, 0.35, smoother(seg(t, T.REW0, T.REW1))));
const HX = 9, HZ = 5;              // hillock
const HIDE = { x: HX, z: HZ + 2.95 }; // hero behind it
const EG = { x: -5, z: 43.6 };     // engulf spot (step 2)
const CX = 400;                    // cutaway world origin (x)
const SKI_LIFT = 0.088;            // skis raise the feet
const S = 0.8;                     // hero scale
const SWIM_W = 7.0;                // swim stroke (rad/s)
const HEADL = [0, 0.62];           // skull centre relative to the pivot (measured in init)

// ---------- avalanche state ----------
function avAt(ts) {
  if (ts < T.REW1) { const w = wsOf(ts); return { on: true, zF: -15.0 + 9.3 * w, x0: -24, x1: 12, H: 7.5, depth: 15, t: w * 1.0, hill: null, zTop: -110, th: 3.2, flow: 1.2, scale: 1 }; }
  if (ts < T.FLOW || ts >= T.CUT) return { on: false };
  const tw = ts < T.PAUSE ? ts : ts < T.PLAY ? T.PAUSE : ts - (T.PLAY - T.PAUSE);
  let zF; if (ts < T.PAUSE) { const u = seg(ts, T.FLOW, T.PAUSE); zF = -100 + 62 * (0.45 * u + 0.55 * u * u); } else if (ts < T.PLAY) zF = -38; else zF = -38 + 12 * (ts - T.PLAY);
  let H = lerp(3, 13, smooth(seg(ts, T.FLOW, 8.2))); if (ts > 14.8 && ts < T.S2 + 0.2) H = lerp(13, 6.5, smooth(seg(ts, 14.8, 15.4))); if (ts >= T.S2 + 0.2) H = 12;
  return { on: true, zF, x0: -17, x1: 17, H, depth: 15, t: tw, hill: { x: HX, z: HZ, r: 3.3, top: 99 }, zTop: -112, th: lerp(0.6, 3.0, smooth(seg(ts, T.FLOW, 8.0))), flow: ts >= T.PAUSE && ts < T.PLAY ? 0 : 1.2, scale: lerp(0.35, 1, smooth(seg(ts, T.FLOW, 7.8))), grow: smooth(seg(ts, T.FLOW - 0.05, T.FLOW + 0.5)) };
}

// ---------- hero on the slope ----------
function heroSlope(ts) {
  // returns { x, z, h (heading), c (crouch 0..1), fallen 0..1 }
  if (ts < T.REW1) { const w = wsOf(ts); const zA = -4 + 7.5 * Math.min(w, 3.15); const dz = w > 3.15 ? 4 * (w - 3.15) - 3 * (w - 3.15) ** 2 : 0;
    return { x: -6 + Math.sin(w * 2.1) * 0.6, z: zA + dz, h: Math.cos(w * 2.1) * 0.12, c: 0.62, fall: smooth(seg(w, 3.15, 3.75)), w }; }
  if (ts < T.PAUSE) { const t0 = T.REW1; let z = ts < 8.8 ? -26 + 5.2 * (ts - t0) : -26 + 5.2 * (8.8 - t0) + 4.16 * easeOut(seg(ts, 8.8, 9.6));
    const amp = 3.2 * (1 - smooth(seg(ts, 7.2, 8.9))); const x = amp * Math.sin((ts - t0) * 1.7); const dx = 3.2 * 1.7 * Math.cos((ts - t0) * 1.7) * (1 - smooth(seg(ts, 7.2, 8.9)));
    let h = Math.atan2(dx, ts < 8.8 ? 5.2 : 4.16 * 3 * (1 - seg(ts, 8.8, 9.6)) ** 2 + 0.01); if (ts > 8.9) h = lerp(h, Math.PI * 0.95, smooth(seg(ts, 8.95, 9.7)));
    return { x, z, h, c: ts < 6.9 ? 0.35 + 0.1 * Math.sin(ts * 3.4) : lerp(0.35, 0.55, smooth(seg(ts, 6.9, 7.3))) }; }
  const P0 = { x: 0, z: -26 + 5.2 * (8.8 - T.REW1) + 4.16 };
  if (ts < T.SIDE) { const h = ts < T.PLAY ? lerp(Math.PI * 0.95, Math.PI * 2 - 0.15, smooth(seg(ts, T.PAUSE + 0.15, T.PAUSE + 0.75))) : lerp(Math.PI * 2 - 0.15, Math.PI * 2 + 0.94, smooth(seg(ts, T.PLAY, T.SIDE))); return { ...P0, h, c: 0.4 }; }
  if (ts < T.HIDE) { const u = smooth(seg(ts, T.SIDE, T.HIDE - 0.1)); const C = { x: 4.6, z: 10.4 }; const b = (a, c, e) => (1 - u) * (1 - u) * a + 2 * u * (1 - u) * c + u * u * e;
    const dx = 2 * (1 - u) * (C.x - P0.x) + 2 * u * (HIDE.x - C.x), dz = 2 * (1 - u) * (C.z - P0.z) + 2 * u * (HIDE.z - C.z); let h = Math.atan2(dx, dz); h = lerp(h, Math.PI, smooth(seg(ts, 15.1, T.HIDE)));
    return { x: b(P0.x, C.x, HIDE.x), z: b(P0.z, C.z, HIDE.z), h, c: 0.55 }; }
  if (ts < T.S2 + 0.12) return { x: HIDE.x, z: HIDE.z, h: Math.PI, c: 1.0, hide: true };
  return { x: EG.x, z: EG.z, h: ts < 18.9 ? 0.2 : lerp(0.2, Math.PI * 0.9, smooth(seg(ts, 18.9, 19.3))), c: 0.25 };
}
// hero in the cutaway (local x, y; rz roll)
function heroCut(ts) {
  if (ts < T.ROW) { const u = ts - T.CUT; return { x: 0.6 + u * 0.3, y: -3.1 - 0.15 * u, rz: -u * 7 }; }
  const rz0 = -(T.ROW - T.CUT) * 7;
  const ph = (ts - T.ROW) * SWIM_W; const sw = smooth(seg(ts, T.ROW, T.ROW + 0.5)); const surge = 0.035 * Math.sin(2 * ph - 0.6) * sw, roll = 0.09 * Math.sin(ph) * sw;
  if (ts < T.DROP) { const u = ts - T.ROW; return { x: 0.78 - u * 0.07, y: -3.19 + 0.25 * u + surge, rz: lerp(rz0, 0, sw) + roll, ph }; }
  if (ts < T.S3) return { x: 0.6, y: -2.525 + 0.55 * smooth(seg(ts, T.DROP, 25.9)) + surge, rz: roll, ph };
  const a = lerp(0.09 * Math.sin((T.S3 - T.ROW) * SWIM_W), Math.PI - 0.3, smooth(seg(ts, 26.3, 26.95)));
  const up = smooth(seg(ts, 39.95, T.OUT));
  const upr = smooth(seg(ts, 39.55, 40.0)); return { x: 0.6, y: lerp(-1.975, -0.3, up), rz: lerp(a + (ts < T.STOP ? Math.sin(ts * 2.2) * 0.04 * seg(ts, 27, 28) : 0), 0, upr) };
}
const flowPos = (ts) => { // section texture scroll (metres)
  if (ts < T.CUT) return 0; const e = Math.min(ts, T.STOP + 0.4); const slow = ts > T.STOP - 0.3 ? 1 : 0; let p = (e - T.CUT) * 2.2; if (slow) { const u = seg(e, T.STOP - 0.3, T.STOP + 0.4); p = (T.STOP - 0.3 - T.CUT) * 2.2 + 2.2 * 0.7 * (u - u * u * 0.5); } return p; };

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.14 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, mono: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, mono; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat * (1.0 - mono)); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: shots [t0, fn(t) -> [pos, target, fov, roll], transition] ----------
const SH = [];
const shot = (t0, fn, tr = 'whip', dur = 0.4) => SH.push({ t0, fn, tr, dur });
const HP = (t) => { const h = heroSlope(t); return [h.x, gh(h.x, h.z) + 0.9, h.z]; };
const add3 = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
// hero-centred framing: camera = hero + off, target = on the camera→hero line beyond the hero, lifted by up
const aim = (hp, off, up, k = 2.5) => { const c = add3(hp, off); return [c, [hp[0] - off[0] * k, hp[1] - off[1] * k + up, hp[2] - off[2] * k]]; };
function hookCam(t) { const hp = HP(t); const push = smooth(seg(t, 2.6, T.FREEZE)) * (t < T.REW0 ? 1 : 1 - smooth(seg(t, T.REW0, T.REW1)));
  const [c, g] = aim(hp, [1.3 - push * 0.8, 0.1 + push * 0.15, 3.9 - push * 0.4], 5.6 - push * 3.4); return [c, g, 64 - push * 4, 0]; }
shot(0, hookCam, 'cut');
shot(T.REW1, (t) => { const hp = HP(t); const u = seg(t, T.REW1, 6.1); return [add3(hp, [3.0 - u * 0.8, 1.1, 3.6]), add3(hp, [0, 0.35, 0]), 42, 0]; }, 'cut');
shot(6.05, (t) => { const hp = HP(t); return [add3(hp, [0.45, 0.35, 2.7]), add3(hp, [0, 0.3, 0]), 42, 0]; }, 'whip', 0.35);
shot(6.85, (t) => { const u = seg(t, 6.85, 8.65); return [[13 - u * 2, gh(13, -48) + 8 - u * 1.5, -48 + u * 4], [0, gh(0, -88) + 6, -88 + u * 6], 50, 0]; }, 'whip', 0.35);
shot(8.66, (t) => { const hp = HP(t); const k = smooth(seg(t, T.PAUSE, T.PAUSE + 1.2)); const [c, g] = aim(hp, [0.35, lerp(0.75, 0.6, k), lerp(4.0, 3.8, k)], lerp(5.5, 1.6, k), 3); return [c, g, lerp(54, 46, k), 0]; }, 'whip', 0.35);
shot(T.PLAY + 0.05, (t) => { const hp = HP(t); const c = [HX + 2.2, gh(HX + 2, HZ + 8) + 3.0, HZ + 8.5]; return [c, [hp[0], hp[1] + 0.2, hp[2]], 46, 0]; }, 'whip', 0.45);
shot(T.HIDE - 0.25, (t) => { const u = smooth(seg(t, 15.9, 16.6)) * (1 - smooth(seg(t, 17.1, 17.6))); const hp = [HIDE.x, gh(HIDE.x, HIDE.z) + 0.6, HIDE.z]; const [c, g] = aim(hp, [lerp(1.0, 0.5, u), lerp(2.6, 9.5, u), lerp(4.6, 12.5, u)], lerp(0.8, 2.5, u), 1.5); return [c, g, lerp(46, 56, u), 0]; }, 'whip', 0.4);
shot(T.S2 + 0.1, (t) => { const hp = [EG.x, gh(EG.x, EG.z) + 0.9, EG.z]; const u = seg(t, T.S2, T.COVER); const [c, g] = aim(hp, [0.55, 0.45, 4.6 - u * 0.6], 3.0 + u, 2.5); return [c, g, 58, 0]; }, 'whip', 0.4);
// cutaway: medium / close-ups
const cutHead = (ts) => { const h = heroCut(ts); const c = Math.cos(h.rz), s = Math.sin(h.rz); return [h.x + HEADL[0] * c - HEADL[1] * s, h.y + HEADL[0] * s + HEADL[1] * c]; };
// subject-centred cutaway framing: point between the body centre (w=0) and the head (w=1), camera straight in front
const cutC = (ts, w = 0) => { const h = heroCut(ts); const [x, y] = cutHead(ts); return [CX + lerp(h.x, x, w), lerp(h.y, y, w)]; };
const front = (p, d, dx = 0.12, dy = 0.08, fov = 44, roll = 0) => [[p[0] + dx, p[1] + dy, -0.45 + d], [p[0], p[1], -0.45], fov, roll];
shot(T.CUT, (t) => { const u = smooth(seg(t, T.CUT, T.ROW + 0.8)); return front(cutC(t, 0.1), lerp(4.6, 5.1, u), 0.25, 0.2, 44, Math.sin(t * 5) * 0.06 * (1 - u)); }, 'cut');
shot(T.BOTTOM - 0.15, (t) => { const u = smooth(seg(t, T.BOTTOM - 0.15, 22.4)); const p = cutC(t); return front([p[0], p[1] - 0.5 * u], lerp(5.1, 6.9, u), 0.12, 0.1, 46); }, 'whip', 0.35);
shot(T.DROP - 0.3, (t) => { const p = cutC(t); return front([p[0], p[1] - 0.4], 6.9, 0.12, 0.1, 48); }, 'whip', 0.4);
shot(T.S3 - 0.1, (t) => front(cutC(t, 0.1), 4.5), 'whip', 0.4);
shot(T.POCKET + 0.1, (t) => { const u = seg(t, T.POCKET, T.STOP); return front(cutC(t, 0.6), 3.4 - u * 0.3, 0.1, 0.05, 42); }, 'whip', 0.4);
shot(T.STOP - 0.05, (t) => front(cutC(t, 0.15), 4.3), 'whip', 0.35);
shot(T.SPIT - 0.5, (t) => front(cutC(t, 0.8), 2.7, 0.06, 0.03, 42), 'whip', 0.35);
shot(T.NOREF, (t) => { const u = seg(t, T.NOREF, T.S4); return front(cutC(t, 0.15), 4.1, 0.06, 0.05, 44, Math.sin(u * Math.PI * 2.2) * 0.42 * Math.sin(u * Math.PI)); }, 'whip', 0.35);
shot(T.S4, (t) => { const u = smooth(seg(t, 37.3, 38.7)); const p = cutC(t, 0.2); return front([lerp(p[0], CX + 0.85, u), lerp(p[1], -0.85, u)], lerp(4.3, 6.4, u), 0.06, 0.05, 46); }, 'whip', 0.4);
shot(T.DIG - 0.1, (t) => { const u = smooth(seg(t, T.DIG, 41.5)), v = smooth(seg(t, 41.5, T.END)); return [[CX + 1.05, lerp(-0.65, 1.35, u) + v * 0.5, lerp(5.15, 4.75, u) + v * 1.6], [CX + 1.0, lerp(-0.7, 0.95, u) + v * 0.1, -0.6], 46, 0]; }, 'whip', 0.4);
function camAt(t) {
  let i = 0; while (i + 1 < SH.length && t >= SH[i + 1].t0) i++;
  const s = SH[i]; const c = s.fn(t);
  if (i > 0 && s.tr === 'whip' && t < s.t0 + s.dur) { const p = SH[i - 1].fn(t); const u = seg(t, s.t0, s.t0 + s.dur); const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    return [p[0].map((v, j) => lerp(v, c[0][j], k)), p[1].map((v, j) => lerp(v, c[1][j], k)), lerp(p[2], c[2], k), lerp(p[3], c[3], k), true]; }
  return [...c, false];
}
const BEATS = [0.05, T.FREEZE, T.CRACK, T.RUSH, T.PAUSE, T.S1, T.HILL, T.S2, T.COVER, T.CUT, T.DROP, T.S3, T.STOP, T.SPIT, T.S4, T.DIG, T.OUT];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xdde9f6, 90, 520);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.1, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- materials ----------
  const sMap = snowMap(), sBump = snowBump();
  const snowGM = new THREE.MeshStandardMaterial({ map: sMap, bumpMap: sBump, bumpScale: 1.4, vertexColors: true, roughness: 0.85 });
  const snowM = new THREE.MeshStandardMaterial({ map: sMap, bumpMap: sBump, bumpScale: 1.6, roughness: 0.85, color: 0xf8fbff });
  const clayB = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? 60 : 200},${r() > 0.5 ? 60 : 200},${r() > 0.5 ? 60 : 200},0.4)`); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(60,60,60,0.3)'; g.lineWidth = 3; g.beginPath(); const x = r() * w, y = r() * h; g.arc(x, y, 10 + r() * 30, r() * 6, r() * 6 + 2); g.stroke(); } }, [1, 1], false);
  const avM = new THREE.MeshStandardMaterial({ color: 0xe4ecf8, map: sMap, bumpMap: clayB, bumpScale: 3.5, roughness: 0.7 });
  const flowMap = sMap.clone(); flowMap.needsUpdate = true; flowMap.wrapS = flowMap.wrapT = THREE.RepeatWrapping;
  const flowM = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, map: flowMap, bumpMap: clayB, bumpScale: 2.0, roughness: 0.8 });

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3f8ee8) }, hor: { value: new THREE.Color(0xdcebfa) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.5+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.52,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x6a7aa8, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.28; }
  const sun = new THREE.DirectionalLight(0xfff2de, 2.3); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5); fill.position.set(6, 3, 20); scene.add(fill);
  const SUN_DIR = V3(-0.42, 0.75, 0.5).normalize();

  // merge static meshes by material (SwiftShader is draw-call bound)
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || Array.isArray(o.material) || !o.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; root.add(m); } };

  // ---------- slope world ----------
  const SLOPEW = new THREE.Group(); scene.add(SLOPEW);
  SLOPEW.add(makeSlope(snowGM));
  { const rg = makeRange(3); SLOPEW.add(rg); }
  const PINES = new THREE.Group(); SLOPEW.add(PINES);
  { const r = rng(12); for (let i = 0; i < 90; i++) { const side = i % 2 ? 1 : -1; const x = side * (21 + r() * 40), z = -130 + r() * 190; const h = 5 + r() * 4; const p = makePine(h, 100 + i); p.position.set(x, gh(x, z) - 0.2, z); p.rotation.y = r() * 6; PINES.add(p); }
    // a few lonely pines near the run (not in the flow path of the shots)
    for (const [x, z, h] of [[-19, -8, 6], [-21, 12, 7], [20, 18, 6.5], [23, -20, 6], [-24, 30, 6.5], [19, 46, 7]]) { const p = makePine(h, 300 + x); p.position.set(x, gh(x, z) - 0.2, z); PINES.add(p); }
    mergeStatic(PINES); }
  // snow drifts
  { const r = rng(4); const dG = new THREE.Group(); for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 70, z = -120 + r() * 180; if (Math.abs(x) < 18) continue; const d = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), snowM); d.position.set(x, gh(x, z) - 0.25, z); d.scale.set(2 + r() * 3, 0.5 + r() * 0.5, 1.5 + r() * 2); dG.add(d); } SLOPEW.add(dG); mergeStatic(dG); }
  const hill = makeHillock(snowM); hill.position.set(HX, gh(HX, HZ), HZ); SLOPEW.add(hill);
  // summit crack + slab
  const crack = new THREE.Group(); { const pts = []; for (let i = 0; i <= 40; i++) { const x = -20 + i, z = -100 + Math.sin(i * 1.7) * 0.6 + (i % 2 ? 0.4 : -0.3); pts.push(V3(x, gh(x, z) + 0.06, z)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.28, 5), sm(0x2a3a5a, { roughness: 0.9 })); crack.add(tube); } SLOPEW.add(crack);
  // ski tracks behind the hero (calm run) — a ribbon strip
  const trackGeo = new THREE.BufferGeometry(); const TRN = 120; trackGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRN * 2 * 2 * 3), 3)); { const idx = []; for (let s = 0; s < 2; s++) for (let i = 0; i < TRN - 1; i++) { const a = s * TRN * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } trackGeo.setIndex(idx); }
  const track = new THREE.Mesh(trackGeo, new THREE.MeshStandardMaterial({ color: 0xc4d4ea, roughness: 0.9, side: THREE.DoubleSide })); track.frustumCulled = false; track.receiveShadow = true; SLOPEW.add(track);

  // avalanche
  const aval = makeAvalanche(avM, 240); SLOPEW.add(aval);
  const body = makeFlowBody(flowM); SLOPEW.add(body);
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.65)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const mkPuff = () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const puffs = []; for (let i = 0; i < 90; i++) puffs.push(mkPuff());
  // white-out card in front of the camera
  const whiteCard = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })); whiteCard.position.z = -0.5; whiteCard.renderOrder = 999; cam.add(whiteCard);

  // ---------- cutaway world (under the avalanche) ----------
  const CUTW = new THREE.Group(); scene.add(CUTW);
  const CAV = { e: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, a: { value: new THREE.Vector4() }, pe: { value: new THREE.Vector4() }, pa: { value: 0 } };
  const cavGLSL = `uniform vec4 cavE[4]; uniform vec4 cavA; uniform vec4 pocE; uniform float pocA;
    float ellD(vec2 p, vec4 e, float a){ if (e.z < 0.001) return 1e3; vec2 d = p - e.xy; float c = cos(a), s = sin(a); d = vec2(c*d.x + s*d.y, -s*d.x + c*d.y); return (length(d / e.zw) - 1.0) * min(e.z, e.w); }
    float cavD(vec2 p){ return min(min(ellD(p, cavE[0], cavA.x), ellD(p, cavE[1], cavA.y)), min(ellD(p, cavE[2], cavA.z), ellD(p, cavE[3], cavA.w))); }`;
  const secTex = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#f2f6fd'; g.fillRect(0, 0, w, h); const r = rng(23);
    for (let k = 0; k < 9; k++) { const y0 = (k + 0.5) * h / 9; g.strokeStyle = k % 2 ? 'rgba(150,180,225,0.55)' : 'rgba(190,210,240,0.6)'; g.lineWidth = 5 + r() * 6; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.012 * Math.PI + k) * 14 + Math.sin(x * 0.04 * Math.PI + k * 2) * 5); g.stroke(); }
    for (let i = 0; i < 55; i++) { const x = r() * w, y = r() * h, rr = 14 + r() * 34; g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(215,228,248,0.9)'; g.beginPath(); g.ellipse(x, y, rr * 1.3, rr, r() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(140,165,210,0.6)'; g.lineWidth = 3; g.stroke(); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.7)' : 'rgba(150,175,215,0.35)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } }, [1, 1]);
  secTex.wrapS = secTex.wrapT = THREE.RepeatWrapping;
  const SECU = { flow: { value: 0 }, hard: { value: 0 } };
  const patchSec = (mat, back) => { mat.onBeforeCompile = (sh) => { sh.uniforms.cavE = CAV.e; sh.uniforms.cavA = CAV.a; sh.uniforms.pocE = CAV.pe; sh.uniforms.pocA = CAV.pa; sh.uniforms.flow = SECU.flow; sh.uniforms.hard = SECU.hard;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float flow, hard;\n' + cavGLSL)
      .replace('void main() {', back ? 'void main() {\n if (vWP.y > 0.0) discard; float pd = ellD(vWP.xy, pocE, pocA);' : 'void main() {\n float pd = ellD(vWP.xy, pocE, pocA); if (pd < 0.0) discard; float xr = smoothstep(0.0, -0.26, cavD(vWP.xy));')
      .replace('#include <map_fragment>', `vec4 sc = texture2D(map, vec2(vWP.x - flow, vWP.y) / 3.2); diffuseColor *= sc;
        diffuseColor.rgb *= mix(vec3(0.58, 0.68, 0.9), vec3(1.0), smoothstep(-5.0, 0.0, vWP.y)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.92, 1.04), hard);
        ${back ? 'diffuseColor.rgb *= (pd < 0.0 ? mix(0.5, 0.95, smoothstep(0.0, 0.3, -pd)) : 0.78) * vec3(0.82, 0.89, 1.0);'
               : 'diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 0.09, pd)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.91, 1.0), xr * 0.35); diffuseColor.a = mix(1.0, 0.3, xr);'}`); }; mat.customProgramCacheKey = () => 'sec' + (back ? 1 : 0); };
  const secM = new THREE.MeshStandardMaterial({ map: secTex, roughness: 0.85, bumpMap: sBump, bumpScale: 1.0, transparent: true }); patchSec(secM, false);
  const backM = new THREE.MeshStandardMaterial({ map: secTex, roughness: 0.9 }); patchSec(backM, true);
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(90, 5, 1, 1), secM); f.position.set(CX, -2.5, 0); f.receiveShadow = true; f.userData.aoKeep = true; CUTW.add(f); }
  const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), backM); backPlane.receiveShadow = true; CUTW.add(backPlane);
  // rock/soil under the snow
  { const t = TX.soil(7, '#6a5a4c'); const m = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 2, roughness: 0.95 }); m.map.repeat.set(12, 1);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(90, 5), m); f.position.set(CX, -7.5, 0); CUTW.add(f);
    const r = rng(3); const stM = sm(0x7a7468, { flatShading: true, roughness: 0.9 }); const SG = new THREE.Group(); for (let i = 0; i < 70; i++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + r() * 0.22, 0), stM); st.position.set(CX - 12 + r() * 24, -5.2 - r() * 3.5, 0.02); st.scale.z = 0.35; st.rotation.set(r() * 3, r() * 3, 0); SG.add(st); }
    // jagged border line
    const pts = []; for (let i = 0; i <= 120; i++) { const x = CX - 30 + i * 0.5; pts.push(V3(x, -5.0 + Math.sin(i * 0.9) * 0.08 + Math.sin(i * 0.31) * 0.12, 0.01)); } const ln = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.05, 4), sm(0x4a3a2c)); ln.scale.z = 0.3; SG.add(ln); CUTW.add(SG); mergeStatic(SG); }
  // snow top surface + debris lumps + pines + peaks
  { const g = new THREE.PlaneGeometry(140, 90, 70, 45); g.rotateX(-Math.PI / 2); g.translate(CX, 0, -45); const p = g.attributes.position, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const far = clamp(-z / 6); p.setY(i, (Math.sin(x * 0.7) * Math.sin(z * 0.5) * 0.12 + Math.sin(x * 0.17 + z * 0.11) * 0.5 * far) * clamp(-z * 2)); uv.setXY(i, x / 6, z / 6); cols.set([1, 1, 1], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, snowGM); m.receiveShadow = true; CUTW.add(m);
    const r = rng(8); const LG = new THREE.Group(); for (let i = 0; i < 60; i++) { const x = CX - 20 + r() * 40, z = -1.6 - r() * 22; const d = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), avM); d.position.set(x, -0.1, z); d.scale.setScalar(0.25 + r() * 0.55); d.scale.y *= 0.7; d.castShadow = true; LG.add(d); }
    for (let i = 0; i < 26; i++) { const x = CX - 30 + r() * 60, z = -14 - r() * 40; const pn = makePine(5 + r() * 4, 500 + i); pn.position.set(x, 0, z); LG.add(pn); }
    CUTW.add(LG); mergeStatic(LG);
    const rg = makeRange(5); rg.position.set(CX, -55, 80); CUTW.add(rg); }
  // dug hole on the surface (ending)
  const hole = new THREE.Group(); { const d = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), sm(0x7a98c8, { roughness: 1 })); d.rotation.x = -Math.PI / 2; d.position.y = 0.02; d.scale.set(1, 0.75, 1); hole.add(d);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 2), avM); b.position.set(Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.48); b.scale.y = 0.6; hole.add(b); } shadowAll(hole); } hole.position.set(CX + 0.6, 0, -0.75); CUTW.add(hole);
  // snow clods drifting on the section face
  const clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), avM, 70); clods.frustumCulled = false; CUTW.add(clods);
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 1), avM, 60); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#e8452a', pants: '#24345e', shoes: '#ffd21f', sole: '#2a2a2a', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#ffffff' });
  const pivot = new THREE.Group(); pivot.add(hero.group); hero.group.scale.setScalar(S); hero.group.position.y = -0.98 * S; scene.add(pivot);
  dressSkier(hero);
  { hero.pose({}); pivot.updateMatrixWorld(true); const hw = hero.skull.getWorldPosition(V3()); HEADL[0] = hw.x; HEADL[1] = hw.y; }
  const pack = makeBackpack(); pack.position.set(0, 0.36, -0.27); hero.spine.add(pack);
  const skis = [0, 1].map((i) => { const s = makeSki(); hero.feet[i].add(s); s.position.set(0, -0.125, 0.0); return s; });
  const poles = [0, 1].map((i) => { const p = makePole(); hero.hands[i].add(p); p.position.set(0, -0.04, 0.0); return p; });
  const scrC = document.createElement('canvas'); scrC.width = 128; scrC.height = 256; const scrT = new THREE.CanvasTexture(scrC); scrT.colorSpace = THREE.SRGBColorSpace;
  const phone = makePhone(scrT); hero.hands[1].add(phone); phone.position.set(0, -0.1, 0.06); phone.rotation.set(-1.2, 0, 0);
  // falling gear in the cutaway (world copies)
  const fSkis = new THREE.Group(); [-0.08, 0.08].forEach((x, i) => { const s = makeSki(); s.rotation.x = Math.PI / 2; s.position.set(x, 0, 0); s.rotation.z = i ? 0.05 : -0.05; fSkis.add(s); }); fSkis.scale.setScalar(S); CUTW.add(fSkis);
  const fPoles = new THREE.Group(); [-0.06, 0.06].forEach((x) => { const p = makePole(); p.position.set(x, 0.55, 0); fPoles.add(p); }); fPoles.scale.setScalar(S); CUTW.add(fPoles);
  const fPack = makeBackpack(); fPack.scale.setScalar(S); CUTW.add(fPack);
  // rescuer
  const resc = new Char3D({ smooth: true, coat: '#ff7a1a', pants: '#2a3a5a', shoes: '#3a2a1a', sole: '#1a1a1a', coatLen: 0, hair: '#2a1a10', skin: '#e8b48a', mustache: '#3a2414', cuff: '#2a3a5a' });
  resc.group.scale.setScalar(S); scene.add(resc.group); makeRescuerGear(resc);
  const shovel = makeSpade(); shovel.scale.setScalar(1.7); resc.hands[0].add(shovel); shovel.rotation.set(Math.PI / 2, 0, 0); shovel.position.set(0, -0.045, -0.02);
  plasticine([hero, resc]);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0x9ad8ff, roughness: 0.05, transmission: 0.0, clearcoat: 1, emissive: 0x2a5a8a, emissiveIntensity: 0.4 })); scene.add(drop);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / Hh) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
      bool ok(vec4 c) { return c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; }
      void main() { vec4 c = texture2D(tDiffuse, vUv);
        if (!ok(c)) { vec4 s = vec4(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * px; vec4 q = texture2D(tDiffuse, vUv + o); if (ok(q)) { s += q; n += 1.0; } } c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0); }
        gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }` }));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.75; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene || o.userData.aoKeep) return; const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  composer.addPass(makeSoftHighlights());
  const hud = new AvalancheHUD(renderer, W, Hh);
  const tmp = V3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  // ski stance: crouch c (0..1) + slope pitch → legs, feet flat on the skis, hips lowered
  const skiLegs = (c, pitch, spread = 0.03) => { const L0 = 0.55 * c, K = 1.1 * c; const ext = 0.46 * Math.cos(L0) + 0.44 * Math.cos(K - L0); const F = K - L0 - pitch;
    return { legR: [L0, spread], legL: [L0, spread], kneeR: K, kneeL: K, footR: F, footL: F, hipY: ext - 0.9, spine: [0.3 * c + 0.05, 0, 0] }; };
  const polePitch = (p) => { const A = [p.armR || [0, 0], p.armL || [0, 0]], E = [p.elbowR ?? 0.15, p.elbowL ?? 0.15]; poles.forEach((pl, i) => { pl.rotation.set(0.75 + A[i][0] + E[i] - (p.spine ? p.spine[0] : 0), 0, 0); }); };
  const placeSlope = (h, hipY = 0, lift = SKI_LIFT) => { pivot.position.set(h.x, gh(h.x, h.z) + 0.98 * S + hipY * S + lift, h.z); pivot.rotation.set(0, h.h, 0); };

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let blinkOK = true; pivot.visible = true;
    skis.forEach((s) => (s.visible = ts < T.DROP)); poles.forEach((s) => (s.visible = ts < T.DROP + 0.2)); pack.visible = ts < 24.3; phone.visible = false;
    if (ts < T.CUT) {
      const h = heroSlope(ts); const pitch = Math.atan(SLOPE * Math.cos(h.h));
      if (ts < T.REW1) { // hook: racing the avalanche, panics, falls
        const w = h.w; const legs = skiLegs(0.8, pitch); p = { ...legs, armR: [0.8, 0.15, 0], armL: [0.8, 0.15, 0], elbowR: 0.9, elbowL: 0.9, head: [-0.25, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false;
        if (w > 0.9 && w < 1.9) { const k = Math.sin(seg(w, 0.9, 1.9) * Math.PI); p.head = [-0.1, 1.3 * k, 0]; p.spine = [legs.spine[0], 0.45 * k, 0]; }
        if (w > 2.7) { const fl = Math.sin(w * 22); p = { ...legs, armR: [2.6 + fl * 0.4, 0.6, 0], armL: [2.6 - fl * 0.4, 0.6, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.3, Math.sin(w * 9) * 0.4, 0], spine: [0.1, 0, Math.sin(w * 11) * 0.08] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; }
        placeSlope(h, p.hipY);
        if (h.fall > 0) { const k = h.fall; pivot.rotation.set(0, h.h, 0); pivot.rotateZ(1.2 * k); pivot.rotateX(0.25 * k); pivot.position.y -= 0.45 * k; p.armR = [lerp(p.armR[0], 2.9, k), 0.3, 0]; p.armL = [lerp(p.armL[0], 2.9, k), 0.3, 0]; p.head = [-0.5 * k, 0, 0]; skis[1].rotation.z = 0.4 * k; }
        else skis[1].rotation.z = 0;
      } else if (ts < T.PAUSE) { // calm run → sees the avalanche
        const legs = skiLegs(h.c, pitch); const lean = ts < 7.2 ? Math.sin((ts - T.REW1) * 1.7) * 0.18 : 0;
        p = { ...legs, armR: [0.6, 0.25, 0], armL: [0.6, 0.25, 0], elbowR: 0.8, elbowL: 0.8, spine: [legs.spine[0], 0, -lean] }; f = { eyes: 'happy', mouth: 'grin', brow: null };
        if (ts < 6.2) { const pl = Math.max(0, Math.sin((ts - T.REW1) * 3.4)); p.armR = [0.6 + pl * 0.5, 0.25, 0]; p.armL = [0.6 + (1 - pl) * 0.5, 0.25, 0]; }
        if (ts > T.CRACK) { f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
        if (ts > T.SEE - 0.1 && ts < 7.6) { const k = smooth(seg(ts, T.SEE - 0.1, T.SEE + 0.2)) * (1 - smooth(seg(ts, 7.35, 7.6))); p.head = [-0.15, 1.35 * k, 0]; p.spine = [legs.spine[0], 0.5 * k, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
        if (ts > 7.6) { f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false; p.armR = [0.9, 0.3, 0]; p.armL = [0.9, 0.3, 0]; }
        if (ts > 9.0) { const legs2 = skiLegs(0.3, pitch); p = { ...legs2, armR: [0.4, 0.5, 0], elbowR: 0.6, armL: [0.4, 0.5, 0], elbowL: 0.6, head: [0.0, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
        placeSlope(h, p.hipY);
      } else if (ts < T.HIDE) { // pause: turns to the viewer, finger up → traverse to the hillock
        const legs = skiLegs(h.c, pitch); p = { ...legs, armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], elbowR: 0.6, elbowL: 0.6 }; f = { eyes: 'open', mouth: 'smile', brow: 'flat' };
        if (ts > T.PAUSE + 0.6 && ts < T.PLAY) { const k = smooth(seg(ts, T.PAUSE + 0.6, T.PAUSE + 0.9)) * (1 - smooth(seg(ts, T.PLAY - 0.25, T.PLAY))); p.armR = [lerp(0.4, 2.55, k), 0.25, 0]; p.elbowR = lerp(0.6, 1.0, k); p.head = [0, 0, 0.12 * k]; f = { eyes: 'open', mouth: Math.sin(ts * 14) > 0 && ts < 12.0 ? 'open' : 'smile', brow: 'flat' }; }
        if (ts > T.PLAY) { p.armR = [0.8, 0.2, 0]; p.armL = [0.8, 0.2, 0]; p.elbowR = 0.9; p.elbowL = 0.9; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; if (ts > T.SIDE) { const pl = Math.max(0, Math.sin(ts * 7)); p.armR[0] += pl * 0.5; p.armL[0] += (1 - pl) * 0.5; } }
        placeSlope(h, p.hipY);
      } else if (h.hide) { // crouched behind the hillock, arms over the head
        const legs = skiLegs(1.0, -Math.atan(SLOPE)); p = { ...legs, spine: [0.85, 0, 0], armR: [2.3, 0.35, 0], armL: [2.3, 0.35, 0], elbowR: 2.0, elbowL: 2.0, head: [0.8, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; blinkOK = false;
        if (ts > 17.25) { const k = smooth(seg(ts, 17.25, 17.6)); p.spine = [lerp(0.85, 0.15, k), -0.6 * k, 0]; p.head = [lerp(0.8, 0, k), -0.7 * k, 0]; p.armR = [lerp(2.3, 2.9, k), 0.35, 0]; p.elbowR = lerp(2.0, 0.3, k); p.armL = [lerp(2.3, 0.3, k), 0.35, 0]; p.elbowL = lerp(2.0, 0.4, k); f = { eyes: 'happy', mouth: 'grin' }; }
        placeSlope(h, p.hipY);
      } else { // engulf spot: stands, looks back, gets covered
        const legs = skiLegs(0.25, pitch); p = { ...legs, armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' };
        if (ts > 19.0) { p = { ...legs, armR: [2.4, 0.5, 0], armL: [2.4, 0.5, 0], elbowR: 1.2, elbowL: 1.2, head: [-0.3, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
        placeSlope(h, p.hipY);
      }
      polePitch(p);
    } else { // ---- cutaway ----
      const c = heroCut(ts); pivot.position.set(CX + c.x, c.y, -0.45); pivot.rotation.set(0, 0, c.rz);
      p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' };
      if (ts < T.ROW) { const fl = ts * 13; p = { armR: [0.3, 1.5 + Math.sin(fl) * 0.8, 0], armL: [0.3, 1.5 - Math.sin(fl) * 0.8, 0], elbowR: 0.6, elbowL: 0.6, legR: [0.05, 0.3 + Math.sin(fl) * 0.25], legL: [0.05, 0.3 - Math.sin(fl) * 0.25], kneeR: 0.6, kneeL: 0.4 }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; blinkOK = false; }
      else if (ts < T.S3) { // crawl-climb upward: arms alternate (reach overhead → pull down along the side), legs kick in the section plane
        const ph = c.ph; const sw = smooth(seg(ts, T.ROW, T.ROW + 0.4));
        const arm = (a) => { const u = ((a / (2 * Math.PI)) % 1 + 1) % 1; if (u < 0.55) { const v = u / 0.55, e = v * v * (3 - 2 * v); return { o: lerp(2.85, 0.3, e), f: 0.12 + 0.2 * Math.sin(v * Math.PI), el: 0.25 + 1.0 * Math.sin(v * Math.PI) }; }
          const v = (u - 0.55) / 0.45, e = v * v * (3 - 2 * v); return { o: lerp(0.3, 2.85, e), f: 0.12 + 0.35 * Math.sin(v * Math.PI), el: 0.25 + 1.5 * Math.sin(v * Math.PI) }; };
        const R = arm(ph), L = arm(ph + Math.PI); const kR = Math.sin(ph * 2), kL = Math.sin(ph * 2 + Math.PI);
        p = { armR: [lerp(0.3, R.f, sw), lerp(1.5, R.o, sw), 0], armL: [lerp(0.3, L.f, sw), lerp(1.5, L.o, sw), 0], elbowR: lerp(0.6, R.el, sw), elbowL: lerp(0.6, L.el, sw),
          legR: [0.12 + 0.18 * kR, 0.16 + 0.08 * kL], legL: [0.12 + 0.18 * kL, 0.16 + 0.08 * kR], kneeR: 0.35 + 0.35 * Math.max(0, kL), kneeL: 0.35 + 0.35 * Math.max(0, kR), footR: 0.3, footL: 0.3,
          spine: [0, 0, -0.12 * Math.sin(ph)], head: [-0.25, 0.3 * Math.sin(ph), 0.08 * Math.sin(ph)] };
        f = { eyes: 'squeeze', mouth: Math.sin(ph * 2) > 0.2 ? 'scream' : 'grin', brow: 'angry' }; blinkOK = false;
        if (ts > T.DROP - 0.2 && ts < 24.6) { // kicks off the skis, lets go of the poles
          const k = Math.sin(seg(ts, T.DROP - 0.2, T.DROP + 0.3) * Math.PI); p.legR = [lerp(p.legR[0], 0.0, k), lerp(p.legR[1], 0.3, k)]; p.legL = [lerp(p.legL[0], 0.0, k), lerp(p.legL[1], 0.3, k)]; p.kneeR = lerp(p.kneeR, 1.0, k); p.kneeL = lerp(p.kneeL, 1.0, k); }
        if (ts > 24.0 && ts < 24.6) { const k = Math.sin(seg(ts, 24.0, 24.6) * Math.PI); p.armR = [lerp(p.armR[0], 0.3, k), lerp(p.armR[1], 1.2, k), 0]; p.armL = [lerp(p.armL[0], 0.3, k), lerp(p.armL[1], 1.2, k), 0]; p.elbowR = lerp(p.elbowR, 0.3, k); p.elbowL = lerp(p.elbowL, 0.3, k); p.spine = [0, 0, 0.2 * k]; }
      } else if (ts < T.STOP) { // tumbled; sweeps an air pocket in front of the face with the left hand
        p = { armR: [0.15, 0.15, 0], armL: [0.2, 0.15, 0], legR: [0.05, 0.05], legL: [0.05, 0.05] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' };
        if (ts > T.POCKET - 0.2) { const ph = (ts - T.POCKET) * 6; const k = smooth(seg(ts, T.POCKET - 0.2, T.POCKET + 0.2)); p.armL = [lerp(0.2, 2.0 + 0.35 * Math.sin(ph), k), lerp(0.15, 0.55 + 0.4 * Math.cos(ph), k), 0]; p.elbowL = lerp(0.15, 1.95, k); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
        if (ts > 29.2) { const ph = Math.sin((ts - 29.2) * 4.4); f = { eyes: ph > 0 ? 'closed' : 'happy', mouth: ph > 0 ? 'o' : 'blow', brow: null }; blinkOK = false; }
      } else { // stopped, packed in
        p = { armR: [0.12, 0.1, 0], armL: [2.0, 0.55, 0], elbowL: 1.95, legR: [0.03, 0.03], legL: [0.03, 0.03] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' };
        if (ts > T.LOST && ts < T.SPIT) { const e = Math.sin(ts * 5); p.head = [0, e * 0.25, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
        if (ts > T.SPIT - 0.05 && ts < T.SPIT + 0.35) { f = { eyes: 'squeeze', mouth: 'blow', brow: 'angry' }; blinkOK = false; }
        if (ts > T.SPIT + 0.35 && ts < T.NOREF) { f = { eyes: 'open', mouth: 'o', brow: 'up' }; if (ts > T.DIR + 0.2) f = { eyes: 'happy', mouth: 'grin' }; }
        if (ts > T.NOREF && ts < T.S4) { f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; blinkOK = false; }
        if (ts > T.S4 && ts < T.OUT) { phone.visible = ts > T.PHONE - 0.2; const k = smooth(seg(ts, T.PHONE - 0.3, T.PHONE + 0.1)); p.armL = [lerp(2.0, 2.15, k), lerp(0.55, 0.2, k), 0]; p.elbowL = lerp(1.95, 2.1, k); f = { eyes: 'open', mouth: ts > 38.4 && Math.sin(ts * 15) > 0 ? 'open' : 'smile', brow: 'flat' }; }
      }
      if (ts >= T.OUT) { // dug out — standing on the surface, cheering
        pivot.rotation.set(0, 0, 0); const k = easeOutBack(seg(ts, T.OUT, T.OUT + 0.35), 2); pivot.position.set(CX + 0.35, lerp(-0.4, 0.98 * S, k), -0.75); pivot.rotation.y = lerp(0, 0.25, k);
        const jump = Math.max(0, Math.sin((ts - T.OUT - 0.5) * 7)) * 0.12 * seg(ts, 40.8, 41.0); pivot.position.y += jump;
        const wv = Math.sin(ts * 6) * 0.15; p = { armR: [0.3, 2.5 + wv, 0], armL: [0.3, 2.5 - wv, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.1, 0, Math.sin(ts * 4) * 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; blinkOK = false; phone.visible = false;
      }
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
  }

  function rescuerUpdate(t, ts) {
    resc.group.visible = ts > 37.4; if (!resc.group.visible) return;
    let p = {}, f = { eyes: 'open', mouth: 'flat', brow: 'flat' }; shovel.visible = true;
    const y = 0; const z = -0.75;
    if (ts < 38.7) { const u = seg(ts, 37.4, 38.7); resc.group.position.set(CX + lerp(5.0, 1.55, u), y, z); resc.group.rotation.set(0, -Math.PI / 2, 0); p = walkPose(ts * 9, 0.5); p.armR = [0.6, 0.2, 0]; p.elbowR = 0.8; f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
    else if (ts < T.DIG) { resc.group.position.set(CX + 1.55, y, z); resc.group.rotation.set(0, -Math.PI / 2 + 0.2, 0); p = { armR: [0.6, 0.2, 0], elbowR: 0.8, head: [0.5, 0, 0], spine: [0.2, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    else if (ts < T.OUT + 0.2) { resc.group.position.set(CX + 1.5, y, z); resc.group.rotation.set(0, -Math.PI / 2 + 0.15, 0); const ph = Math.sin((ts - T.DIG) * 11); p = { spine: [0.45 + ph * 0.12, 0, 0], armR: [1.0 + ph * 0.45, 0.1, 0], elbowR: 0.5, armL: [0.8 + ph * 0.45, -0.1, 0], elbowL: 0.6, kneeR: 0.4, kneeL: 0.4, hipY: -0.08, legR: [0.3, 0.05], legL: [0.4, 0.05] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    else { resc.group.position.set(CX + 1.5, y, z); resc.group.rotation.set(0, -0.6, 0); p = { armR: [0.4, 0.2, 0], elbowR: 0.6, armL: [0.2, 2.5, 0], elbowL: 0.5 + Math.sin(ts * 9) * 0.35 }; f = { eyes: 'happy', mouth: 'grin' }; }
    if (f.eyes === 'open' && blink(t, 1.3)) f = { ...f, eyes: 'closed' };
    resc.pose(p); resc.setFace(f);
  }

  function drawPhone(t) { const g = scrC.getContext('2d'); g.fillStyle = '#1f8a4a'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#fff'; g.font = '800 40px Mont'; g.textAlign = 'center'; g.fillText('112', 64, 90); g.font = '800 18px Mont'; g.fillText('SOS', 64, 130);
    const u = (t * 1.2) % 1; g.strokeStyle = `rgba(255,255,255,${1 - u})`; g.lineWidth = 4; g.beginPath(); g.arc(64, 190, 12 + u * 40, 0, 7); g.stroke(); scrT.needsUpdate = true; }

  return {
    render(t) {
      const ts = DBT ?? t; const inCut = ts >= T.CUT;
      SLOPEW.visible = !inCut; CUTW.visible = inCut; resc.group.visible = false;
      // ---- avalanche ----
      const A = avAt(ts); aval.visible = A.on && !inCut; body.visible = aval.visible;
      if (aval.visible) { updateAvalanche(aval, { ...A, scale: A.scale * (A.grow ?? 1) }); updateFlowBody(body, A); }
      crack.visible = ts > T.CRACK && ts < 8.5 && !inCut; if (crack.visible) { const k = seg(ts, T.CRACK, T.CRACK + 0.35); crack.scale.set(1, 1, 1); crack.children[0].material.opacity = 1; crack.position.set(0, 0, 0); crack.visible = k > 0.02; }
      // ---- characters ----
      heroUpdate(t, ts); rescuerUpdate(t, ts);
      // ski tracks (calm run)
      track.visible = ts >= T.REW1 && ts < T.PAUSE + 3; if (track.visible) { const P = trackGeo.attributes.position; for (let s = 0; s < 2; s++) for (let i = 0; i < TRN; i++) { const tt = Math.max(T.REW1, Math.min(ts, 9.6) - (TRN - 1 - i) * 0.05); const h = heroSlope(tt); const ox = Math.cos(h.h) * (s ? 0.13 : -0.13), oz = -Math.sin(h.h) * (s ? 0.13 : -0.13); for (let e = 0; e < 2; e++) { const w = (e ? 0.05 : -0.05); const x = h.x + ox + Math.cos(h.h) * w, z = h.z + oz - Math.sin(h.h) * w; P.setXYZ(s * TRN * 2 + i * 2 + e, x, gh(x, z) + 0.03, z); } } P.needsUpdate = true; trackGeo.computeVertexNormals(); }
      // ---- cutaway: cavities, flow, falling gear ----
      if (inCut) {
        const c = heroCut(ts); const hx = CX + c.x, hy = c.y; const fp = flowPos(ts); SECU.flow.value = fp; SECU.hard.value = smooth(seg(ts, T.STOP, T.STOP + 0.8));
        const E = CAV.e.value, Aa = CAV.a.value; const k = smooth(seg(ts, T.STOP, T.STOP + 0.5));
        const out = ts >= T.OUT;
        // buried body: x-ray ellipse around the hero (translucent snow), air pocket at the face, shaft when dug out
        E[0].set(hx - Math.sin(c.rz) * 0.18, hy + Math.cos(c.rz) * 0.18, 0.88, 1.3); Aa.x = c.rz; if (out) E[0].set(0, 0, 0, 0);
        const [hdx, hdy] = cutHead(ts); const pk = smooth(seg(ts, T.POCKET, 29.3)); const P = CAV.pe.value; P.set(CX + hdx, hdy, 0.42 * pk, 0.38 * pk); CAV.pa.value = c.rz;
        { const sh = smooth(seg(ts, T.DIG + 0.1, 40.1)); if (sh > 0) { const top = 0.2, bot = hdy - 0.3; P.set(lerp(CX + hdx, CX + 0.6, sh), lerp(hdy, (top + bot) / 2, sh), lerp(0.42, 0.55, sh), lerp(0.38, (top - bot) / 2, sh)); CAV.pa.value = lerp(c.rz, 0, sh); } }
        if (out) P.set(0, 0, 0, 0); E[1].set(0, 0, 0, 0);
        // falling skis / poles / backpack
        const fall = (t0, x0, y0, dur, yEnd) => { const u = seg(ts, t0, t0 + dur); return [x0, lerp(y0, yEnd, easeIn(u) * 0.6 + u * 0.4), u]; };
        const c0 = heroCut(T.DROP); const sx = CX + c0.x + 0.1, sy = c0.y - 0.45;
        fSkis.visible = ts >= T.DROP; if (fSkis.visible) { const [x, y, u] = fall(T.DROP, sx, sy, 1.6, -4.25); fSkis.position.set(x + u * 0.4, y, -0.45); fSkis.rotation.set(0, 0, lerp(0.1, 1.25, smooth(u))); E[2].set(fSkis.position.x, y, 0.42, 0.85); Aa.z = fSkis.rotation.z; } else E[2].set(0, 0, 0, 0);
        fPoles.visible = ts >= T.DROP + 0.2; const pc = heroCut(T.DROP + 0.2); if (fPoles.visible) { const [x, y, u] = fall(T.DROP + 0.2, CX + pc.x - 0.25, pc.y - 0.25, 1.7, -4.4); fPoles.position.set(x - u * 0.5, y - 0.45 * S, -0.45); fPoles.rotation.set(0, 0, lerp(0.2, -1.2, smooth(u))); }
        fPack.visible = ts >= 24.3; const bc = heroCut(24.3); if (fPack.visible) { const [x, y, u] = fall(24.3, CX + bc.x - 0.05, bc.y + 0.1, 1.5, -4.6); fPack.position.set(x - u * 0.9, y, -0.45); fPack.rotation.set(0.3, 0.4, u * 2.4); E[3].set(fPack.position.x, y, 0.34, 0.38); Aa.w = 0; } else E[3].set(0, 0, 0, 0);
        if (fPoles.visible && E[2].z > 0) { /* poles ride inside the skis' channel */ }
        if (fPoles.visible) { const px = fPoles.position.x, py = fPoles.position.y + 0.3; if (E[3].z === 0) { E[3].set(px, py, 0.3, 0.6); Aa.w = fPoles.rotation.z; } }
        backPlane.position.set(hx, hy - 0.5, -0.95); backPlane.scale.set(1, 1.15, 1); backPlane.geometry = backPlane.geometry; if (!backPlane.userData.big) { backPlane.geometry = new THREE.PlaneGeometry(12, 9); backPlane.userData.big = true; }
        // drifting clods on the section face
        { let n = 0; const r = (i) => hash(i * 7.31); for (let i = 0; i < 70; i++) { const span = 14; const x = CX + c.x - 7 + ((r(i) * span + fp * (0.8 + r(i + 3) * 0.4)) % span + span) % span; const y = -0.3 - r(i + 1) * 4.5; const sc = 0.05 + r(i + 2) * 0.1;
            const P = CAV.pe.value, dx = x - P.x, dy = y - P.y; if (P.z > 0.05 && dx * dx + dy * dy < (P.z + 0.15) ** 2) continue; m4.compose(V3(x, y, 0.02), qq.setFromAxisAngle(V3(0, 0, 1), fp * 2 + i), V3(sc, sc * 0.8, sc * 0.35)); clods.setMatrixAt(n++, m4); } clods.count = n; clods.instanceMatrix.needsUpdate = true; }
        backPlane.visible = true;
      }
      // spit drop
      drop.visible = inCut && ts > T.SPIT + 0.12 && ts < T.S4; if (drop.visible) { const c = heroCut(ts); const up = V3(-Math.sin(c.rz), Math.cos(c.rz), 0); const [hdx, hdy] = cutHead(ts); const m0 = V3(CX + hdx, hdy, -0.45 + 0.27).addScaledVector(up, -0.12);
        const u = clamp((ts - T.SPIT - 0.12) / 1.1); drop.position.set(m0.x, m0.y - 0.36 * u * u, m0.z); drop.scale.set(1, 1 + 0.6 * Math.sin(u * Math.PI), 1); }
      if (inCut && ts > T.PHONE - 0.3) drawPhone(t);
      // ---- puffs: ski spray, avalanche powder, crack dust, dig/pop ----
      { let n = 0; const put = (pos, sc, op, col = 0xffffff) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.opacity = op; s.material.color.setHex(col); };
        if (A.on && !inCut) { for (let i = 0; i < 46; i++) { const u = hash(i * 3.7); const x = lerp(A.x0 + 3, A.x1 - 3, u); const ph = (A.t * (0.35 + hash(i) * 0.3) + hash(i * 5)) % 1; const z = A.zF - 1.5 - hash(i * 9) * 7 + ph * 4; const y = gh(x, z) + A.H * (0.55 + 0.6 * hash(i * 2)) * (A.grow ?? 1) + ph * 3; if (A.hill && z > A.hill.z - 2 && Math.abs(x - A.hill.x) < 6) continue; put(V3(x, y, z), (7 + hash(i * 11) * 7) * (A.scale ?? 1), (ts < T.REW1 ? 0.42 : 0.6) * Math.sin(ph * Math.PI) * (A.grow ?? 1), 0xf2f6ff); }
          for (let i = 0; i < 12; i++) { const x = lerp(A.x0 + 4, A.x1 - 4, hash(i * 13.1)); const ph = (A.t * 0.9 + hash(i * 2.3)) % 1; const z = A.zF + 1 + ph * 3; put(V3(x, gh(x, z) + 0.8 + ph * 1.5, z), 3 + ph * 4, 0.5 * (1 - ph) * (A.grow ?? 1)); } }
        if (!inCut && ts < T.S2 + 0.1 && ts > 0) { const h = heroSlope(ts); const moving = (ts < T.FREEZE) || (ts > T.REW1 && ts < 9.6) || (ts > T.SIDE && ts < T.HIDE); if (moving && !(h.fall > 0.3)) for (let i = 0; i < 6; i++) { const ph = ((ts * 3 + i / 6) % 1); put(V3(h.x - Math.sin(h.h) * (0.4 + ph * 1.2) + (hash(i) - 0.5) * 0.5, gh(h.x, h.z) + 0.15 + ph * 0.4, h.z - Math.cos(h.h) * (0.4 + ph * 1.2)), 0.35 + ph * 0.7, 0.75 * (1 - ph)); } }
        if (ts > T.CRACK && ts < 8.2 && !inCut) { for (let i = 0; i < 10; i++) { const u = seg(ts, T.CRACK + i * 0.05, T.CRACK + 1.4); const x = -18 + i * 4; put(V3(x, gh(x, -100) + 1 + u * 4, -100 + u * 2), 4 + u * 8, 0.8 * (1 - u)); } }
        if (inCut && ts > T.DIG && ts < T.OUT + 0.9) { const u = seg(ts, T.OUT - 0.1, T.OUT + 0.9); if (ts > T.OUT - 0.1) for (let i = 0; i < 14; i++) { const a = i * 2.4; put(V3(CX + 0.6 + Math.cos(a) * u * 1.4, 0.3 + Math.abs(Math.sin(a)) * u * 1.6, -0.6 + Math.sin(a * 1.3) * 0.4), 0.6 + u * 1.4, 0.95 * (1 - u)); } }
        if (inCut && ts > T.CUT && ts < T.CUT + 0.4) { /* handled by white card */ }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- chunks: shovel dirt / hook impact ----
      { let n = 0; const setC = (p, r, s) => { if (n >= 60) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)), V3(s, s, s)); chunks.setMatrixAt(n++, m4); };
        if (inCut && ts > T.DIG && ts < T.OUT + 0.6) for (let i = 0; i < 24; i++) { const u = ((ts - T.DIG) * 2.2 + hash(i)) % 1; const v = V3(0.6 + hash(i * 3) * 1.4, 1.4 + hash(i * 5) * 1.6, (hash(i * 7) - 0.5) * 0.8); setC(V3(CX + 0.6 + v.x * u, 0.1 + v.y * u - 4.9 * u * u, -0.6 + v.z * u), i + ts * 3, 1.3); }
        if (!inCut && ts > 3.05 && ts < T.REW1) { const h = heroSlope(ts); const u = seg(wsOf(ts), 3.05, 3.55); for (let i = 0; i < 20; i++) { const a = i * 2.39; setC(V3(h.x + Math.cos(a) * u * 1.4, gh(h.x, h.z) + 0.2 + Math.abs(Math.sin(a)) * u * 1.6 - 3 * u * u, h.z + 0.6 + Math.sin(a * 1.7) * u * 1.2), i + u * 7, 2.0); } }
        chunks.count = n; chunks.instanceMatrix.needsUpdate = true; chunks.visible = n > 0; }
      // ---- sun follows the action ----
      { const [, , ctg] = camAt(t); const c = V3(ctg[0], inCut ? -1 : ctg[1], ctg[2]); if (!inCut) { const h = heroSlope(ts); c.set(h.x, gh(h.x, h.z), h.z - 6); } sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN_DIR, 70); }
      // ---- white-out (engulf → cutaway) ----
      { const a = smooth(seg(ts, T.COVER + 0.05, T.CUT - 0.05)) * (1 - smooth(seg(ts, T.CUT, T.CUT + 0.35))); whiteCard.material.opacity = a; whiteCard.visible = a > 0.003; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const paused = (ts > T.FREEZE && ts < T.REW0) || (ts > T.PAUSE && ts < T.PLAY);
      grade.uniforms.vhs.value = ts > T.REW0 - 0.03 && ts < T.REW1 ? 1 : 0;
      grade.uniforms.mono.value = paused ? 0.55 * smooth(seg(ts, ts < T.REW0 ? T.FREEZE : T.PAUSE, (ts < T.REW0 ? T.FREEZE : T.PAUSE) + 0.15)) : 0;
      const under = inCut && ts < T.OUT; const dark = inCut && ts > T.NOREF && ts < T.S4 ? Math.sin(seg(ts, T.NOREF, T.S4) * Math.PI) : 0;
      grade.uniforms.tint.value.set(under ? 0.95 - dark * 0.2 : 1.0, under ? 0.98 - dark * 0.15 : 1.0, under ? 1.06 - dark * 0.05 : 1.02);
      grade.uniforms.vignette.value = 0.3 + dark * 0.35;
      const fl = (tt, w = 0.1, a = 0.2) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = Math.min(0.2, fl(T.FREEZE + 0.02, 0.08) + fl(T.REW1 + 0.02, 0.1) + fl(T.CUT + 0.02, 0.08, 0.1) + fl(T.OUT + 0.02, 0.1, 0.18));
      // ---- camera ----
      const [cp1, ct1, fov, roll, whip] = camAt(t), [cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.0035 * Math.min(d, 12) * (paused ? 0 : 1);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.06 * pk);
        cam.rotateZ(roll + Math.sin(t * 0.9) * 0.008 + (ts < T.FREEZE ? Math.sin(t * 13) * 0.012 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      // rumble shake while the avalanche is near
      if (!DBG && !inCut && A.on && !paused) { const h = heroSlope(ts); const near = clamp(1 - Math.abs(A.zF - h.z) / 40); const sh = near * 0.05; cam.position.y += Math.sin(t * 37) * sh; cam.position.x += Math.sin(t * 29 + 1) * sh * 0.7; cam.updateMatrixWorld(); }
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 6 || !whip) vel.set(0, 0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, resc, pivot, heroSlope, heroCut, cutHead, avAt, inCut, CX, drop, phone, fSkis, fPack, wsOf, T });
    },
  };
}
