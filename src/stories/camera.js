// «Домашняя камера» — a pinhole camera made of a matchbox: hook (match strike → parts explode and self-assemble), macro workbench with a clay
// inventor behind it, dark room, cat photo in the park, light path inside the box. Plasticine style 1. 9:16, 30 fps. Times = voice (audio/camera_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, rng, hash, canvasTex } from '../lib.js';
import { Char3D } from '../char3d.js';
import * as TX from '../tex.js';
import { addOutline, addSoften, smoothGeometry } from '../outline.js';
import { makeSoftHighlights, setSoftHighlights } from '../style1.js';
import { CameraHUD } from './camera_hud.js';
import { V3, sm, metal, box, cyl, sph, shadowAll, woodM, makeCrate } from './spy_models.js';
import { BW, BD, BH, TH, WIN, HOLE, FOIL, CR, CX, CANR, makeCamera, makeTray, makeMatch, makeFlame, makeCutter, makeBrush, makeNeedle, makeScissors, makeTapeRoll, makePaintPot, makeCan, makeRay, makeCat, tapeM, plateGeo } from './camera_models.js';

export const DURATION = 39.6;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- layout ----------
const S = 6.2;                        // hero scale on the bench (box is life-size next to his fists)
const SLX = -3.1, CANX = 3.3, CANZ = -1.0; // sleeve / soda can places on the table
const OX = 300, SX = 600;             // park set, section insert
const STUMP = V3(OX, 0.72, 1.3), CAT = V3(OX, 0.5, -1.6), BS = 0.17;
// ---------- key times (voice) ----------
export const T = { STRIKE1: 0.5, BOX: 1.1, BOOM: 2.1, SNAP: 3.76, REW: 4.12, S1: 4.42, CUT0: 4.94, CUT1: 5.86, POP1: 5.95, HOLE0: 7.1, HOLE1: 7.55, S2: 8.72, PAINT0: 9.0, PAINT1: 10.45, RAYS: 10.56, S3: 12.12, SNIP0: 13.1, SNIP1: 13.84, FLY: 14.05, LAND: 14.95,
  TAPE: 15.25, NEEDLE: 16.48, PIERCE: 17.0, S4: 17.92, STRIP: 18.5, STUCK: 19.25, OPEN: 20.05, CLOSE: 20.7, DARK: 21.5, LOAD: 22.5, FILM0: 23.55, FILM1: 24.95, SPOOL: 25.05, GLUE: 25.7, WRAP: 26.6, LIGHT: 28.36, READY: 29.6, PARK: 31.2, AIM: 31.96, SHUT: 33.08, SECT: 33.56, AFTER: 34.44, WIND: 35.1, AGAIN: 36.34, END: 37.42 };

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<40;i++){ float k = float(i)/39.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/40.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, knee: { value: 0.72 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, knee; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.1 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      { float m = max(max(c.r, c.g), c.b); float k = knee; if (m > k) { float nm = k + (1.0 - k) * (1.0 - exp(-(m - k) / (1.0 - k))) * 0.97; c *= nm / m; } }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, mode] ----------
const o = (x, y, z) => [OX + x, y, z], q = (x, y, z) => [SX + x, y, z];
const CK = [
  [0.0, [0.15, 1.0, 3.7], [-0.3, 0.35, 0.5], 34],
  [0.5, [0.55, 1.0, 3.6], [0.5, 0.5, 0.5], 34],
  [1.05, [0.7, 1.3, 4.5], [0.55, 1.05, 0.4], 36],
  [1.3, [0.0, 1.5, 5.9], [0, 0.5, 0], 34, 'whip'],
  [2.1, [0.25, 1.4, 5.4], [0, 0.5, 0], 34],
  [2.75, [1.6, 2.6, 11.4], [0, 2.7, 0], 38, 'whip'],
  [3.7, [-0.7, 2.3, 10.6], [0, 3.0, 0], 36],
  [4.12, [0, 2.2, 9.9], [0, 3.0, 0], 36],
  [4.55, [0.15, 4.6, 3.4], [0, 0.2, 0.0], 34, 'whip'],
  [6.8, [-0.1, 4.0, 2.7], [0, 0.2, 0.0], 34],
  [7.15, [SLX + 0.2, 3.7, 3.0], [SLX, 0.4, 0], 32, 'whip'],
  [8.55, [SLX - 0.1, 3.1, 2.4], [SLX, 0.4, 0], 32],
  [8.95, [0.6, 3.9, 3.4], [0, 0.25, 0], 36, 'whip'],
  [10.4, [-0.2, 3.3, 2.7], [0, 0.2, 0], 36],
  [10.75, [0, 8.7, 5.3], [0, 0.3, 0.1], 40, 'whip'],
  [11.95, [0, 8.3, 5.1], [0, 0.3, 0.1], 40],
  [12.35, [CANX - 0.4, 2.8, 8.4], [CANX, 1.75, CANZ], 36, 'whip'],
  [13.95, [CANX - 0.35, 2.4, 6.5], [CANX, 1.5, CANZ + 1.5], 36],
  [14.05, [CANX - 0.35, 2.4, 6.5], [CANX, 1.5, CANZ + 1.5], 36],
  [14.95, [SLX + 0.4, 3.5, 3.6], [SLX, 0.5, 0], 34, 'foil'],
  [16.4, [SLX - 0.1, 3.0, 2.8], [SLX, 0.5, 0], 34],
  [16.8, [SLX + 0.45, 1.85, 1.75], [SLX, 0.55, 0], 34, 'whip'],
  [17.75, [SLX + 0.25, 1.45, 1.1], [SLX, 0.5, 0], 34],
  [18.2, [SLX + 0.5, 3.6, 3.9], [SLX + 0.1, 0.6, 0], 36, 'whip'],
  [19.6, [SLX + 0.2, 2.7, 3.2], [SLX, 0.55, 0], 34],
  [21.35, [SLX + 0.9, 2.1, 3.0], [SLX, 0.65, 0], 34],
  [21.65, [0, 5.2, 9.0], [0, 4.75, -4], 36, 'whip'],
  [22.45, [0, 5.1, 7.6], [0, 4.75, -4], 36],
  [22.8, [-0.6, 7.2, 5.4], [-0.5, 0.3, 0], 36, 'whip'],
  [23.5, [-0.4, 6.9, 5.0], [-0.4, 0.3, 0], 36],
  [24.95, [0.3, 6.5, 4.6], [0.25, 0.3, 0], 36],
  [25.3, [1.3, 5.4, 3.7], [0.85, 0.3, 0], 36, 'whip'],
  [26.35, [1.0, 4.9, 3.3], [0.85, 0.3, 0], 36],
  [26.75, [0.2, 8.5, 6.3], [0, 1.5, 0], 38, 'whip'],
  [28.2, [-0.3, 7.9, 6.0], [0, 1.4, 0], 38],
  [28.7, [0, 6.3, 7.4], [0, 1.0, 0], 38],
  [29.5, [0, 5.9, 7.0], [0, 1.0, 0], 38],
  [29.9, [0.8, 2.3, 10.8], [0, 3.4, 0], 38, 'whip'],
  [31.12, [-0.5, 2.5, 9.6], [0, 3.4, 0], 38],
  [31.2, o(0.42, 1.35, -1.25), o(0, 1.2, 1.7), 40, 'cut'],
  [31.85, o(0.3, 1.3, -0.95), o(0, 1.2, 1.7), 40],
  [31.96, o(0.32, 1.42, 2.25), o(0.02, 0.95, -1.6), 40, 'cut'],
  [33.02, o(0.12, 1.25, 1.2), o(0, 0.98, -1.6), 33],
  [33.08, o(0.26, 1.02, 0.35), o(0, 0.87, 1.3), 34, 'cut'],
  [33.5, o(0.18, 0.98, 0.52), o(0, 0.87, 1.3), 34],
  [33.56, q(5.8, 6.2, 7.0), q(-0.38, -0.2, -0.25), 40, 'cut'],
  [34.4, q(5.1, 5.7, 6.7), q(-0.38, -0.2, -0.22), 40],
  [34.44, o(0.2, 1.25, -0.8), o(0, 1.22, 1.6), 40, 'cut'],
  [35.0, o(0.15, 1.25, -0.6), o(0, 1.22, 1.6), 40],
  [35.12, o(-0.32, 1.55, 0.1), o(-0.06, 0.82, 1.3), 36, 'cut'],
  [36.25, o(-0.16, 1.5, 0.16), o(-0.08, 0.82, 1.3), 36],
  [36.36, o(0.25, 1.35, -1.0), o(0, 1.2, 1.7), 40, 'cut'],
  [37.36, o(-0.2, 1.3, -0.7), o(0, 1.2, 1.7), 40],
  [37.42, o(0.15, 1.45, -2.9), o(0.24, 0.92, 1.6), 40, 'cut'],
  [39.6, o(0.0, 1.55, -3.25), o(0.24, 0.9, 1.6), 40],
];
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
function camAt(t) {
  if (t <= 0) return CK[0];
  if (t > T.FLY && t < T.LAND) { const k = smooth(seg(t, T.FLY, T.LAND)), h = Math.sin(k * Math.PI); return [t, [lerp(CANX - 0.35, SLX + 0.4, k), lerp(2.4, 3.5, k) + h, lerp(6.5, 3.6, k) + h * 1.6], [lerp(CANX, SLX, k), lerp(1.5, 0.5, k) + h * 1.3, lerp(CANZ + 1.5, 0, k)], lerp(36, 34, k)]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t < b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'cut' ? 0 : b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T.STRIKE1, T.BOOM, T.SNAP, T.POP1, T.HOLE1, T.LAND, T.PIERCE + 0.1, T.OPEN, T.LIGHT, T.READY, 33.15, 34.5, T.AGAIN, 36.7, 37.05];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, W / Hh, 0.12, 2000); const camPrev = cam.clone(); scene.add(cam);
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5aa0e8) }, hor: { value: new THREE.Color(0xdcecf8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.78,cl)*smoothstep(0.0,0.3,vP.y)*0.75); gl_FragColor = vec4(c,1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xf0f4ff, 0xa08a70, 0.8); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); scene.add(key, key.target); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; renderer.shadowMap.type = THREE.PCFShadowMap; key.shadow.radius = 4.5; // soft shadow edge
  const fill = new THREE.DirectionalLight(0xe4eeff, 0.7); scene.add(fill, fill.target);
  const lamp = new THREE.PointLight(0xffb868, 60, 40, 1.5); lamp.position.set(6.5, 8, -5); scene.add(lamp);
  const fireL = new THREE.PointLight(0xff8a30, 0, 14, 1.6); scene.add(fireL);
  const moonL = new THREE.DirectionalLight(0x7aa2ff, 0); moonL.position.set(-6, 12, 6); scene.add(moonL);

  // ======================= workbench =======================
  const M = new THREE.Group(); scene.add(M);
  { const pl = TX.planks(5); pl.map.repeat.set(2.2, 1); const m = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.7, color: 0xf0d4ae }); const tb = new THREE.Mesh(new THREE.BoxGeometry(40, 1, 10.8), m); tb.position.set(0, -0.51, 2.3); tb.receiveShadow = true; M.add(tb);
    // cutting mat
    const mt = canvasTex(1024, 640, (g, w, h) => { g.fillStyle = '#1f7f68'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(235,255,240,0.16)'; g.lineWidth = 2; for (let i = 0; i <= 32; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } g.strokeStyle = 'rgba(255,240,150,0.55)'; g.lineWidth = 4; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); } g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20); });
    const mat = box(M, 12.4, 0.04, 6.4, [sm(0x176352), sm(0x176352), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.75 }), sm(0x176352), sm(0x176352), sm(0x176352)], 0, 0.0, 0.3); mat.position.y = -0.0215; mat.castShadow = false; }
  // room
  const winM = new THREE.MeshBasicMaterial({ color: 0xbfe2ff });
  { const wl = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#4d8f9c'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = x % 128 ? '#549aa6' : '#478692'; g.fillRect(x, 0, 64, h); } for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(255,240,200,0.3)'; g.beginPath(); g.arc(x + 32, y + (x % 128 ? 16 : 48), 6, 0, 7); g.fill(); } }, [6, 4]);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(110, 64, 8, 8), new THREE.MeshStandardMaterial({ map: wl, roughness: 0.95 })); w.position.set(0, 14, -19); w.receiveShadow = true; M.add(w); const fl = new THREE.Mesh(new THREE.PlaneGeometry(110, 60, 8, 8), woodM(0x8a5a38)); fl.rotation.x = -Math.PI / 2; fl.position.set(0, -13, 5); M.add(fl);
    const fr = woodM(0xf0e2c8); box(M, 9.4, 12.4, 0.5, fr, -11, 11, -18.8, 0.1); const wp = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 11.2), winM); wp.position.set(-11, 11, -18.5); M.add(wp); box(M, 0.4, 11.2, 0.3, fr, -11, 11, -18.4); box(M, 8.2, 0.4, 0.3, fr, -11, 11.6, -18.4);
    const sh = woodM(0xc08a58); const r = rng(9); for (const y of [7.2, 12.6]) { box(M, 13, 0.4, 3, sh, 9.5, y, -17.4, 0.08); let x = 3.6; while (x < 14.6) { const k = r(); if (k < 0.6) { const w2 = 0.5 + r() * 0.5, h2 = 2.2 + r() * 1.4; box(M, w2, h2, 1.9, sm([0xe8483a, 0xffc21f, 0x3a7ad8, 0x4ab06a, 0xf08a3a, 0xf2ead8][Math.floor(r() * 6)]), x + w2 / 2, y + 0.2 + h2 / 2, -17.3, 0.06); x += w2 + 0.06; } else if (k < 0.8) { cyl(M, 0.7, 0.6, 1.4, sm(0xd8794a), x + 0.9, y + 0.9, -17.3, 20); sph(M, 0.85, sm(0x4a9a4a), x + 0.9, y + 2.2, -17.3); x += 2.0; } else { box(M, 2, 1.3, 1.1, sm(0x2a2a2e), x + 1.1, y + 0.85, -17.3, 0.15); const l = cyl(M, 0.5, 0.5, 0.7, metal(0x8a9298), x + 1.1, y + 0.85, -16.6, 24); l.rotation.x = Math.PI / 2; box(M, 2.06, 0.35, 1.2, metal(0xc8ccd0), x + 1.1, y + 1.5, -17.3, 0.1); x += 2.4; } } }
    // desk lamp and pencil mug
    const lm = sm(0xe8302a, { roughness: 0.35 }); cyl(M, 1.0, 1.1, 0.25, lm, 7.4, 0.12, -1.9, 32); const a1 = cyl(M, 0.1, 0.1, 5.2, metal(0xc8ccd0), 7.7, 2.7, -2.1, 12); a1.rotation.z = -0.12; const a2 = cyl(M, 0.1, 0.1, 3.4, metal(0xc8ccd0), 7.2, 6.3, -2.1, 12); a2.rotation.z = 0.75; const hd = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.5, 32, 1, true), sm(0xe8302a, { side: THREE.DoubleSide, roughness: 0.35 })); hd.position.set(6.0, 7.2, -2.1); hd.rotation.z = -0.4; M.add(hd); const bulb = sph(M, 0.45, new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), 5.85, 6.8, -2.1); bulb.castShadow = false; M.userData.bulb = bulb;
    cyl(M, 0.8, 0.75, 1.9, sm(0xffc21f, { roughness: 0.35 }), -7.4, 0.95, -1.9, 32); for (let i = 0; i < 6; i++) { const p = cyl(M, 0.1, 0.1, 2.8, sm([0xe8483a, 0x3a7ad8, 0x4ab06a, 0xf08a3a, 0xb05ad8, 0xf2ead8][i]), -7.4 + Math.cos(i) * 0.4, 2.3, -1.9 + Math.sin(i) * 0.4, 8); p.rotation.set(Math.sin(i) * 0.18, 0, -Math.cos(i) * 0.18); } }

  // ---------- camera A (bench) & its loose parts ----------
  const A = new THREE.Group(), Ai = new THREE.Group(); const camA = makeCamera(); const a = camA.userData; Ai.add(camA); camA.position.y = -BH / 2; A.add(Ai); M.add(A);
  const matches = []; for (let i = 0; i < 16; i++) { const m = makeMatch(1.28); shadowAll(m); M.add(m); matches.push(m); }
  const striker = makeMatch(1.9); shadowAll(striker); M.add(striker); const flame = makeFlame(); M.add(flame);
  const sparks = []; for (let i = 0; i < 40; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.4), toneMapped: false })); M.add(s); sparks.push(s); }
  const confM = [0xffd21f, 0xe8302a, 0x3aa0ff, 0x4ad06a, 0xff8ad0].map((c) => sm(c, { side: THREE.DoubleSide, roughness: 0.5 })); const conf = []; for (let i = 0; i < 90; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12), confM[i % 5]); M.add(c); conf.push(c); }
  const cutter = makeCutter(), brush = makeBrush(), needle = makeNeedle(), scissors = makeScissors(), roll = makeTapeRoll(), pot = makePaintPot(), can = makeCan(); M.add(cutter, brush, needle, scissors, roll, pot, can); can.position.set(CANX, 0, CANZ); pot.position.set(1.95, 0, -0.95);
  const cutLineM = new THREE.MeshBasicMaterial({ color: 0x3a1a0c }); const cutL = [], holeL = []; for (let i = 0; i < 4; i++) { cutL.push(box(M, 1, 0.006, 0.014, cutLineM)); holeL.push(box(M, 1, 0.006, 0.01, cutLineM)); }
  const dashM = new THREE.MeshBasicMaterial({ color: 0xffffff }); const dash = new THREE.Group(); M.add(dash); { const D = FOIL * 1.25; for (let s = 0; s < 4; s++) for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6 * D - D / 2; const an = (v) => v / CANR; const p = s === 0 ? [u, D / 2] : s === 1 ? [D / 2, -u] : s === 2 ? [-u, -D / 2] : [-D / 2, u]; const h = s % 2 === 0; const m = box(dash, h ? 0.06 : 0.018, h ? 0.018 : 0.06, 0.012, dashM, Math.sin(an(p[0])) * (CANR + 0.012), p[1], Math.cos(an(p[0])) * (CANR + 0.012)); m.rotation.y = an(p[0]); m.castShadow = false; } dash.position.set(CANX, 1.5, CANZ); }
  const tray2 = makeTray(); tray2.userData.cutState(0); M.add(tray2);
  // light rays: white tray (bounces) / black tray (absorbed)
  const RX2 = 1.02; const rayW = [], rayB = [];
  for (const [i, x0, z0] of [[0, -0.15, 0.1], [1, 0.12, -0.2], [2, 0.02, 0.28]]) { const c = V3(-RX2, 0, 0), y0 = 1.9; const s = i % 2 ? -1 : 1; rayW.push(makeRay([V3(x0 * 2 - s * 0.35, y0, z0), V3(s * 0.7, 0.26, z0 * 0.8), V3(-s * 0.25, 0.05, z0 * 0.3), V3(-s * 0.72, 0.24, -z0 * 0.6), V3(s * 0.05, 0.05, -z0 * 1.4), V3(s * 0.6, 1.2, -z0 * 0.5)].map((p) => p.add(c)), 0.022, new THREE.Color(1.9, 0.42, 0.12))); rayB.push(makeRay([V3(x0 * 2 - s * 0.35, y0, z0), V3(s * 0.7, 0.26, z0 * 0.8)].map((p) => p.add(V3(RX2, 0, 0))), 0.022)); }
  // light beam into the pinhole (shutter open), arrows that bounce off the sealed box
  const beam = makeRay([V3(SLX - 0.35, 3.2, 0.5), V3(SLX, BH + 0.02, 0)], 0.022); const blk = []; for (let i = 0; i < 6; i++) { const an = -Math.PI * 0.5 + (i - 2.5) * 0.42; const hit = V3(Math.sin(an + Math.PI / 2) * 1.35, 0.55 + (i % 2) * 0.1, (i % 2 ? 0.3 : -0.2)); const from = V3(hit.x * 2.1, 3.4, hit.z * 1.5 + 0.4); const back = V3(hit.x * 3.1, 2.3, hit.z + 1.2); blk.push(makeRay([from, hit, back], 0.028)); } for (const r of [...rayW, ...rayB, beam, ...blk]) M.add(r);

  // ======================= park =======================
  const O = new THREE.Group(); scene.add(O);
  { const tg = TX.grass(8); tg.map.repeat.set(60, 60); const gm = new THREE.MeshStandardMaterial({ map: tg.map, color: 0xa4d878, roughness: 0.95 }); const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200, 60, 60), gm); g.rotation.x = -Math.PI / 2; g.position.set(OX, 0, 0); g.receiveShadow = true; O.add(g);
    const r = rng(3); const bg = new THREE.ConeGeometry(0.014, 0.15, 3); bg.translate(0, 0.075, 0); const NB = 9000; const im = new THREE.InstancedMesh(bg, sm(0xffffff, { roughness: 0.9 }), NB); const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), c = new THREE.Color(); for (let i = 0; i < NB; i++) { const an = r() * 6.283, d = 0.45 + Math.pow(r(), 0.7) * 9; qq.setFromEuler(new THREE.Euler((r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6)); const s = 0.6 + r() * 0.8; m4.compose(V3(OX + Math.cos(an) * d, 0, Math.sin(an) * d), qq, V3(s, s, s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.25 + r() * 0.05, 0.6, 0.3 + r() * 0.16)); } im.receiveShadow = true; O.add(im);
    const petal = [0xffffff, 0xffd21f, 0xff8ab0, 0x8ab4ff]; for (let i = 0; i < 70; i++) { const an = r() * 6.283, d = 1.2 + r() * 6; const f = new THREE.Group(); f.position.set(OX + Math.cos(an) * d, 0, Math.sin(an) * d); cyl(f, 0.008, 0.008, 0.2, sm(0x4a9a3a), 0, 0.1, 0, 5); const pm = sm(petal[i % 4]); for (let k = 0; k < 5; k++) { const p = sph(f, 0.026, pm, Math.cos(k * 1.257) * 0.03, 0.21, Math.sin(k * 1.257) * 0.03); p.scale.y = 0.5; } sph(f, 0.02, sm(0xffc21f), 0, 0.22, 0); O.add(f); }
    const tM = woodM(0x9a6a44), l1 = sm(0x58b048, { roughness: 0.9 }), l2 = sm(0x74c456, { roughness: 0.9 }); for (const [x, z, h] of [[-3.4, -6.5, 4.6], [3.6, -7.5, 5.2], [-6.5, -10, 5.5], [0.8, -13, 6], [6.8, -11, 5.4], [-3.6, 6.6, 4.8], [3.2, 7.4, 5], [0.2, 11, 6.2], [-7.5, 10, 5.5], [7.5, 9.5, 5.6]]) { const tr = new THREE.Group(); cyl(tr, 0.14, 0.24, h * 0.55, tM, 0, h * 0.27, 0, 12); for (let k = 0; k < 7; k++) sph(tr, h * (0.2 - k * 0.012), k % 2 ? l1 : l2, Math.cos(k * 2.4) * h * 0.13, h * (0.55 + k * 0.055), Math.sin(k * 2.4) * h * 0.13); tr.position.set(OX + x, 0, z); O.add(tr); }
    const hM = sm(0x9ad070, { roughness: 1 }); for (let i = 0; i < 14; i++) { const an = i / 14 * 6.283; const h = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); h.position.set(OX + Math.cos(an) * 46, -3, Math.sin(an) * 46); h.scale.set(14 + r() * 6, 6 + r() * 6, 12); O.add(h); }
    const fw = sm(0xfff6e4); for (const z of [-4.6, 5.0]) { for (let i = 0; i < 15; i++) { const x = OX - 4.9 + i * 0.7; box(O, 0.14, 0.95, 0.05, fw, x, 0.48, z, 0.01); const cp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.12, 4), fw); cp.rotation.y = Math.PI / 4; cp.scale.z = 0.36; cp.position.set(x, 1.01, z); O.add(cp); } for (const y of [0.3, 0.72]) box(O, 10.4, 0.09, 0.04, fw, OX, y, z + 0.045); }
    // stump (camera stand)
    const ring = canvasTex(256, 256, (g, w) => { g.fillStyle = '#e8c08a'; g.fillRect(0, 0, w, w); for (let k = 8; k < 126; k += 11) { g.strokeStyle = `rgba(140,86,44,${0.4 + (k % 3) * 0.12})`; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, k, 0, 7); g.stroke(); } }); const bark = woodM(0x8a5a38); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, STUMP.y, 36), [bark, new THREE.MeshStandardMaterial({ map: ring, roughness: 0.85 }), bark]); st.position.set(OX, STUMP.y / 2, 1.3); O.add(st); }
  const crate = makeCrate(0.66, CAT.y, 0.6, null); O.add(crate); const crate2 = makeCrate(0.6, 0.72, 0.5, null); O.add(crate2); crate2.position.set(OX + 0.74, 0, 1.5);
  const cat = makeCat(); O.add(cat);
  shadowAll(O); O.traverse((m) => { if (m.geometry?.type === 'PlaneGeometry') m.castShadow = false; });
  const B = new THREE.Group(), Bi = new THREE.Group(); const camB = makeCamera(); const b = camB.userData; b.finish(); Bi.add(camB); Bi.rotation.x = Math.PI / 2; Bi.position.y = 0.76; B.add(Bi); B.scale.setScalar(BS); O.add(B); B.position.copy(STUMP); B.rotation.y = Math.PI;
  const bBeam = [0, 1, 2].map((i) => makeRay([V3(OX + (i - 1) * 0.16, 1.2 - i * 0.12, 0.1), V3(OX, STUMP.y + 0.76 * BS, 1.3 - (BH + 0.02) * BS)], 0.0045)); bBeam.forEach((r) => O.add(r));

  // ======================= section insert: light path inside the box =======================
  const N = new THREE.Group(); scene.add(N); N.position.set(SX, 0, 0); const filmMat = new THREE.MeshBasicMaterial({ color: 0x3a2214, side: THREE.DoubleSide }); let catTex = null; const secRays = [];
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(120, 120, 20, 20), new THREE.MeshStandardMaterial({ map: TX.grass(8).map, color: 0xa4d878, roughness: 1 })); g.material.map.repeat.set(40, 40); g.rotation.x = -Math.PI / 2; g.position.y = -1.06; g.receiveShadow = true; N.add(g);
    const blkM = sm(0x1c1c20, { roughness: 0.7 }), edge = sm(0xf3e6c8), red = sm(0xd8342a); // front wall (z=0) with the pinhole, floor, left wall; right wall and lid removed
    const wall = (w, h, d, x, y, z, out) => { box(N, w, h, d, blkM, x, y, z); return out; };
    const fw = new THREE.Shape(); fw.moveTo(-1.1, -1); fw.lineTo(1.1, -1); fw.lineTo(1.1, 1); fw.lineTo(-1.1, 1); fw.closePath(); const ph = new THREE.Path(); ph.absarc(0, 0, 0.05, 0, Math.PI * 2, true); fw.holes.push(ph); const fg = new THREE.ExtrudeGeometry(fw, { depth: 0.05, bevelEnabled: false }); const f1 = new THREE.Mesh(fg, blkM); f1.position.z = 0; N.add(f1); const f2 = new THREE.Mesh(fg, red); f2.position.z = -0.05; N.add(f2); const f3 = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.42, 4, 1, Math.PI / 4), metal(0xdfe5ea, 0.3)); f3.position.z = -0.056; f3.rotation.y = Math.PI; N.add(f3);
    wall(2.2, 0.05, 1.7, 0, -0.975, 0.85); wall(0.05, 2, 1.7, -1.075, 0, 0.85); box(N, 2.21, 0.05, 1.71, red, 0, -1.027, 0.85); box(N, 0.05, 2, 1.7, red, -1.125, 0, 0.85); box(N, 0.1, 0.02, 1.7, edge, -1.1, 1.01, 0.85); box(N, 2.25, 0.02, 0.1, edge, 0, 1.01, 0.0); box(N, 0.02, 2, 0.1, edge, 1.11, 0, 0.0);
    const fr = sm(0x2a2a2e); box(N, 2.1, 0.12, 0.06, fr, 0, 0.83, 1.62); box(N, 2.1, 0.12, 0.06, fr, 0, -0.83, 1.62); for (const s of [-1, 1]) box(N, 0.16, 1.78, 0.06, fr, s * 0.97, 0, 1.62); const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 1.54), filmMat); fm.position.set(0, 0, 1.62); N.add(fm); for (const s of [-1, 1]) for (let i = 0; i < 11; i++) box(N, 0.1, 0.07, 0.065, edge, -0.9 + i * 0.18, s * 0.83, 1.62);
    { const wm = sm(0xfff6e4); for (let i = 0; i < 26; i++) box(N, 0.26, 1.7, 0.08, wm, -10 + i * 0.62, -0.22, -5.6, 0.02); for (const y of [-0.5, 0.3]) box(N, 16.5, 0.16, 0.06, wm, -2.3, y, -5.52); const r = rng(8), pc = [0xffffff, 0xffd21f, 0xff8ab0]; for (let i = 0; i < 60; i++) { const x = -7 + r() * 13, z = -5 + r() * 10; if (Math.abs(x) < 1.7 && z > -4 && z < 2.6) continue; const f = sph(N, 0.09, sm(pc[i % 3]), x, -1.0, z); f.scale.y = 0.6; sph(N, 0.045, sm(0xffb21f), x, -0.94, z); } }
    shadowAll(N); g.castShadow = false; for (const [x, y, x2] of [[0, 1.0, 0], [0.42, 0.1, -0.3], [-0.42, -0.95, 0.3], [0.3, -0.95, -0.22]]) { const r = makeRay([V3(x, y, -2.75), V3(0, 0, 0), V3(-x * 0.55, -y * 0.55, 1.58)], 0.026, y > 0.5 ? new THREE.Color(1.8, 0.5, 0.2) : y > 0 ? new THREE.Color(1.7, 1.35, 0.35) : new THREE.Color(0.35, 0.95, 1.7)); N.add(r); secRays.push(r); } }

  // ======================= hero =======================
  const mkHero = (scale) => { const h = new Char3D({ smooth: true, coat: '#f2b134', pants: '#3a5f9a', shoes: '#d84a34', sole: '#f2ead8', cuff: '#e09a20', coatLen: 0, skin: '#f6c79e', hair: '#7a3f22' }); h.group.scale.setScalar(scale); scene.add(h.group);
    const den = sm(0x3f68a8, { roughness: 0.8 }); box(h.spine, 0.31, 0.32, 0.03, den, 0, 0.26, 0.168, 0.012); box(h.spine, 0.15, 0.1, 0.02, sm(0x355a94), 0, 0.28, 0.188, 0.008); for (const s of [-1, 1]) { box(h.spine, 0.055, 0.26, 0.025, den, s * 0.115, 0.5, 0.162, 0.008).rotation.x = -0.1; sph(h.spine, 0.02, metal(0xd8b040, 0.3), s * 0.115, 0.4, 0.188); box(h.spine, 0.055, 0.6, 0.025, den, s * 0.09, 0.34, -0.163, 0.008); }
    const wb = cyl(h.hips, 0.268, 0.262, 0.14, den, 0, 0.03, 0, 40); wb.scale.z = 0.76; const col = cyl(h.spine, 0.12, 0.14, 0.07, sm(0xe09a20), 0, 0.655, 0, 28); col.scale.z = 0.85;
    const gm = sm(0x2a2a30, { roughness: 0.3 }); const gl = new THREE.Group(); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.012, 10, 32), gm); r.position.set(s * 0.122, 0, 0); r.rotation.y = s * 0.3; gl.add(r); } box(gl, 0.07, 0.014, 0.014, gm, 0, 0.02, 0.012, 0.004); gl.position.set(0, 0.315, 0.3); h.head.add(gl);
    shadowAll(h.group); h.faceMesh.castShadow = false; return h; };
  const hero = mkHero(S), hero2 = mkHero(1);
  // eyes that glow in the dark
  const eyes = new THREE.Group(); { const wm = new THREE.MeshBasicMaterial({ color: 0xffffff }), bm = new THREE.MeshBasicMaterial({ color: 0x0a0a12 }); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), wm); w.scale.set(1, 1.25, 0.25); w.position.set(s * 0.12, 0, 0); const p = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), bm); p.scale.z = 0.3; p.position.set(s * 0.12, 0, 0.02); eyes.add(w, p); (eyes.userData.p ||= []).push(p); } eyes.position.set(0, 0.32, 0.33); hero.head.add(eyes); }
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); const clay = (root, bs, skip = []) => root.traverse((m) => { if (!m.isMesh || skip.includes(m) || !m.material || Array.isArray(m.material) || done.has(m.material) || m.material.transparent || !m.material.isMeshStandardMaterial || m.material.metalness > 0.3 || m.material.userData.u) return; const x = m.material; done.add(x); if (!x.map) x.map = clayTone; x.bumpMap = clayBump; x.bumpScale = bs; x.needsUpdate = true; });
    clay(hero.group, 9, [hero.faceMesh]); clay(hero2.group, 2.4, [hero2.faceMesh]); clay(cat, 2.4); for (const g of [cutter, brush, needle, scissors, roll, pot]) clay(g, 6); }

  const AUDIT = QS.get('audit'); if (!AUDIT) smoothGeometry(scene); else window.__cam = { THREE, scene, M, O, N, A, B, hero, hero2, a, b, cat, tools: { cutter, brush, needle, scissors, roll, pot, can, tray2 } }; // scripts/audit_camera.js
  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); addOutline(composer, cam, W, Hh, { ink: 0.55, tex: 0.22, wd: 1.8 });
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: BlurShader.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (!(c.r >= 0.0)) c.r = 0.0; if (!(c.g >= 0.0)) c.g = 0.0; if (!(c.b >= 0.0)) c.b = 0.0; gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0); }' })); // clamp NaN/Inf
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.18, 0.5, 0.92); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade); const soft = makeSoftHighlights(); composer.addPass(soft); addSoften(composer, W, Hh);
  const hud = new CameraHUD(renderer, W, Hh);

  // ---------- helpers ----------
  const _m = new THREE.Matrix4();
  function ik(ch, i, target, pole) { ch.group.updateMatrixWorld(true); const T = ch.spine.worldToLocal(target.clone()); const S = ch.arms[i].position;
    const d = T.sub(S); const L1 = 0.33, L2 = 0.33; const D = clamp(d.length(), 0.08, L1 + L2 - 0.004); const dn = d.normalize();
    const P = pole.clone(); const w = P.sub(dn.clone().multiplyScalar(P.dot(dn))).normalize();
    const a = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)); const u = dn.clone().multiplyScalar(Math.cos(a)).add(w.multiplyScalar(Math.sin(a)));
    const bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    const Y = u.clone().negate(), Z = dn.clone().sub(u.clone().multiplyScalar(dn.dot(u))).normalize(), X = V3().crossVectors(Y, Z);
    ch.arms[i].quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); ch.elbows[i].rotation.set(-bend, 0, 0); }
  const POLE_R = V3(-1, -0.2, -0.35), POLE_L = V3(1, -0.2, -0.35);
  const hand = (ch, i, grip, k = 1) => { ch.group.updateMatrixWorld(true); const s = ch.group.scale.x; const sh = ch.arms[i].getWorldPosition(V3()); const tg = grip.clone().add(sh.clone().sub(grip).normalize().multiplyScalar(0.045 * s)); const rest = ch.hands[i].getWorldPosition(V3()); ik(ch, i, rest.lerp(tg, k), i ? POLE_L : POLE_R); };
  const look = (ch, target, p) => { ch.group.updateMatrixWorld(true); const hp = ch.spine.localToWorld(V3(0, 1.0, 0)); const d = target.clone().sub(hp); const ry = ch.group.rotation.y; const lx = d.x * Math.cos(ry) - d.z * Math.sin(ry), lz = d.x * Math.sin(ry) + d.z * Math.cos(ry);
    p.head = [clamp(Math.atan2(-d.y, Math.hypot(lx, lz)) - p.spine[0], -0.6, 0.55), clamp(Math.atan2(lx, lz), -0.9, 0.9), p.head?.[2] || 0]; };
  const Yv = V3(0, 1, 0); const setTool = (tool, tip, dir, roll2 = 0) => { tool.visible = true; tool.position.copy(tip); tool.quaternion.setFromUnitVectors(Yv, dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Yv, roll2)); tool.updateMatrixWorld(true); return tool.localToWorld(tool.userData.grip.clone()); };
  const io = (t, a0, a1, b0, b1) => smooth(seg(t, a0, a1)) * (1 - smooth(seg(t, b0, b1)));
  const rectPt = (u, h) => { const q2 = clamp(u) * 4, i = Math.min(3, Math.floor(q2)), f = q2 - i; return [[-h + 2 * h * f, -h], [h, -h + 2 * h * f], [h - 2 * h * f, h], [-h, h - 2 * h * f]][i]; };
  const drawCut = (arr, u, h, cx, y, on) => { for (let i = 0; i < 4; i++) { const f = clamp(u * 4 - i); const m = arr[i]; m.visible = on && f > 0.01; const p = rectPt((i + 0.0001) / 4, h), e = rectPt((i + Math.max(f, 0.001) * 0.9999) / 4, h); m.position.set(cx + (p[0] + e[0]) / 2, y, (p[1] + e[1]) / 2); m.scale.x = 2 * h * f; m.rotation.y = i % 2 ? Math.PI / 2 : 0; } };
  const partHome = (p) => { p.position.copy(p.userData.home); p.rotation.set(0, 0, 0); p.scale.setScalar(1); p.visible = true; };

  // ---------- per-frame bench logic ----------
  const REST_R = V3(-1.9, 0.52, -1.7), REST_L = V3(1.9, 0.52, -1.7);
  const heroX = (t) => lerp(0, SLX, smooth(seg(t, 6.7, 7.1)) * (1 - smooth(seg(t, 8.5, 8.9)))) + lerp(0, CANX - 1.2, smooth(seg(t, 12.1, 12.5)) * (1 - smooth(seg(t, 14.1, 14.7)))) + lerp(0, SLX, smooth(seg(t, 14.1, 14.9)) * (1 - smooth(seg(t, 21.35, 21.5))));
  function bench(t0) {
    // the rewind after the hook plays the assembly backwards
    const t = t0 >= T.REW && t0 < T.S1 ? lerp(T.REW, T.BOOM + 0.05, smooth(seg(t0, T.REW, T.S1))) : t0;
    const hook = t0 < T.S1;
    for (const x of [cutter, brush, needle, scissors, roll, pot, dash, tray2, flame, striker, ...cutL, ...holeL]) x.visible = false; can.visible = t0 > 11.9 && t0 < 15.2; can.userData.hole.visible = t0 >= T.SNIP1;
    for (const k of ['sleeve', 'tray', 'foil', 'shutter', 'cL', 'cR', 'film', 'joint']) partHome(a[k]); a.tapes.forEach((s) => { s.visible = true; s.position.copy(s.userData.home); s.scale.setScalar(1); s.rotation.x = s.rotation.z = 0; }); a.loops.forEach((l) => l.userData.setK(0)); a.shutter.userData.setBend(0); a.film.userData.setLen(1.72); a.film.rotation.set(0, 0, 0);
    a.cL.userData.spool.rotation.z = a.cR.userData.spool.rotation.z = 0; a.pin.visible = a.rim.visible = true; a.foil.scale.setScalar(1); a.xray(0);
    A.position.set(0, BH / 2, 0); A.rotation.set(0, 0, 0); Ai.rotation.set(0, 0, 0); a.tray.userData.plug.position.set(0, 0, 0); a.tray.userData.plug.rotation.set(0, 0, 0); a.tray.userData.plug.scale.setScalar(1); a.sleeve.userData.plug.scale.setScalar(1); a.sleeve.userData.plug.position.set(0, BH - TH, 0); a.sleeve.userData.plug.rotation.set(0, 0, 0);
    for (const m of [...matches, ...sparks, ...conf]) m.visible = false; for (const r of [...rayW, ...rayB, beam, ...blk]) r.userData.setK(0);
    const hx0 = heroX(t0); let gR = REST_R.clone().add(V3(hx0, 0, 0)), gL = REST_L.clone().add(V3(hx0, 0, 0)), eye = V3(0, 0.3, 0.2); let face = { eyes: 'open', mouth: 'smile', brow: null }; const P = { spine: [0.26, 0, Math.sin(t0 * 1.9) * 0.012], hipY: 0, legR: [1.45, 0.1], legL: [1.45, 0.1], kneeR: 1.45, kneeL: 1.45 }; let fire = 0; const trayY = a.tray.userData.home.y, off = (p, x, y, z) => { p.position.x += x; p.position.y += y; p.position.z += z; };
    const tU = a.tray.userData, sU = a.sleeve.userData;

    if (hook) { // ---------------- match strike → box → explosion → assembly ----------------
      const ex = smooth(seg(t, T.BOOM, T.BOOM + 0.55)), as = seg(t, 2.72, T.SNAP); const stand = smooth(seg(t, 1.02, 1.4)); const rise = smooth(seg(t, T.BOOM, 2.8));
      A.position.set(0, lerp(BH / 2, BD / 2, stand) + lerp(0, 2.35, rise) + Math.sin(seg(t, 1.02, 1.4) * Math.PI) * 0.5, 0); Ai.rotation.x = Math.PI / 2 * stand; A.rotation.y = stand * (Math.sin(t * 1.6) * 0.22) + (1 - easeOut(seg(t, 2.3, T.SNAP))) * (t > 2.3 ? -Math.PI * 2 : 0) + (t > 1.02 && t < 1.7 ? (1 - easeOut(seg(t, 1.02, 1.7))) * -4 : 0);
      const made = t > 2.75; sU.cutState(made ? 2 : 0); tU.cutState(made ? 2 : 0); tU.paint.value = made ? 9 : -9;
      const e = (i) => { const k = easeOutBack(seg(as, i * 0.09, i * 0.09 + 0.36), 1.3); return Math.max(0, 1 - k); }; // 1 → away, 0 → in place
      const slid = (k) => smooth(seg(k, 0.86, 1)); const away = (p, i, x, y, z, rx, ry, rz) => { const k = made ? e(i) : 1; p.visible = made || p === a.sleeve || p === a.tray; if (!made && (p === a.sleeve || p === a.tray)) { const q = slid(ex); off(p, x * ex, y * q, z * q); p.rotation.set(rx * q, ry * q, rz * q); return; } const inner = p === a.sleeve || p === a.tray || p === a.film, q = inner ? slid(k) : k, rq = inner ? q : smooth(seg(k, 0.3, 1)); off(p, x * k, y * q, z * q); p.rotation.set(rx * rq, ry * rq, rz * rq); p.scale.setScalar(clamp(1.05 - k * 0.15) * smooth(seg(t, 2.75, 2.95))); if (p === a.sleeve || p === a.tray) p.scale.setScalar(1); };
      away(a.tray, 0, -1.5, -0.7, 0.9, 0.5, 0.9, -0.4); away(a.sleeve, 0, 0.45, 0.5, -0.9, -0.5, -0.6, 0.4); away(a.film, 1, 2.0, -0.9, -0.5, 0.4, 0.3, 0.5); away(a.cL, 3, -0.35, 2.0, 0, 0, 0, 2.2); away(a.cR, 3, 0.35, 2.0, 0, 0, 0, -2.0); away(a.foil, 4, 0.3, 1.7, -0.4, 1.2, 0.6, 0.8); away(a.shutter, 6, -0.2, 1.7, -0.5, 1.1, 0.5, -0.8); a.joint.visible = made && as > 0.7;
      a.tapes.forEach((s, i) => { const k = made ? e(5 + i * 0.3) : 1; s.visible = made; s.position.copy(s.userData.home).add(V3(Math.sin(i * 1.57) * 1.0 * k, 1.5 * k, -Math.cos(i * 1.57) * 1.0 * k)); s.scale.setScalar(smooth(seg(t, 2.75, 2.95))); }); a.loops.forEach((l, i) => l.userData.setK(seg(as, 0.74 + i * 0.03, 0.92 + i * 0.02))); if (!made) { a.film.visible = false; }
      if (t < T.BOOM) { a.tray.rotation.set(0, 0, 0); }
      // shutter snap
      a.shutter.userData.setBend(2.4 * io(t0, 3.66, 3.74, 3.84, 3.94));
      // matches
      matches.forEach((m, i) => { const u = t - T.BOOM - i * 0.008; if (u < 0 || t0 > T.REW && t < T.BOOM + 0.1) return; m.visible = u < 2.2; const an = i / 16 * 6.283 + 0.3, sp = 2.2 + (i % 4) * 0.55; const d = 1 - Math.exp(-u * 2.6); m.position.set(Math.cos(an) * sp * d * 1.1, 0.9 + (3.4 + (i % 3) * 0.8) * u - 1.9 * u * u + Math.sin(an) * 0.6 * d, Math.sin(an) * sp * d * 0.9 + 0.4); m.rotation.set(u * (4 + i % 3) + i, an, u * (3 + i % 5)); if (m.position.y < 0.05) m.visible = false; });
      // striking the match
      if (t0 < 1.12) { const k = smooth(seg(t0, -0.12, T.STRIKE1 - 0.05)); const lift = smooth(seg(t0, T.STRIKE1 - 0.05, 0.9)); const hx = lerp(-0.62, 0.62, k); striker.visible = true; const tip = V3(hx + lift * 0.0, 0.24 + lift * 0.55, BD / 2 + 0.035 + lift * 0.25); striker.position.copy(tip); striker.quaternion.setFromUnitVectors(V3(0, -1, 0), V3(0.86, 0.42 - lift * 0.9, 0.3 + lift * 0.1).normalize()); gR = REST_R.clone().add(V3(hx0, 0, 0));
        const fk = seg(t0, 0.36, 0.62); if (fk > 0) { flame.visible = true; flame.position.copy(tip).add(V3(0, 0.06, 0)); const fl = 1 + Math.sin(t0 * 47) * 0.08 + Math.sin(t0 * 29) * 0.06; const s = easeOutBack(fk, 2.4) * 1.25; flame.scale.set(s * (2 - fl), s * fl, s * (2 - fl)); flame.rotation.z = Math.sin(t0 * 17) * 0.08; fire = fk * fl; fireL.position.copy(flame.position).add(V3(0, 0.3, 0.25)); }
        sparks.forEach((s, i) => { const b0 = -0.05 + i * 0.0145; const u = t0 - b0; if (u < 0 || u > 0.34) return; s.visible = true; const x0 = lerp(-0.62, 0.62, smooth(seg(b0, -0.12, T.STRIKE1 - 0.05))); s.position.set(x0 - u * (1.2 + hash(i) * 3), 0.26 + u * (hash(i + 9) * 3.2) - u * u * 5, BD / 2 + 0.05 + u * hash(i + 3) * 2.2); s.scale.setScalar((1 - u / 0.34) * (0.6 + hash(i + 5))); }); eye = tip; face = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      else if (t0 < T.BOOM) { eye = V3(0, 0.6, 0); face = { eyes: 'half', mouth: 'flat', brow: null }; }
      else { eye = V3(0, 2.8, 0.5); face = { eyes: 'wide', mouth: t0 > 3.6 ? 'grin' : 'o', brow: 'up' }; const up = smooth(seg(t, T.BOOM, T.BOOM + 0.4)); gR.lerp(V3(-2.7, 3.3, -2.2), up); gL.lerp(V3(2.7, 3.3, -2.2), up); }
    } else {
      // ---------------- state of the parts through the steps ----------------
      sU.cutState(t < T.HOLE1 ? (t < T.HOLE0 ? 0 : 0) : t < T.HOLE1 + 0.75 ? 1 : 2); tU.cutState(t < T.POP1 ? 0 : t < T.POP1 + 0.9 ? 1 : 2);
      const px = t < T.PAINT0 ? -9 : t < T.PAINT1 ? lerp(-0.85, 0.95, seg(t, T.PAINT0 + 0.1, T.PAINT1)) : 9; tU.paint.value = px;
      const assembled = t >= T.LOAD - 0.6;
      if (!assembled) { // sleeve lies on the left, tray in the middle
        a.sleeve.position.set(SLX, 0, 0); a.tray.position.set(0, 0.0, 0); for (const k of ['foil', 'shutter', 'cL', 'cR', 'film', 'joint']) a[k].visible = false; a.tapes.forEach((s) => (s.visible = false));
        const tr = a.tray;
        // step 1: window
        if (t < T.S2) { const lift = smooth(seg(t, T.S1, T.CUT0)); tr.position.y = 0.02; drawCut(cutL, seg(t, T.CUT0, T.CUT1), WIN / 2, 0, 0.02 + TH + 0.004, t < T.POP1 + 0.9);
          if (t > T.POP1) { const u = t - T.POP1; tU.plug.position.set(u * 1.6, Math.max(0.0, 2.6 * u - 3.0 * u * u), u * 0.7); tU.plug.rotation.set(u * 5, 0, -u * 6); tU.plug.position.y += Math.min(0.45, u * 2); tU.plug.scale.setScalar(Math.max(0.01, 1 - smooth(seg(u, 0.55, 0.85)))); cutL.forEach((m) => (m.visible = false)); }
          if (t > T.S1 + 0.1 && t < 6.9) { const en = 1 - smooth(seg(t, T.S1 + 0.1, T.CUT0)), ou = smooth(seg(t, T.CUT1 + 0.05, 6.3)); const [x, z] = rectPt(seg(t, T.CUT0, T.CUT1), WIN / 2); const dir = V3(-0.16, 1.0, lerp(-0.12, -0.6, clamp(z / WIN + 0.5))); const tip = V3(x, 0.03, z).add(dir.clone().multiplyScalar((en + ou) * 2.4)); gR = setTool(cutter, tip, dir, 0.3); if (ou > 0.98) { cutter.visible = false; } }
          gL = V3(1.42, 0.7, -0.75); if (t > 6.7) gL.lerp(REST_L.clone().add(V3(hx0, 0, 0)), smooth(seg(t, 6.7, 7.1))); eye = V3(0, 0.2, 0); face.mouth = 'flat'; if (t > T.POP1 && t < 6.9) face.mouth = 'grin';
          // small hole in the lid
          drawCut(holeL, seg(t, T.HOLE0, T.HOLE1 - 0.05), HOLE / 2, SLX, BH + 0.004, t > T.HOLE0 && t < T.HOLE1);
          if (t > T.HOLE1) { const u = t - T.HOLE1; sU.plug.position.set(u * 1.1, BH - TH + Math.max(-0.4, 2.8 * u - 3.4 * u * u), u * 1.2); sU.plug.rotation.set(u * 7, 0, -u * 5); sU.plug.position.y += 0.1; sU.plug.scale.setScalar(Math.max(0.01, 1 - smooth(seg(u, 0.5, 0.72)))); }
          if (t > 6.7) { const en = 1 - smooth(seg(t, 6.75, T.HOLE0)), ou = smooth(seg(t, T.HOLE1, 7.95)); const [x, z] = rectPt(seg(t, T.HOLE0, T.HOLE1 - 0.05), HOLE / 2); const dir = V3(0.2, 1, -0.7); gR = setTool(cutter, V3(SLX + x, BH - 0.01, z).add(dir.clone().multiplyScalar((en + ou) * 2.4)), dir, -0.3); eye = V3(SLX, 0.4, 0); if (ou > 0.98) { cutter.visible = false; gR = REST_R.clone().add(V3(hx0, 0, 0)); } gL = V3(SLX + 1.55, 0.6, -1.0).lerp(V3(SLX + 1.9, 0.52, -1.7), 0.55); }
        }
        // step 2: black paint
        if (t >= T.S2 - 0.3 && t < T.RAYS + 0.2) { pot.visible = true; tr.position.y = 0.02; const k = seg(t, T.PAINT0 + 0.1, T.PAINT1); const en = 1 - smooth(seg(t, 8.6, T.PAINT0 + 0.05)), ou = smooth(seg(t, T.PAINT1 - 0.05, T.PAINT1 + 0.25)); const bz = Math.sin(k * 34) * 0.24 + 0.04; const dir = V3(-0.1, 1, lerp(-0.2, -0.6, clamp(bz / 0.48 + 0.42))); const tip = V3(clamp(px, -0.52, 0.56), 0.075, bz).add(dir.clone().multiplyScalar(en * 1.6 + ou * 2)); gR = setTool(brush, tip, dir, Math.sin(k * 34) * 0.2); gL = V3(1.55, 0.75, -1.5); eye = tip; face.mouth = 'smile'; }
        // white against black
        if (t >= T.RAYS - 0.1 && t < T.S3 + 0.25) { const k = easeOutBack(seg(t, T.RAYS - 0.1, T.RAYS + 0.25), 1.4); tr.position.set(RX2 * k, 0.02, 0); tray2.visible = true; tray2.position.set(-RX2, 0.02, 0); tray2.scale.setScalar(Math.max(0.001, k)); rayW.forEach((r, i) => r.userData.setK(seg(t, 10.72 + i * 0.12, 11.6 + i * 0.12), 1 - seg(t, 12.0, 12.2))); rayB.forEach((r, i) => r.userData.setK(seg(t, 10.9 + i * 0.12, 11.25 + i * 0.12), 1 - seg(t, 11.4 + i * 0.12, 11.75 + i * 0.12))); pot.visible = false; eye = V3(0, 0, 0); face = { eyes: 'open', mouth: 'smile', brow: 'up' }; gR.lerp(V3(-2.9, 0.8, -1.8), k); }
        // step 3: foil from a can
        if (t >= T.S3 - 0.2 && t < T.FLY + 0.8) { dash.visible = t > 12.8 && t < T.SNIP1; dash.scale.setScalar(1); const en = 1 - smooth(seg(t, 12.45, T.SNIP0)), ou = smooth(seg(t, T.SNIP1, T.SNIP1 + 0.35)); const [x, y] = rectPt(seg(t, T.SNIP0, T.SNIP1), FOIL * 0.625); const an = x / CANR; const dir = V3(-0.75, 0.35, 0.35); const tip = V3(CANX + Math.sin(an) * (CANR + 0.08), 1.5 - y, CANZ + Math.cos(an) * (CANR + 0.08)).add(dir.clone().multiplyScalar((en + ou) * 1.8)); gR = setTool(scissors, tip, dir, 0.4); scissors.userData.open(0.05 + 0.24 * Math.abs(Math.sin((t - T.SNIP0) * 13)) * (t < T.SNIP1 ? 1 : 0)); if (ou > 0.98) { scissors.visible = false; gR = REST_R.clone().add(V3(hx0, 0, 0)); } gL = V3(CANX + 1.0, 2.0, CANZ - 0.8); eye = V3(CANX, 1.6, CANZ + 1); face.mouth = 'flat'; }
        if (t >= T.SNIP1) { // foil flies to the lid
          a.foil.visible = true; const k = smooth(seg(t, T.FLY, T.LAND)); const p0 = V3(CANX, 1.5, CANZ + CANR + 0.03 + easeOut(seg(t, T.SNIP1, T.FLY)) * 0.5), p1 = V3(SLX, BH + 0.006, 0); a.foil.position.copy(p0).lerp(p1, k); a.foil.position.y += Math.sin(k * Math.PI) * 1.5; a.foil.rotation.set(lerp(-Math.PI / 2, -Math.PI * 2, k), 0, lerp(0, Math.PI * 2, k)); a.foil.scale.setScalar(lerp(1.25, 1, k)); a.foil.scale.y = 1; a.pin.visible = a.rim.visible = t > T.PIERCE + 0.12;
          if (t > T.FLY && t < T.LAND + 0.3) { eye = a.foil.position.clone(); face = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
        if (t >= T.TAPE - 0.3 && t < T.S4 + 9) { a.tapes.forEach((s, i) => { const t1 = T.TAPE + i * 0.24; const k = easeIn(seg(t, t1 - 0.22, t1)); s.visible = t > t1 - 0.22; s.position.copy(s.userData.home).add(V3(SLX + (1 - k) * (i === 1 ? 1.4 : i === 3 ? -1.4 : 0), (1 - k) * 1.3, (1 - k) * (i === 0 ? -1.2 : i === 2 ? 1.2 : 0))); s.rotation.x = (1 - k) * 0.9; });
          if (t < T.NEEDLE) { const i = clamp(Math.floor((t - T.TAPE + 0.2) / 0.24), 0, 3); const h = a.tapes[i].position; const pr = Math.abs(Math.sin((t - T.TAPE) * 13)); gR = V3(SLX + [-0.2, 0.75, -0.2, -0.85][i], 1.02 + pr * 0.35, -0.95); gL = V3(SLX + 1.9, 0.7, -1.0); eye = V3(SLX, 0.4, 0); } }
        // needle
        if (t >= T.NEEDLE - 0.15 && t < T.S4 + 0.2) { const dn = easeIn(seg(t, T.PIERCE - 0.1, T.PIERCE + 0.08)), tw = seg(t, T.PIERCE + 0.08, 17.4), ou = smooth(seg(t, 17.42, 17.75)), en = 1 - smooth(seg(t, T.NEEDLE - 0.15, T.PIERCE - 0.15)); const dir = V3(-0.12, 1, -0.28); const y = BH + 0.02 + lerp(0.22, -0.13, dn); gR = setTool(needle, V3(SLX, y, 0).add(dir.clone().multiplyScalar(en * 1.4 + ou * 1.9)), dir, tw * 5); gL = V3(SLX + 1.95, 0.7, -1.0); eye = V3(SLX, 0.4, 0); face = { eyes: 'half', mouth: 'flat', brow: null }; }
        // step 4: shutter strip
        if (t >= T.S4 && t < 22) { roll.visible = true; const rk = easeOutBack(seg(t, T.S4, T.S4 + 0.4), 1.2); roll.position.set(SLX + 0.55, 0.16 + Math.max(0, 1 - rk) * 2, -1.35); roll.rotation.set(0, -t * 2 * (t < T.STUCK ? 1 : 0), 0); const k = smooth(seg(t, T.STRIP, T.STUCK)); if (t > T.STRIP - 0.25) { a.shutter.visible = true; const p0 = V3(SLX + 0.55, 0.6, -1.2); a.shutter.position.copy(p0).lerp(a.shutter.userData.home.clone().add(V3(SLX, 0, 0)), k); a.shutter.position.y += Math.sin(k * Math.PI) * 0.8; a.shutter.rotation.set(0, (1 - k) * 1.4, (1 - k) * 0.4); a.shutter.scale.setScalar(Math.max(0.01, smooth(seg(t, T.STRIP - 0.25, T.STRIP)))); }
          const op = io(t, T.OPEN, T.OPEN + 0.22, T.CLOSE, T.CLOSE + 0.2); a.shutter.userData.setBend(1.95 * op + (1 - k) * 0.5 + wobble(t, T.OPEN + 0.22, 5, 7) * 0.2, (1 - k) * 0.03); beam.userData.setK(seg(t, T.OPEN + 0.08, T.OPEN + 0.32), op); eye = V3(SLX, 0.6, 0); gL = V3(SLX + 2.3, 0.65, -0.8); gR = V3(SLX - 0.2, 2.0, -1.4); if (t > T.STUCK - 0.15 && t < T.STUCK + 0.4) gR = V3(SLX - 0.1, 1.45, -0.85); if (op > 0.5) face = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      } else { // ---------------- dark room: film ----------------
        const lift = io(t, 26.42, 26.7, 28.1, 28.34) * 1.25; A.position.y = BH / 2 + 0.026 + lift; a.film.visible = false; a.joint.visible = false; a.cR.visible = t > T.SPOOL;
        { const k = 1 - easeOut(seg(t, T.LOAD, 23.05)); off(a.cL, -3.0 * k, 1.2 * k + 0.35 * Math.sqrt(Math.max(0, k)) * (k < 0.98 ? 1 : 0), 0); a.cL.rotation.z = k * 2.4; }
        const fk = t < T.FILM0 ? 0.13 : lerp(0.13, 1, smooth(seg(t, T.FILM0, T.FILM1))); a.film.visible = t > 23.05; const Lf = 1.72 * fk; a.film.userData.setLen(Lf, 0); a.film.position.x = a.film.userData.home.x; if (t < T.FILM0) a.film.visible = t > 23.0;
        a.cL.userData.spool.rotation.z = -fk * 7; a.xray(io(t, 23.5, 23.75, 26.35, 26.6));
        { const k = 1 - easeOut(seg(t, T.SPOOL, 25.5)); off(a.cR, 2.6 * k, 0.9 * k + 0.35 * Math.sqrt(Math.max(0, k)), 0); a.cR.rotation.z = -k * 2; a.joint.visible = t > T.GLUE - 0.25; a.joint.scale.z = Math.max(0.02, smooth(seg(t, T.GLUE - 0.25, T.GLUE + 0.05))); off(a.joint, 0, 0, 0.45 * (1 - a.joint.scale.z)); }
        const n = (t - T.WRAP) / 0.38; const order = [0, 1, 2, 3]; order.forEach((id, i) => a.loops[id].userData.setK(clamp(n - i))); if (n > 0 && n < 4) { const i = Math.floor(n), l = a.loops[order[i]]; const h = l.userData.head(n - i); roll.visible = true; roll.rotation.set(0, 0, Math.PI / 2); const cas = order[i] > 1, cy = cas ? CR : BH / 2, hy = cas ? 0.42 : 0.25, hz = cas ? 0.66 : 0.57; // the roll keeps clear of the box: its axis stays 0.6 away from the outline
          const dir = V3(0, h.y - cy, h.z).normalize(); let r2 = 0.3; while (Math.hypot(Math.max(0, Math.abs(dir.y * r2) - hy), Math.max(0, Math.abs(dir.z * r2) - hz)) < 0.6) r2 += 0.02; roll.position.set(h.x, cy + dir.y * r2 + 0.026 + lift, dir.z * r2); roll.rotation.x = -n * 6; }
        gR = V3(-2.15, 0.7, -0.75); gL = V3(2.15, 0.7, -0.75); if (t < T.LOAD + 0.6) { A.updateMatrixWorld(true); gR = a.cL.getWorldPosition(V3()).add(V3(-0.85, 0.35, -0.35)); } if (t > T.GLUE - 0.25 && t < T.GLUE + 0.4) gR = V3(0.45, 1.35, -0.9); if (t > T.SPOOL && t < 25.6) { A.updateMatrixWorld(true); gL = a.cR.getWorldPosition(V3()).add(V3(0.95, 0.33, -0.4)); }
        if (t > 26.4 && t < T.LIGHT) { gR = V3(-2.2, 0.7 + lift, -0.6); gL = V3(2.2, 0.7 + lift, -0.6); }
        eye = V3(0, 0.3, 0); face = { eyes: 'open', mouth: 'flat', brow: null };
        if (t > T.LIGHT) { blk.forEach((r, i) => r.userData.setK(seg(t, 28.5 + i * 0.09, 29.0 + i * 0.09), 1 - seg(t, 29.35, 29.6))); face = { eyes: 'open', mouth: 'grin', brow: 'up' }; }
        if (t > T.READY - 0.05) { const k = easeOutBack(seg(t, T.READY - 0.05, 30.1), 1.3); A.position.y = lerp(BH / 2 + 0.026, 2.7, k) + Math.sin(t * 3) * 0.06; Ai.rotation.x = Math.PI / 2 * smooth(seg(t, T.READY - 0.05, 29.95)); A.rotation.y = (1 - easeOut(seg(t, T.READY, 30.75))) * -Math.PI * 2 + Math.sin(t * 2) * 0.15; eye = V3(0, 3, 1); face = { eyes: 'happy', mouth: 'grin', brow: null }; const up = smooth(seg(t, T.READY, 30.0)); gR.lerp(V3(-3.0, 5.0 + Math.sin(t * 11) * 0.3, -3.2), up); gL.lerp(V3(3.0, 5.0 - Math.sin(t * 11) * 0.3, -3.2), up); P.spine[0] = lerp(0.26, 0.05, up);
          conf.forEach((c, i) => { const u = t - T.READY - 0.1 - hash(i) * 0.25; if (u < 0) return; c.visible = true; const an = hash(i + 2) * 6.283, sp = 1.5 + hash(i + 4) * 3; const d = 1 - Math.exp(-u * 3); c.position.set(Math.cos(an) * sp * d, 2.4 + (3 + hash(i + 7) * 3) * d - u * u * 0.9, Math.sin(an) * sp * d * 0.6 - 0.6); c.rotation.set(u * 7 + i, u * 5, i); }); }
      }
    }
    // hero
    hero.group.position.set(hx0, -7.4, -4.4); hero.group.rotation.set(0, 0, 0); if (t0 > T.DARK && t0 < T.LOAD) { eye = V3(Math.sin(t0 * 7) * 1.6, 4.6, 6); gR = V3(-1.6, 2.4, -1.8); gL = V3(1.6, 2.4, -1.8); }
    P.spine[0] -= 0.34 * io(t0, 26.35, 26.7, 29.55, 29.9); // sit back so the head does not cover the box
    hero.pose(P); look(hero, eye, P); if (face.eyes === 'open' && (t0 + 0.4) % 3.3 < 0.12) face.eyes = 'closed'; hero.pose(P); hero.setFace(face); hand(hero, 0, gR); hand(hero, 1, gL);
    return fire;
  }

  // ---------- park logic ----------
  function park(t) {
    const fin = t >= T.END; cat.position.copy(CAT); cat.rotation.y = 0; crate.position.set(OX, 0, -1.6); crate2.visible = fin; if (fin) { cat.position.set(OX + 0.74, 0.72, 1.5); cat.rotation.y = Math.PI - 0.12; }
    cat.userData.anim(t, (fin || t > T.AGAIN) ? 1 : 0); { const tl = cat.userData.tail; tl[0].position.x = fin ? -0.12 : 0.12; if (fin) tl.forEach((q) => (q.rotation.z *= -1)); } /* tail away from the camera */ if (t > 36.7 && !fin) cat.userData.head.rotation.z += 0.25;
    B.position.copy(STUMP); B.rotation.set(0, Math.PI, 0); b.xray(io(t, 35.1, 35.2, 36.2, 36.3)); const wk = smooth(seg(t, 35.3, 36.1)); b.film.userData.setLen(1.72, wk * 1.9); b.cL.userData.spool.rotation.z = wk * Math.PI * 4; b.cR.userData.spool.rotation.z = wk * Math.PI * 4;
    const op = t < T.AFTER ? smooth(seg(t, 33.12, 33.3)) : t < T.AGAIN ? 1 - smooth(seg(t, 34.47, 34.62)) : t < T.END ? Math.max(io(t, 36.36, 36.42, 36.52, 36.6), io(t, 36.68, 36.74, 36.84, 36.92), io(t, 37.02, 37.08, 37.18, 37.26)) : 0; b.shutter.userData.setBend(2.0 * op); bBeam.forEach((r, i) => r.userData.setK(t > 33.2 && t < T.SECT ? seg(t, 33.2 + i * 0.04, 33.4 + i * 0.04) : 0));
    // hero: leans to the stump, facing -Z
    hero2.group.position.set(OX, 0, 2.12); hero2.group.rotation.set(0, Math.PI, 0); hero2.group.visible = !(t >= T.AIM && t < T.SHUT); let P = { spine: [0.36, 0, 0], hipY: -0.24, legR: [0.75, 0.1], legL: [0.75, 0.1], kneeR: 1.35, kneeL: 1.35, footR: -0.6, footL: -0.6, head: [0, 0, 0] }; let f = { eyes: 'open', mouth: 'smile', brow: null };
    let gR = V3(OX + 0.37, 0.9, 1.44), gL = V3(OX - 0.37, 0.9, 1.44); let tgt = V3(OX, 0.9, -1.6);
    if (t >= T.SHUT && t < T.SECT) { gR = V3(OX + 0.07, 1.08, 1.4); f = { eyes: 'half', mouth: 'flat', brow: null }; }
    if (t >= T.AFTER && t < 35.1) { f = { eyes: 'happy', mouth: 'grin', brow: null }; if (t < 34.65) gR = V3(OX + 0.07, 1.08, 1.4); }
    if (t >= 35.1 && t < T.AGAIN) { const an = wk * Math.PI * 4; gR = V3(OX - CX * BS + Math.cos(an) * 0.018, STUMP.y + 1.98 * BS, 1.235 + Math.sin(an) * 0.018); gL = V3(OX - 0.4, 0.88, 1.5); tgt = V3(OX, 0.8, 1.3); [gR, gL] = [V3(OX + 0.4, 0.88, 1.5), gR]; f = { eyes: 'open', mouth: 'flat', brow: null }; }
    if (t >= T.AGAIN && !fin) { P.head[2] = Math.sin(t * 9) * 0.1; f = { eyes: 'happy', mouth: 'grin', brow: null }; }
    if (fin) { const j = Math.abs(Math.sin((t - T.END) * 5)); P = { spine: [0.05, 0, Math.sin(t * 5) * 0.05], hipY: j * 0.06, legR: [0, 0.06], legL: [0, 0.06], head: [0, 0, 0] }; hero2.group.position.set(OX - 0.12, j * 0.05, 2.0); gR = V3(OX + 0.4, 1.75 + j * 0.1, 1.75); gL = V3(OX - 0.68, 1.78 - j * 0.1, 1.75); tgt = V3(OX, 1.5, -2.2); f = { eyes: 'happy', mouth: 'grin', brow: null }; }
    hero2.pose(P); look(hero2, tgt, P); if (f.eyes === 'open' && (t + 0.4) % 3.3 < 0.12) f.eyes = 'closed'; hero2.pose(P); hero2.setFace(f); hand(hero2, 0, gR); hand(hero2, 1, gL);
  }

  function lights(set, t) { // set: 0 bench, 1 park, 2 section
    const dark = set === 0 ? io(t, T.DARK - 0.03, T.DARK + 0.05, T.LIGHT - 0.04, T.LIGHT + 0.1) : 0; const eyesOnly = set === 0 && t > T.DARK && t < T.LOAD + 0.12 ? 1 : 0;
    const cx = set === 0 ? 0 : set === 1 ? OX : SX; const L = set === 0 ? [-7, 13, 8] : set === 1 ? [-5, 9, -5] : [4, 9, 5]; const R = set === 0 ? 9 : set === 1 ? 5.5 : 5; key.target.position.set(cx, set === 0 ? 1 : 0, 0); key.position.set(cx + L[0], L[1], L[2]); if (key.shadow.camera.right !== R) { Object.assign(key.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 0.5, far: 40 }); key.shadow.camera.updateProjectionMatrix(); } key.shadow.normalBias = set === 0 ? 0.02 : 0.015;
    fill.target.position.set(cx, 1, 0); fill.position.set(cx + (set === 1 ? 4 : 5), 5, set === 1 ? -8 : 10);
    key.intensity = lerp(set === 0 ? 1.7 : 2.05, 0, dark); fill.intensity = lerp(set === 1 ? 1.2 : 0.85, 0, dark); hemi.intensity = lerp(set ? 1.3 : 1.05, eyesOnly ? 0.012 : 0.2, dark); lamp.intensity = set === 0 ? lerp(70, 0, dark) : 0; scene.environmentIntensity = lerp(0.36, eyesOnly ? 0.004 : 0.12, dark); moonL.intensity = dark * (eyesOnly ? 0.05 : 1.7); moonL.target.position.set(0, 0, 0);
    winM.color.setHex(0xbfe2ff).multiplyScalar(lerp(1, eyesOnly ? 0.01 : 0.05, dark)); M.userData.bulb.material.color.setHex(0xffe2a8).multiplyScalar(lerp(1, 0.03, dark)); eyes.visible = eyesOnly > 0; return dark; }
  const show = (set) => { M.visible = hero.group.visible = set === 0; O.visible = hero2.group.visible = set === 1; N.visible = set === 2; if (set === 2) { cat.position.set(SX, -1.05, -3.0); cat.scale.setScalar(1.9); cat.rotation.y = 0; if (cat.parent !== scene) scene.add(cat); } else { cat.scale.setScalar(1); if (cat.parent !== O) O.add(cat); } };

  // ---------- real photos of the cat, shot from the lens position ----------
  const photos = [];
  { const pc = new THREE.PerspectiveCamera(30, W / Hh, 0.05, 2000); const shots = [[33.3, [0, 0.98, 1.0], [0, 1.0, -1.6], 0.4], [36.9, [0.55, 1.25, 0.1], [0, 1.0, -1.6], 0.5], [38.2, [0.35, 1.5, -1.3], [0.32, 1.2, 1.6], 0.82]];
    for (const [tt, p, tg, wd] of shots) { show(1); lights(1, tt); park(tt); if (tt < 37) { hero2.group.visible = false; B.visible = false; bBeam.forEach((r) => r.userData.setK(0)); } else B.visible = true; pc.fov = tt < 37 ? 48 : 50; pc.position.set(OX + p[0], p[1], p[2]); pc.lookAt(OX + tg[0], tg[1], tg[2]); pc.updateProjectionMatrix(); sky.position.copy(pc.position); renderer.setRenderTarget(null); renderer.render(scene, pc);
      const cv = document.createElement('canvas'); cv.width = cv.height = 512; const s = W; cv.getContext('2d').drawImage(renderer.domElement, 0, (Hh - s) / 2, s, s, 0, 0, 512, 512); photos.push(cv); hero2.group.visible = true; B.visible = true; }
    const inv = document.createElement('canvas'); inv.width = inv.height = 512; const g = inv.getContext('2d'); g.translate(512, 512); g.rotate(Math.PI); g.drawImage(photos[0], 0, 0); catTex = new THREE.CanvasTexture(inv); catTex.colorSpace = THREE.SRGBColorSpace; filmMat.map = catTex; filmMat.needsUpdate = true; }
  hud.photos = photos;

  return {
    render(t) {
      if (Math.abs(t - 7.6) < 1e-4) t += 0.0005; // SwiftShader drops the mat triangle exactly at this time
      const [, cp1, ct1, fov] = camAt(t); const set = cp1[0] < 100 ? 0 : cp1[0] < 450 ? 1 : 2; show(set); const dark = lights(set, t); let fire = 0;
      if (set === 0) fire = bench(t); else if (set === 1) park(t); else { cat.userData.anim(t, 0); secRays.forEach((r, i) => r.userData.setK(seg(t, 33.58 + i * 0.05, 33.95 + i * 0.05))); const k = smooth(seg(t, 33.8, 34.35)); filmMat.color.setRGB(lerp(0.09, 1.0, k), lerp(0.05, 1.0, k), lerp(0.03, 1.0, k)); }
      fireL.intensity = fire * 8; if (set === 0 && t < 1.05) { const d = 0.55; key.intensity *= 1 - d * 0.8; lamp.intensity *= 0.5; hemi.intensity *= 0.55; scene.environmentIntensity *= 0.6; }
      if (eyes.visible) { const bl = Math.abs(t - 21.95) < 0.06 || Math.abs(t - 22.2) < 0.05; eyes.scale.y = bl ? 0.08 : 1; const lx = Math.sin(t * 7) * 0.028; eyes.userData.p.forEach((p, i) => (p.position.x = (i ? 1 : -1) * 0.12 + lx)); }
      // ---- grade ----
      const gu = grade.uniforms; gu.time.value = t; gu.tint.value.set(1.02 - dark * 0.06, 1.0 - dark * 0.01, 0.98 + dark * 0.12); gu.vignette.value = 0.12 + dark * 0.2 + (t < 1.05 ? 0.14 : 0); gu.sat.value = 1.06; gu.contrast.value = 0.97; gu.knee.value = 0.76; gu.grain.value = 0;
      const fl = (tt, w = 0.1, am = 0.2) => Math.max(0, 1 - Math.abs(t - tt) / w) * am; gu.flash.value = Math.max(fl(T.SNAP + 0.02, 0.16, 0.08), fl(34.5, 0.16, 0.08)); gu.vhs.value = t > T.REW && t < T.S1 ? 0.35 : 0;
      setSoftHighlights(soft, false); bloom.strength = set === 0 && t > 4.5 ? 0.1 : 0.16;
      // ---- camera ----
      const [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30)); cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov; const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]);
      if (!DBG) { const amp = 0.0035 * d; cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp; let pk = 0; for (const q0 of BEATS) if (t >= q0 && t < q0 + 0.8) pk = Math.max(pk, Math.exp(-(t - q0) * 6) * (1 - Math.exp(-(t - q0) * 40))); cam.fov = fov * (1 - 0.06 * pk); cam.rotateZ(Math.sin(t * 0.9) * 0.008); const sh = (wobble(t, T.BOOM, 9, 7) * 0.012 + wobble(t, T.PIERCE + 0.08, 10, 10) * 0.005) * d; cam.position.y += sh; cam.position.x += sh * 0.6; }
      else { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); sky.position.copy(cam.position); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), pa = fp.clone().project(cam), pb = fp.clone().project(camPrev); const vel = new THREE.Vector2((pb.x - pa.x) * 0.5, (pb.y - pa.y) * 0.5); if (vel.length() > 0.07) vel.setLength(0.07); if (t > T.FLY - 0.05 && t < T.LAND) vel.multiplyScalar(0.25); if (Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]) > 2.5) vel.set(0, 0);
      for (const c of CUTS) { const dd = t - c; if (dd > -0.07 && dd < 0.07) vel.set(0.06 * (1 - Math.abs(dd) / 0.07), 0); } const vl = vel.length(), ve = Math.max(0, vl - 0.012); if (vl > 0) vel.multiplyScalar(ve / vl); blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { set, a, b, A, B, hero, hero2, cat, OX, SX, SLX, CANX, CANZ, RX2, STUMP, BS, CX, BD, BH, BW, WIN, HOLE, FOIL, CANR, dark });
    },
  };
}
