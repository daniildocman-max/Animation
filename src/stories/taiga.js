// «Выживание в тайге» — стиль 4 (блочные персонажи), зимняя тайга, землянка под елью в разрезе, 9:16, 30 fps.
// Времена = времена озвучки (audio/taiga_voice.mp3). Хук 0–6,6 с: крупно замёрзшее лицо в метели → резкий отлёт
// в небо над бесконечной тайгой → герой бродит по кругу и возвращается к своим следам → вмерзает в лёд → лёд
// разлетается, и герой строит укрытие у большой ели. Дальше: расчистка снега, копание, лапник на стены и дно,
// «голая земля» (синий тон), костёр, отражатель из брёвен, тепло внутрь, «не ешь снег», банка на огне, марля,
// уют в землянке, выход на поляну, вертолёт спасателей с надписью «ПОДПИШИСЬ».
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", "st=секунды" (состояние на это время при текущей камере).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, block } from '../blocky.js';
import * as TX from '../tex.js';
import { TaigaHUD } from './taiga_hud.js';
import { makeShovel } from './well_models.js';
import { snowMap, snowBump } from './snowman_models.js';
import { V3, sm, shadowAll, makeSpruce, makeForest, lapnikMat, makeLapnikPanel, makeFire, animFire, makeReflector, makeCan, makeMug, makeGauze, makeStump, makeBeanie, makeBackpack, makeHeli } from './taiga_models.js';

export const DURATION = 44.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- раскладка: плоскость разреза z = 0, верх грунта y = 0, снег до y = SN ----------
const SN = 0.3;
const PIT = { x0: -0.9, x1: 1.9, y0: -2.1, zd: 2.2 }, STEP = { x0: -1.45, x1: -0.9, y0: -0.8, zd: 1.4 };
const CLR = { x0: -3.2, x1: 2.6, z0: -2.8 };            // расчищенный от снега прямоугольник (до z = 0)
const FIRE = V3(-2.0, 0, -0.9), REFL_X = -2.65;
const SPR = V3(0.1, 0, -3.4);                           // большая ель
const HC = V3(0, 0, -15.3), HR = 1.3, P0 = V3(0, SN, -14); // хук: круг блуждания
const FLOOR = PIT.y0 + 0.28;                                     // верх слоя лапника на дне
const T_LOOP0 = 2.1, T_LOOP1 = 5.24, T_ICE = 5.98, T_SHAT = 6.62, T_SITE = 6.92;
const digY = (t) => lerp(0, PIT.y0, smooth(seg(t, 10.95, 12.9)));
const clearK = (t) => smooth(seg(t, 10.15, 10.9));
const loopTh = (t) => { const u = seg(t, T_LOOP0, T_LOOP1); return Math.PI * 2 * (u < 0.08 ? u * u / 0.16 : u - 0.04) / 0.96; };
const loopPos = (th) => V3(HC.x + HR * Math.sin(th), SN, HC.z + HR * Math.cos(th));
const windInt = (t) => (t < 6.7 ? 7 * t : 7 * 6.7 + 0.5 * (t - 6.7));
const fallInt = (t) => (t < 6.7 ? 2.6 * t : 2.6 * 6.7 + 0.8 * (t - 6.7));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const ClampShader = { uniforms: { tDiffuse: { value: null } }, // NaN/Inf и пересвет → bloom не раздувает битый пиксель
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c.rgb)) || any(isinf(c.rgb))) c.rgb = vec3(0.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0); }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.0 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, frost: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, frost; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5), b=fract(sin(dot(i+vec2(1,0),vec2(127.1,311.7)))*43758.5), c=fract(sin(dot(i+vec2(0,1),vec2(127.1,311.7)))*43758.5), d=fract(sin(dot(i+vec2(1,1),vec2(127.1,311.7)))*43758.5); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0))));
      if (frost > 0.0) { float e = smoothstep(0.28, 0.62, length(d*vec2(1.0,0.62)) + (n2(vUv*vec2(18.0,32.0))-0.5)*0.12); c = mix(c, vec3(0.86,0.95,1.0), e * frost * 0.85); }
      c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- камера: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [0.15, 1.85, -12.4], [0, 1.62, -14], 40],
  [0.3, [0.12, 1.85, -12.5], [0, 1.62, -14], 40],
  [1.8, [2.5, 19, -6.0], [0, 0, -15], 50, 'out'],
  [2.05, [2.4, 18.4, -6.3], [0, 0, -15], 50],
  [2.75, [-2.3, 2.3, -12.4], [1.0, 0.9, -15.2], 46, 'whip'],
  [3.25, [0.0, 7.4, -11.0], [0, 0, -15.2], 46],
  [5.2, [0.3, 6.9, -11.3], [0, 0, -15.2], 46],
  [5.6, [2.0, 3.0, -10.5], [0, 0.95, -14.4], 44],
  [6.6, [1.6, 2.7, -10.9], [0, 1.0, -14.3], 44],
  [7.15, [0.35, 1.55, 5.0], [0.2, 0.75, -1.0], 46, 'whip'],
  [8.15, [0.35, 1.5, 4.7], [0.2, 0.75, -1.0], 46],
  [8.9, [0.9, 0.9, 7.2], [0.15, 3.5, -3.0], 52],
  [9.85, [1.1, 1.0, 7.3], [0.15, 3.1, -3.0], 52],
  [10.25, [0.7, 2.0, 4.6], [0.1, 0.25, -1.2], 46],
  [10.9, [0.6, 1.9, 4.6], [0.1, 0.25, -1.2], 46],
  [11.35, [0.6, 0.75, 5.5], [0.5, -0.7, -1.2], 46],
  [13.2, [0.5, 0.2, 5.2], [0.5, -1.0, -1.2], 46],
  [13.6, [0.6, -0.1, 4.9], [0.5, -1.05, -1.4], 46],
  [14.65, [0.55, -0.05, 4.8], [0.5, -1.05, -1.4], 46],
  [15.05, [1.0, 1.55, 5.8], [0.5, -0.3, -1.2], 46],
  [15.65, [0.9, 1.5, 5.6], [0.5, -0.3, -1.2], 46],
  [16.0, [0.7, 0.15, 4.7], [0.5, -1.3, -1.1], 46],
  [18.4, [0.6, 0.1, 4.5], [0.5, -1.3, -1.1], 46],
  [18.75, [0.3, -0.95, 3.3], [0.3, -1.55, -1.2], 44, 'whip'],
  [21.7, [0.3, -1.0, 3.0], [0.3, -1.55, -1.2], 44],
  [22.15, [-1.3, 0.95, 3.3], [-1.9, 0.25, -1.0], 46, 'whip'],
  [24.45, [-1.35, 0.9, 3.1], [-1.9, 0.25, -1.0], 46],
  [24.85, [-1.6, 1.2, 4.3], [-2.2, 0.35, -1.0], 46],
  [26.1, [-1.5, 1.15, 4.2], [-2.2, 0.35, -1.0], 46],
  [26.55, [-0.55, 0.75, 11.6], [-0.55, -0.35, -1.0], 48],
  [28.6, [-0.55, 0.7, 11.2], [-0.55, -0.35, -1.0], 48],
  [28.95, [-0.95, 1.35, 0.35], [-1.2, 1.0, -2.45], 44, 'whip'],
  [30.75, [-0.95, 1.33, 0.2], [-1.2, 1.0, -2.45], 44],
  [31.1, [-1.15, 0.85, 1.0], [-1.95, 0.35, -0.95], 40, 'whip'],
  [32.35, [-1.2, 0.8, 0.85], [-1.95, 0.35, -0.95], 40],
  [32.75, null, null, 34, 'whip'],   // макро марли — ключи ставятся в init по месту кружки
  [36.5, null, null, 34],
  [36.85, [0.45, -0.85, 3.6], [0.4, -1.4, -1.2], 44, 'whip'],
  [37.55, [0.45, -0.8, 3.5], [0.4, -1.4, -1.2], 44],
  [38.0, [3.4, 1.3, 6.6], [3.7, 0.4, -1.6], 48, 'whip'],
  [38.9, [4.4, 1.3, 5.0], [5.0, 0.9, -2.0], 48],
  [39.3, [5.9, 0.75, 1.4], [5.4, 2.6, -3.0], 52],
  [40.2, [6.2, 0.8, 1.7], [5.5, 3.0, -3.0], 54],
  [40.6, [8.8, 2.0, 5.0], [5.8, 2.6, -2.4], 50],
  [41.95, [8.5, 1.9, 4.6], [5.8, 2.6, -2.4], 50],
  [42.3, [5.6, 4.85, 2.6], [5.55, 5.2, -2.6], 44, 'whip'],
  [43.1, [5.55, 4.9, 2.4], [5.55, 5.2, -2.6], 44],
  [44.5, [1.8, 3.2, 13.5], [2.2, 1.6, -2.0], 50],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function camAt(t) {
  if (t <= CK[0][0]) return CK[0];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : b[4] === 'out' ? 1 - Math.pow(1 - u, 4) : smoother(u); return lerpK(a, b, k, t); } }
  return CK[CK.length - 1];
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xdde9f4, 40, 200);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- небо / свет ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(STYLE4.skyTop) }, hor: { value: new THREE.Color(STYLE4.skyHor) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x8a96a8, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-9, 18, 15); sun.target.position.set(0, -1, -5); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -14, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 4, 20); scene.add(frontFill);
  const fireL = new THREE.PointLight(0xff9a40, 0, 7, 1.4); fireL.position.set(FIRE.x, 0.55, FIRE.z); scene.add(fireL);

  // ---------- грунт в разрезе (мёрзлая земля) ----------
  const tSoil = TX.soil(7, '#8a6a4e');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const depthCol = (x, y) => { const c = new THREE.Color().lerpColors(new THREE.Color(0xe6dcd4), new THREE.Color(0x8a5a3a), clamp(-y / 3.5)); if (y > -0.25) c.lerp(new THREE.Color(0xf0f2f8), 0.35); if (y < -4.2 && y > -5.0) c.lerp(new THREE.Color(0x8a8278), 0.5); return c; };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x - Math.sign(x - (x0 + x1) / 2) * 0.001, y - Math.sign(y - (y0 + y1) / 2) * 0.001, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  const G = new THREE.Group(); scene.add(G);
  const HOLES = [{ x: [PIT.x0, PIT.x1], y: [PIT.y0, 0], zd: PIT.zd }, { x: [STEP.x0, STEP.x1], y: [STEP.y0, 0], zd: STEP.zd }];
  { const X0 = -60, X1 = 60, Y0 = -20, Y1 = 0, ZB = -16;
    const xs = [...new Set([X0, X1, ...HOLES.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, -4.2, -5.0, ...HOLES.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of HOLES) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = true; soil.receiveShadow = true; G.add(soil); }
  // камни и корни в срезе
  { const r = rng(21); const stoneM = sm(0x9a8f80, { roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, pad = 0.15) => HOLES.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
    for (let i = 0; i < 160; i++) { const x = -12 + r() * 24, y = -0.4 - Math.pow(r(), 1.2) * 8; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.07, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 30; i++) { let x = -10 + r() * 20, y = -0.05; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } if (pts.some((p) => inHole(p.x, p.y, 0.08))) continue; const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); } }
  const unitSoil = (y0) => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, (x, y) => depthCol(-99, y0 + y * 0.4)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const fillPit = unitSoil(-1.0), fillStep = unitSoil(-0.3);

  // ---------- снег ----------
  const sMap = snowMap(), sBump = snowBump(); sMap.repeat.set(1, 1); sBump.repeat.set(1, 1);
  const snowM = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, map: sMap, bumpMap: sBump, bumpScale: 1.2, roughness: 0.88 });
  const snowBox = (x0, x1, z0, z1, h = SN) => { const g = new THREE.BoxGeometry(x1 - x0, h, z1 - z0); g.translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.5) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); else if (ax > 0.5) uv.setXY(i, p.getZ(i) / 3, p.getY(i) / 3); else uv.setXY(i, p.getX(i) / 3, p.getY(i) / 3); }
    const m = new THREE.Mesh(g, snowM); m.receiveShadow = true; m.castShadow = false; G.add(m); return m; };
  const snowParts = [snowBox(-80, CLR.x0, -80, 0), snowBox(CLR.x1, 80, -80, 0), snowBox(CLR.x0, CLR.x1, -80, CLR.z0)];
  { const g = new THREE.PlaneGeometry(800, 700, 40, 40); g.rotateX(-Math.PI / 2); g.translate(0, SN, -430); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, snowM); m.receiveShadow = true; G.add(m); snowParts.push(m); }
  const frontSnow = (() => { const g = new THREE.PlaneGeometry(400, 200, 40, 20); g.rotateX(-Math.PI / 2); g.translate(0, SN, 100); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, snowM); m.receiveShadow = true; G.add(m); return m; })();
  const clrSnow = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), snowM); clrSnow.receiveShadow = true; scene.add(clrSnow);
  // сугробы-кочки на снегу
  { const r = rng(33); const bumpG = block(1, 1, 1, 0.3); for (let i = 0; i < 70; i++) { const x = -20 + r() * 40, z = -2.6 - r() * 22; if (Math.abs(x - SPR.x) < 3 && z > -6.5) continue; if (Math.hypot(x - HC.x, z - HC.z) < 3) continue; const m = new THREE.Mesh(bumpG, snowM); m.scale.set(0.5 + r() * 1.0, 0.18 + r() * 0.2, 0.4 + r() * 0.8); m.position.set(x, SN, z); m.rotation.y = r() * 3; m.receiveShadow = true; G.add(m); } }

  // ---------- лес ----------
  const trees = []; { const r = rng(77); let n = 0;
    for (let i = 0; i < 3000 && n < 280; i++) { const x = -55 + r() * 110, z = -75 + r() * 105;
      if (Math.hypot(x - HC.x, z - HC.z) < 4.3) continue; if (x > -5.5 && x < 3.4 && z > -7 && z < 3) continue; if (x > -2.5 && x < 5 && z > -13 && z < -3) continue; if (x > 2.5 && x < 12 && z > -10 && z < 3) continue; if (z > -3 && Math.abs(x) < 20) continue;
      if (trees.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.2)) continue; trees.push([x, z, 4.5 + r() * 4.5, i]); n++; } }
  G.add(makeForest(trees));
  const bigSpruce = makeSpruce(8, 5, 0.26, 0x2f6e3c, false); bigSpruce.position.copy(SPR); scene.add(bigSpruce);
  for (const [x, z, h, s] of [[-5.2, -5.0, 6.5, 41], [3.0, -7.6, 6.0, 43], [-7.5, -2.2, 7.0, 45], [12.6, -4.5, 7.2, 47], [-3.6, -9.5, 7.5, 49]]) { const t = makeSpruce(h, s); t.position.set(x, 0, z); scene.add(t); }

  // ---------- землянка: лапник на стенах, ветки на дне ----------
  const panels = []; const addPanel = (w, h, x, y, z, ry) => { const p = makeLapnikPanel(w, h); p.position.set(x, y, z); p.rotation.set(0, ry, (hash(panels.length * 3.1) - 0.5) * 0.06); scene.add(p); panels.push({ p, t0: 13.45 + panels.length * 0.055 }); return p; };
  for (const y of [-1.75, -1.05, -0.36]) for (const x of [-0.55, 0.15, 0.85, 1.55]) addPanel(0.68, 0.68, x, y, -PIT.zd + 0.045, 0);
  for (const y of [-1.75, -1.05, -0.36]) for (const z of [-1.65, -0.55]) addPanel(1.04, 0.68, PIT.x1 - 0.045, y, z, Math.PI / 2);
  for (const y of [-1.77, -1.13]) for (const z of [-1.65, -0.55]) addPanel(1.04, 0.62, PIT.x0 + 0.045, y, z, Math.PI / 2);
  addPanel(0.76, 0.74, PIT.x0 + 0.045, -0.41, -1.8, Math.PI / 2);
  const NB = 80; const branches = new THREE.InstancedMesh(block(0.5, 0.06, 0.16, 0.025), lapnikMat(), NB); branches.frustumCulled = false; branches.castShadow = true; branches.receiveShadow = true; scene.add(branches);
  const BR = []; { const r = rng(55); for (let i = 0; i < NB; i++) { const L = i / NB; BR.push({ x: -0.05 + r() * (PIT.x1 - 0.25),  z: -PIT.zd + 0.2 + r() * (PIT.zd - 0.35), y: PIT.y0 + 0.04 + L * (FLOOR - PIT.y0 - 0.05), ry: r() * 3.14, tx: (r() - 0.5) * 0.2, tz: (r() - 0.5) * 0.2, t0: 15.95 + L * 2.2 + r() * 0.1 }); } }

  // ---------- костёр, отражатель, банка, кружка, пень, марля ----------
  const fire = makeFire(); fire.position.copy(FIRE); scene.add(fire); const FU = fire.userData;
  const refl = makeReflector(1.7); refl.position.set(REFL_X, 0, FIRE.z); scene.add(refl); const RU = refl.userData;
  const can = makeCan(); scene.add(can); const CU = can.userData;
  const mug = makeMug(); scene.add(mug); const mug2 = makeMug(); scene.add(mug2); mug2.userData.water.scale.y = 7; mug2.userData.water.position.y = 0.04;
  const gauze = makeGauze(); scene.add(gauze);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 1, 5).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0x7ac4f0, roughness: 0.1, emissive: 0x2a6aa0, emissiveIntensity: 0.4 })); stream.frustumCulled = false; scene.add(stream);
  const heli = makeHeli(); scene.add(heli); const HU = heli.userData;

  // ---------- крыша землянки: брёвна вдоль z (в разрезе видны торцы), сверху лапник и снег ----------
  const roofLogs = []; { const lgM = sm(0x7a4e2a, { roughness: 0.85 }), endM = sm(0xd9b37c, { roughness: 0.8 });
    for (let i = 0; i < 15; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.5, 12), lgM); l.rotation.x = Math.PI / 2; l.position.set(PIT.x0 + 0.08 + i * 0.2, 0.1, -1.25); l.castShadow = l.receiveShadow = true;
      const e = new THREE.Mesh(new THREE.CircleGeometry(0.088, 12), endM); e.position.set(0, 1.251, 0); e.rotation.x = -Math.PI / 2; l.add(e); scene.add(l); roofLogs.push({ l, t0: 14.78 + i * 0.035 }); } }
  const roofLap = new THREE.Mesh(block(3.05, 0.09, 2.52, 0.04), lapnikMat()); roofLap.position.set((PIT.x0 + PIT.x1) / 2 + 0.05, 0.245, -1.27); roofLap.castShadow = roofLap.receiveShadow = true; scene.add(roofLap);
  const roofSnow = new THREE.Mesh(block(3.1, 0.2, 2.56, 0.09), snowM); roofSnow.position.set((PIT.x0 + PIT.x1) / 2 + 0.05, 0.38, -1.28); roofSnow.castShadow = roofSnow.receiveShadow = true; scene.add(roofSnow);
  // деревянные ступеньки у входа (внутри ямы)
  const stepsG = new THREE.Group(); { const wm = sm(0x8a5a32, { roughness: 0.85 }); for (const [x0, x1, y1] of [[PIT.x0 + 0.09, -0.25, PIT.y0 + 0.5], [PIT.x0 + 0.09, -0.58, PIT.y0 + 0.95]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - PIT.y0, 1.2), wm); b.position.set((x0 + x1) / 2, (PIT.y0 + y1) / 2, -0.75); b.castShadow = b.receiveShadow = true; stepsG.add(b); } } scene.add(stepsG);
  const pitL = new THREE.PointLight(0xff9a50, 0, 5, 1.3); pitL.position.set(0.3, -0.9, -1.9); scene.add(pitL);
  // ---------- частицы ----------
  const NF = 1600; const flakes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde8f4, emissiveIntensity: 0.4, roughness: 1 }), NF); flakes.frustumCulled = false; scene.add(flakes);
  const FL = []; { const r = rng(91); for (let i = 0; i < NF; i++) FL.push([r() * 12 - 6, r() * 9, r() * 12 - 6, 0.6 + r() * 0.8, r() * 6]); }
  const mkInst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m); return m; };
  const prints = mkInst(new THREE.BoxGeometry(0.11, 0.012, 0.17), sm(0xb8c8e0, { roughness: 1 }), 64);
  const iceM = new THREE.MeshStandardMaterial({ color: 0xaee0ff, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.1, depthWrite: false });
  const ice = new THREE.Mesh(block(1.0, 1.85, 0.85, 0.12), iceM); ice.geometry = ice.geometry.clone(); ice.geometry.translate(0, 0.925, 0); ice.renderOrder = 3; scene.add(ice);
  const shards = mkInst(block(0.14, 0.14, 0.14, 0.03), new THREE.MeshStandardMaterial({ color: 0xc8ecff, roughness: 0.1, emissive: 0x6aa8d8, emissiveIntensity: 0.3 }), 40);
  const puffs = mkInst(block(0.12, 0.12, 0.12, 0.04), snowM, 30);
  const clods = mkInst(new THREE.DodecahedronGeometry(0.05, 0), sm(0x8a5a3a, { roughness: 1, flatShading: true }), 30);
  const sparks = mkInst(new THREE.BoxGeometry(0.02, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: 0xffb03a, toneMapped: false }), 24);
  const steam = mkInst(block(0.06, 0.06, 0.06, 0.02), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 1 }), 14);
  const dirt = mkInst(new THREE.BoxGeometry(0.014, 0.01, 0.014), sm(0x4a3a2a, { roughness: 1 }), 40);
  const needles = mkInst(new THREE.BoxGeometry(0.05, 0.006, 0.007), sm(0x3a7a3a, { roughness: 1 }), 24);
  const heat = mkInst(block(0.15, 0.15, 0.15, 0.05), new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false }), 64); { const c = new THREE.Color(); for (let i = 0; i < 64; i++) heat.setColorAt(i, c.setHex([0xff8a2a, 0xffb84a, 0xffd86a][i % 3])); }
  const HEATP = [V3(-2.0, 0.45, -0.9), V3(-2.45, 0.55, -0.9), V3(-1.15, -0.3, -0.7), V3(0.5, -1.2, -1.0)];
  const confetti = mkInst(new THREE.PlaneGeometry(0.14, 0.22), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 120); { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 120; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); }

  // ---------- герой ----------
  // наш персонаж (как в «Бункере дома»): бирюзовая футболка с кармашком, каштановая «плита» волос, квадратные зелёные глаза
  const hero = new BlockyChar({ eyeStyle: 'square', top: 'tee', neck: 0.015, coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#4a4f58', sole: '#2a2c30', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#f2c49b' });
  hero.group.scale.setScalar(0.74); scene.add(hero.group);
  hero.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const skin0 = hero.M.skin.color.clone(), skinCold = new THREE.Color(0xa8c8ee);
  const holdIn = (obj, i, rx = -Math.PI / 2) => { hero.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const shovel = holdIn(makeShovel(), 1, 0.35);
  const snowball = holdIn(new THREE.Mesh(block(0.16, 0.14, 0.16, 0.05), snowM), 0, 0); snowball.position.set(0, -0.08, 0.06);
  const place = (x, y, z, ry) => { hero.group.position.set(x, y, z); hero.group.rotation.set(0, ry, 0); };

  // ---------- позы ----------
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.15, 0, 0] };
  const DIG = (ts, ph = 0) => { const sw = Math.sin((ts - ph) * 9); return { spine: [0.4 + sw * 0.15, 0, 0], armR: [1.0 + sw * 0.45, 0.1, 0], elbowR: 0.5, armL: [0.8 + sw * 0.45, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.05], legL: [0.35, 0.05], head: [-0.1, 0, 0] }; };
  const HUG = (ts, sh = 1) => { const j = Math.sin(ts * 47) * 0.04 * sh; return { armR: [1.1, -0.35, 0.6], elbowR: 1.9, armL: [1.1, -0.35, 0.6], elbowL: 1.9, spine: [0.12 + j, 0, j], head: [0.08, j * 2, 0] }; };
  const SITK = (ts, sh = 0) => { const j = Math.sin(ts * 47) * 0.035 * sh; return { legR: [1.25, 0.12], legL: [1.25, 0.12], kneeR: 1.7, kneeL: 1.7, hipY: -0.76, spine: [0.15 + j, 0, j], armR: [1.05, -0.2, 0.3], elbowR: 1.3, armL: [1.05, -0.2, 0.3], elbowL: 1.3, head: [0.05, j * 3, 0] }; };
  const SITO = { legR: [1.4, 0.18], legL: [1.4, 0.18], kneeR: 0.5, kneeL: 0.5, hipY: -0.8, spine: [-0.08, 0, 0] };
  const POUR = (k) => ({ ...KNEEL, armR: [1.15 * k + 0.1, 0.05, 0], elbowR: 0.12, armL: [0.15, 0.2, 0], elbowL: 0.5, head: [0.35 * k, 0, 0] });
  // место кружки и пня — под банкой в руке при наклоне (герой стоит на коленях, лицом к −x)
  const POUR_POS = V3(-1.2, 0, -2.45), TILT = 1.45;
  place(POUR_POS.x, 0, POUR_POS.z, -Math.PI / 2); hero.pose(POUR(1)); hero.group.updateMatrixWorld(true);
  const handP = new THREE.Vector3(); hero.hands[0].getWorldPosition(handP);
  const canAt = (hp, tilt) => { can.rotation.set(0, 0, tilt); can.position.set(hp.x + Math.sin(tilt) * 0.08, hp.y - Math.cos(tilt) * 0.08, hp.z + 0.07); can.updateMatrixWorld(true); }; // середина банки — в кулаке, ладонь обхватывает бок
  canAt(handP, TILT); const lip0 = can.localToWorld(V3(-0.075, 0.16, 0));
  const MUGP = V3(lip0.x - 0.07, Math.max(lip0.y - 0.28, 0.2), lip0.z); // верх кружки
  const stump = makeStump(Math.max(0.05, MUGP.y - 0.142)); stump.position.set(MUGP.x, 0, MUGP.z); scene.add(stump);
  mug.position.set(MUGP.x, stump.userData.h + 0.012, MUGP.z); gauze.position.set(MUGP.x, MUGP.y + 0.012, MUGP.z);
  for (const k of CK) if (!k[1]) { const c = V3(MUGP.x, MUGP.y - 0.02, MUGP.z); k[2] = [c.x, c.y + 0.02, c.z]; k[1] = k[0] < 34 ? [c.x + 0.25, c.y + 0.7, c.z + 1.75] : [c.x + 0.2, c.y + 0.65, c.z + 1.65]; k[2][1] += 0.12; k[2][0] += 0.1; }

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(ClampShader));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new TaigaHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [G, hero.group, gauze, stream] });
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();
  const setI = (im, i, p, rx, ry, rz, s) => { m4.compose(p, qq.setFromEuler(eu.set(rx, ry, rz)), tmp2.set(s, s, s)); im.setMatrixAt(i, m4); };

  // ---------- герой по времени ----------
  function heroUpdate(ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let cold = 0; shovel.visible = false; snowball.visible = false;
    let canHand = false, mugHand = false, iceK = 0, drink = 0;
    if (ts < T_LOOP0) { // хук: дрожит, обнимая себя
      place(P0.x, P0.y - 0.03, P0.z, ts < 1.95 ? 0 : lerp(0, Math.PI / 2, smooth(seg(ts, 1.95, 2.1)))); p = HUG(ts); f = { eyes: 'squeeze', mouth: Math.sin(ts * 30) > 0 ? 'wavy' : 'flat', brow: 'worried' }; cold = 0.8;
    } else if (ts < T_LOOP1) { // бродит по кругу
      const th = loopTh(ts), pos = loopPos(th); place(pos.x, SN - 0.03, pos.z, Math.atan2(Math.cos(th), -Math.sin(th))); p = { ...walkPose(ts * 11, 0.55, 0.5), head: [0, Math.sin(ts * 2.3) * 0.4, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'worried' }; cold = 0.6;
    } else if (ts < T_ICE) { // вернулся к своим следам
      place(P0.x, SN - 0.03, P0.z, lerp(Math.PI / 2, 0.4, smooth(seg(ts, T_LOOP1, T_LOOP1 + 0.3)))); p = { head: [0.45, Math.sin(ts * 5) * 0.35, 0], armR: [0.4, 0.3, 0], elbowR: 1.4, armL: [0.3, 0.3, 0], spine: [0.15, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; cold = 0.7;
    } else if (ts < T_SITE) { // вмерзает и лёд лопается
      place(P0.x, SN - 0.03, P0.z, 0.4); p = HUG(ts, ts < T_SHAT ? 0.2 : 1.5); f = ts < T_SHAT ? { eyes: 'squeeze', mouth: 'flat', brow: 'worried' } : { eyes: 'wide', mouth: 'o', brow: 'up' }; cold = 1; iceK = ts < T_SHAT ? smooth(seg(ts, T_ICE, T_ICE + 0.35)) : 0;
    } else if (ts < 8.2) { // «строй прямо здесь»
      place(0.25, SN - 0.03, -0.7, 0); shovel.visible = true; const k = smooth(seg(ts, 7.45, 7.65)), d = smooth(seg(ts, 7.72, 7.82));
      p = { armR: [0.3 + 1.0 * k - 0.6 * d, 0.15, 0], elbowR: 0.2, armL: [0.5 + 1.3 * k - 1.0 * d, -0.1, 0], elbowL: 0.4, spine: [0.25 * d, 0, 0], head: [0.15 * d, 0, 0] };
      f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; cold = 0.4 * (1 - seg(ts, 6.9, 8));
    } else if (ts < 10.05) { // смотрит на ель
      place(0.25, SN - 0.03, -0.7, lerp(0, Math.PI - 0.3, smooth(seg(ts, 8.25, 8.6)))); shovel.visible = true; p = { head: [-0.45, 0, 0], armR: [2.6, 0.2, 0], elbowR: 0.1, armL: [0.3, 0.1, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' };
      if (ts > 9.55) { const k = smooth(seg(ts, 9.55, 9.9)); place(0.25, SN - 0.03, -0.7, lerp(Math.PI - 0.3, 0.2, k)); p = mixPose(p, { armR: [0.3, 0.2, 0], armL: [0.3, 0.1, 0] }, k); f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < 10.92) { // расчищает снег
      place(0.3, SN * (1 - clearK(ts)) - 0.02, -1.0, -1.1); shovel.visible = true; p = DIG(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < 13.25) { // копает землянку
      place(0.5, Math.min(0, digY(ts)) + 0.0, -1.0, 0.5); shovel.visible = true; p = DIG(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 12.75) { p = { armR: [0.3, 0.2, 0], armL: [0.5, 0.1, 0], head: [-0.2, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < 15.65) { // обкладывает стены лапником
      const w = Math.sin(ts * 8); place(0.5, PIT.y0, -1.2, Math.PI - 0.5 + Math.sin(ts * 2) * 0.4); p = { armR: [2.2 + w * 0.3, 0.2, 0], elbowR: 0.5, armL: [2.0 - w * 0.3, 0.2, 0], elbowL: 0.6, head: [-0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin' };
      if (ts > 14.75) { place(0.5, PIT.y0, -1.2, lerp(Math.PI - 0.5, 0.2, smooth(seg(ts, 14.75, 14.95)))); p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [-0.45, 0, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; if (ts > 15.35) { p = { armR: [2.6, 0.3, 0], armL: [0.3, 0.3, 0], head: [-0.2, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    } else if (ts < 18.45) { // кидает ветки на дно
      const ph = ((ts - 15.95) * 1.6) % 1; const sw = ph < 0.4 ? smooth(ph / 0.4) : 1 - smooth((ph - 0.4) / 0.6); place(1.45, lerp(PIT.y0, FLOOR, seg(ts, 16.0, 18.2)), -1.1, -Math.PI / 2 + 0.25); p = { armR: [0.4 + sw * 1.4, 0.15, 0], elbowR: 0.6 - sw * 0.4, armL: [0.4 + sw * 1.4, 0.15, 0], elbowL: 0.6 - sw * 0.4, spine: [0.1 + sw * 0.35, 0, 0], head: [0.3, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 21.8) { // голая земля: сидит и мёрзнет
      place(0.3, PIT.y0, -1.1, 0.15); const c = smooth(seg(ts, 19.4, 21.3)); p = SITK(ts, 0.3 + c); f = { eyes: c > 0.4 ? 'squeeze' : 'open', mouth: Math.sin(ts * 30) > 0 ? 'wavy' : 'flat', brow: 'worried' }; cold = 0.2 + 0.8 * c;
    } else if (ts < 24.5) { // разводит костёр
      place(-1.45, 0, -1.75, -0.57); const pl1 = smooth(seg(ts, 22.3, 22.5)) * (1 - smooth(seg(ts, 22.55, 22.75))), pl2 = smooth(seg(ts, 23.85, 24.0)) * (1 - smooth(seg(ts, 24.1, 24.3)));
      p = { ...KNEEL, spine: [0.35 + 0.25 * (pl1 + pl2), 0, 0], armR: [0.7 + 0.7 * (pl1 + pl2), 0.1, 0], elbowR: 0.5, armL: [0.7 + 0.7 * (pl1 + pl2), -0.1, 0], elbowL: 0.5, head: [0.25, 0, 0] }; f = { eyes: 'half', mouth: ts > 22.6 && ts < 22.85 ? 'o' : 'grin' };
      if (ts > 22.85) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 26.2) { // показывает на отражатель
      place(-1.5, 0, -2.2, -1.1); p = { armR: [1.5, 0.1, 0], elbowR: 0.1, armL: [0.2, 0.1, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' };
      if (ts > 25.7) { p = { armR: [1.5, 0.3, 0], elbowR: 1.8, armL: [0.2, 0.1, 0] }; }
    } else if (ts < 28.7) { // греется в землянке
      place(0.35, FLOOR, -1.1, -1.1); p = { ...SITO, armR: [0.8, 0.4, 0], elbowR: 0.4, armL: [0.8, 0.4, 0], elbowL: 0.4 }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 30.8) { // хочет съесть снег
      place(-1.2, 0, -2.45, 0); snowball.visible = ts > 29.0 && ts < 30.35;
      if (ts < 29.0) { const k = smooth(seg(ts, 28.72, 28.95)); p = { spine: [0.9 * k, 0, 0], armR: [1.2 * k, 0.1, 0], elbowR: 0.3, hipY: -0.15 * k, kneeR: 0.4 * k, kneeL: 0.4 * k, head: [0.3 * k, 0, 0] }; f = { eyes: 'half', mouth: 'smile' }; }
      else if (ts < 29.45) { const k = smooth(seg(ts, 29.0, 29.35)); p = { spine: [0.9 * (1 - k), 0, 0], armR: [1.2 + 0.6 * k, 0.15, -0.3 * k], elbowR: 0.3 + 1.7 * k, hipY: -0.15 * (1 - k), kneeR: 0.4 * (1 - k), kneeL: 0.4 * (1 - k) }; f = { eyes: 'happy', mouth: 'open' }; }
      else { const j = Math.sin(ts * 47) * 0.04; p = { armR: [1.8, 0.15, -0.3], elbowR: 2.0, spine: [j, 0, j], head: [0, j * 3, 0], armL: [0.5, 0.4, 0], elbowL: 1.5 }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; cold = 0.6 * smooth(seg(ts, 29.5, 29.9));
        if (ts > 30.3) { p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, -0.3, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; } }
    } else if (ts < 32.38) { // ставит банку на огонь
      place(-1.45, 0, -1.75, -0.57); const k = smooth(seg(ts, 30.9, 31.25)) * (1 - smooth(seg(ts, 31.3, 31.5))); canHand = ts < 31.3;
      p = { ...KNEEL, spine: [0.3 + 0.3 * k, 0, 0], armR: [0.9 + 0.6 * k, 0.1, 0], elbowR: 0.4, armL: [0.5, -0.1, 0], elbowL: 0.9, head: [0.25, 0, 0] }; f = { eyes: 'half', mouth: 'grin' };
      if (ts > 31.5) { p = { ...KNEEL, spine: [0.3, 0, 0], armR: [0.6, 0.3, 0], elbowR: 1.4, armL: [0.6, 0.3, 0], elbowL: 1.4, head: [0.3, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' }; }
    } else if (ts < 36.6) { // процеживает
      place(POUR_POS.x, 0, POUR_POS.z, -Math.PI / 2); const k = smooth(seg(ts, 32.38, 32.75)); p = POUR(k); canHand = true; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
      if (ts > 35.6) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 37.6) { // уют: пьёт воду
      place(0.45, FLOOR, -1.2, 0.1); const d = Math.sin(seg(ts, 36.85, 37.45) * Math.PI); mugHand = true; drink = d; p = { ...SITO, armR: [0.75 + 0.75 * d, 0.05, 0.35], elbowR: 1.55 + 0.55 * d, armL: [0.4, 0.4, 0], head: [-0.25 * d, 0, 0] }; f = { eyes: d > 0.3 ? 'happy' : 'half', mouth: 'smile' };
    } else if (ts < 39.0) { // выбирается и идёт на поляну
      if (ts < 37.95) { const k = smooth(seg(ts, 37.6, 37.72)); place(lerp(0.45, 0.2, seg(ts, 37.72, 37.95)), FLOOR, -1.2, lerp(0.1, -Math.PI / 2, k)); p = ts < 37.72 ? mixPose(SITO, {}, k) : walkPose(ts * 11, 0.5, 0.3); }
      else { const A = V3(2.9, SN, -1.6), B = V3(5.3, SN, -2.0); const u = smooth(seg(ts, 37.95, 38.95)); place(lerp(A.x, B.x, u), SN - 0.03, lerp(A.z, B.z, u), Math.atan2(B.x - A.x, B.z - A.z)); p = ts < 38.95 ? walkPose(ts * 11, 0.55, 0.4) : {}; }
      f = { eyes: 'happy', mouth: 'grin' };
    } else { // ждёт спасателей, машет; потом радуется
      const k = smooth(seg(ts, 39.0, 39.25)); place(5.3, SN - 0.03, -2.0, lerp(1.25, 0.15, k)); const w = Math.sin(ts * 12); p = { armR: [2.7 + 0.25 * w, 0.4 + 0.2 * w, 0], elbowR: 0.3, armL: [2.7 - 0.25 * w, 0.4 - 0.2 * w, 0], elbowL: 0.3, head: [-0.35, 0, 0] }; f = { eyes: 'open', mouth: 'open', brow: 'up' };
      if (ts > 40.3) f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 41.3 && ts < 42.25) { const j = Math.abs(Math.sin((ts - 41.3) * 6.5)); hero.group.position.y += j * 0.35; p = { armR: [2.8, 0.5, 0], elbowR: 0.2, armL: [2.8, 0.5, 0], elbowL: 0.2, legR: [0.4 * j, 0.1], legL: [0.4 * j, 0.1], kneeR: 0.8 * j, kneeL: 0.8 * j, head: [-0.2, 0, 0] }; }
      if (ts > 42.25) { p = { armR: [2.4, 0.3, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], head: [-0.3, 0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    }
    hero.pose(p); hero.setFace(f); hero.M.skin.color.copy(skin0).lerp(skinCold, cold * 0.55);
    return { canHand, mugHand, iceK, drink };
  }

  return {
    render(t) {
      const ts = DBT || t; const [, cpos] = camAt(t);
      // ---- небо, туман: метель в хуке ----
      const bl = 1 - smooth(seg(ts, 6.7, 7.1));
      skyMat.uniforms.top.value.setHex(STYLE4.skyTop).lerp(new THREE.Color(0xa8c0d8), bl * 0.55); skyMat.uniforms.hor.value.setHex(STYLE4.skyHor).lerp(new THREE.Color(0xe8f0f6), bl * 0.5);
      scene.fog.color.copy(skyMat.uniforms.hor.value); scene.fog.near = lerp(40, 9, bl); scene.fog.far = lerp(200, 70, bl);
      frontFill.intensity = cpos[1] < 0.8 && cpos[2] > -0.3 ? 0.8 : 0.15; frontSnow.visible = ts < T_SITE;
      // ---- снег: расчистка, яма, ступень ----
      setBox(clrSnow, CLR.x0, CLR.x1, 0, SN * (1 - clearK(ts)), CLR.z0, 0);
      setBox(fillPit, PIT.x0, PIT.x1, PIT.y0, Math.min(0, digY(ts)), -PIT.zd, 0);
      setBox(fillStep, STEP.x0, STEP.x1, STEP.y0, lerp(0, STEP.y0, smooth(seg(ts, 12.75, 13.1))), -STEP.zd, 0);
      // ---- лапник ----
      for (const P of panels) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.3), 2.0); P.p.visible = k > 0.001; P.p.scale.setScalar(Math.max(0.001, k)); }
      // ---- крыша, ступеньки ----
      for (const R of roofLogs) { const u = seg(ts, R.t0, R.t0 + 0.16); R.l.visible = u > 0; R.l.position.y = 0.1 + (1 - u * u) * 0.8; }
      { const k = easeOutBack(seg(ts, 15.3, 15.45), 1.6); roofLap.visible = k > 0.001; roofLap.scale.set(1, Math.max(0.001, k), 1); const k2 = smooth(seg(ts, 15.45, 15.65)); roofSnow.visible = k2 > 0.001; roofSnow.scale.set(1, Math.max(0.001, k2), 1); roofSnow.position.y = 0.29 + 0.09 * k2; }
      stepsG.visible = ts > 13.1;
      const bare = ts > 18.5 && ts < 21.8;
      { branches.visible = ts > 15.9 && !bare; if (branches.visible) for (let i = 0; i < NB; i++) { const b = BR[i]; const u = seg(ts, b.t0, b.t0 + 0.25); const y = u < 1 ? lerp(FLOOR + 0.75, b.y, u * u) : b.y; setI(branches, i, tmp.set(b.x, y, b.z), b.tx + (1 - u) * 2, b.ry + (1 - u) * 3, b.tz, u > 0 ? 1 : 0.001); } branches.instanceMatrix.needsUpdate = true; }
      // ---- костёр, отражатель ----
      const fireOn = ts > 22.2; fire.visible = fireOn; FU.sticks.visible = ts > 22.45; FU.logs.visible = ts > 23.95;
      if (fireOn) { const sk = easeOutBack(seg(ts, 22.45, 22.7), 1.8); FU.sticks.scale.setScalar(Math.max(0.001, sk)); const lk = seg(ts, 23.95, 24.25); FU.logs.position.y = (1 - lk * lk) * 0.6; }
      const fk = ts < 22.8 ? 0 : ts < 24.0 ? 0.55 * easeOutBack(seg(ts, 22.8, 23.0), 2) : lerp(0.55, 1, seg(ts, 24.0, 24.4)); animFire(fire, t, fk);
      fireL.intensity = fk * (2.2 + 0.35 * Math.sin(t * 17) + 0.2 * Math.sin(t * 29));
      refl.visible = ts > 24.5; RU.stakes.forEach((s) => s.scale.set(1, Math.max(0.001, easeOutBack(seg(ts, 24.55, 24.8), 1.6)), 1));
      RU.logs.forEach((l, i) => { const t0 = 24.85 + i * 0.28; const u = seg(ts, t0, t0 + 0.25); l.visible = u > 0; l.position.y = l.userData.y0 + (1 - u * u) * 1.4; });
      // ---- герой ----
      const hs = heroUpdate(ts); hero.group.updateMatrixWorld(true);
      // ---- лёд ----
      ice.visible = hs.iceK > 0.001; if (ice.visible) { ice.position.set(P0.x, SN - 0.04, P0.z); ice.rotation.y = 0.4; ice.scale.set(1, hs.iceK, 1); }
      { const on = ts > T_SHAT && ts < 7.4; shards.visible = on; if (on) { const u = ts - T_SHAT; for (let i = 0; i < 40; i++) { const a = hash(i) * 6.28, v = 2 + hash(i * 3) * 3; setI(shards, i, tmp.set(P0.x + Math.cos(a) * v * u * 0.6, SN + 0.2 + hash(i * 5) * 1.6 + (2.5 + hash(i * 7) * 2) * u - 4.9 * u * u, P0.z + Math.sin(a) * v * u * 0.6), u * 6 + i, u * 4, 0, 0.5 + hash(i * 9) * 0.8); } shards.instanceMatrix.needsUpdate = true; } }
      // ---- следы ----
      { const on = ts > T_LOOP0 && ts < T_SITE; prints.visible = on; if (on) { const thH = ts > T_LOOP1 ? Math.PI * 2 : loopTh(ts); for (let i = 0; i < 64; i++) { const th = (i + 0.5) / 64 * Math.PI * 2; const pos = loopPos(th); const tx = Math.cos(th), tz = -Math.sin(th); const sd = i % 2 ? 1 : -1; const vis = th < thH - 0.15;
        setI(prints, i, tmp.set(pos.x - tz * 0.09 * sd, SN + 0.004, pos.z + tx * 0.09 * sd), 0, Math.atan2(tx, tz), 0, vis ? 1 : 0.001); } prints.instanceMatrix.needsUpdate = true; } }
      // ---- снег из-под лопаты, комья ----
      { const on = ts > 10.15 && ts < 10.95; puffs.visible = on; if (on) { for (let i = 0; i < 30; i++) { const u = ((ts * 1.5 + hash(i)) % 1); setI(puffs, i, tmp.set(0.0 - u * (1.8 + hash(i * 3) * 1.2), SN + (2.2 + hash(i * 5)) * u - 4.9 * u * u + 0.1, -1.0 + (hash(i * 7) - 0.5) * 1.2), i, i, 0, 0.6 + hash(i * 2) * 0.8); } puffs.instanceMatrix.needsUpdate = true; } }
      { const on = ts > 10.95 && ts < 12.85; clods.visible = on; if (on) { const o = V3(0.5, digY(ts) + 0.1, -1.0); for (let i = 0; i < 30; i++) { const u = ((ts * 1.4 + hash(i)) % 1); const v = V3((hash(i * 3) - 0.5) * 2.6, 2.6 + hash(i * 5) * 1.2, -0.3 - hash(i * 7) * 0.8);
        setI(clods, i, tmp.set(o.x + v.x * u, o.y + v.y * u - 4.9 * u * u, Math.min(-0.08, o.z + v.z * u)), i + ts * 3, i * 2, 0, 0.9); } clods.instanceMatrix.needsUpdate = true; } }
      { const on = fk > 0.1; sparks.visible = on; if (on) { for (let i = 0; i < 24; i++) { const u = ((t * 0.8 + hash(i)) % 1); setI(sparks, i, tmp.set(FIRE.x + Math.sin(i + t * 2) * 0.15 * u, 0.3 + u * 1.3, FIRE.z + Math.cos(i * 1.7 + t) * 0.15 * u), 0, 0, 0, Math.max(0.001, 1 - u)); } sparks.instanceMatrix.needsUpdate = true; } }
      // ---- банка ----
      { can.visible = hs.canHand || (ts > 31.3 && ts < 32.38); const mk = smooth(seg(ts, 31.5, 32.3));
        if (hs.canHand) { hero.hands[0].getWorldPosition(tmp); canAt(tmp, ts > 32.38 ? TILT * smooth(seg(ts, 32.45, 32.85)) * (1 - smooth(seg(ts, 36.2, 36.5))) : 0); }
        else if (can.visible) { can.position.set(FIRE.x, 0.17, FIRE.z); can.rotation.set(0, 0.3, 0); }
        const melted = ts > 31.3 ? mk : 0; CU.snow.visible = melted < 0.98 && ts < 32.38; CU.snow.scale.set(1 - melted * 0.15, Math.max(0.02, 1 - melted), 1 - melted * 0.15); CU.snow.position.y = 0.02 + 0.08 * Math.max(0.02, 1 - melted);
        const wl = ts < 31.3 ? 0 : ts < 32.38 ? melted * 5 : lerp(5, 0.5, smooth(seg(ts, 32.9, 36.2))); CU.water.visible = wl > 0.05; CU.water.scale.y = Math.max(0.05, wl); CU.water.position.y = 0.006 + 0.01 * wl; }
      { const on = ts > 31.7 && ts < 32.4 && can.visible; steam.visible = on; if (on) { for (let i = 0; i < 14; i++) { const u = ((t * 0.9 + hash(i)) % 1); setI(steam, i, tmp.set(can.position.x + Math.sin(i * 2 + t * 3) * 0.05, can.position.y + 0.18 + u * 0.55, can.position.z + Math.cos(i * 3 + t * 2) * 0.05), t, i, 0, Math.max(0.001, (1 - u) * 1.3)); } steam.instanceMatrix.needsUpdate = true; } }
      // ---- марля, струя, грязь ----
      { const pour = ts > 32.88 && ts < 36.2; stream.visible = pour && can.visible; const lip = can.localToWorld(V3(-0.075, 0.16, 0));
        if (stream.visible) { const tgt = V3(MUGP.x, MUGP.y - 0.02, MUGP.z); const d = tgt.clone().sub(lip); stream.position.copy(lip); stream.quaternion.setFromUnitVectors(V3(0, -1, 0), d.clone().normalize()); stream.scale.set(1 + Math.sin(t * 40) * 0.1, d.length(), 1); }
        const sag = 0.3 + 0.7 * smooth(seg(ts, 32.9, 33.4)); gauze.userData.setSag(sag);
        const dk = seg(ts, 33.3, 36.0); dirt.visible = needles.visible = ts > 33.3 && ts < 44; for (let i = 0; i < 40; i++) { const a = hash(i) * 6.28, r = Math.sqrt(hash(i * 3)) * 0.055; setI(dirt, i, tmp.set(MUGP.x + Math.cos(a) * r, MUGP.y + 0.012 - sag * 0.05 * Math.cos(r / 0.07 * Math.PI / 2) + 0.006, MUGP.z + Math.sin(a) * r), 0, i, 0, i / 40 < dk ? 1 : 0.001); }
        for (let i = 0; i < 24; i++) { const a = hash(i * 1.7) * 6.28, r = Math.sqrt(hash(i * 5.3)) * 0.05; setI(needles, i, tmp.set(MUGP.x + Math.cos(a) * r, MUGP.y + 0.012 - sag * 0.05 * Math.cos(r / 0.07 * Math.PI / 2) + 0.008, MUGP.z + Math.sin(a) * r), 0, hash(i * 9) * 3, 0.1, i / 24 < dk ? 1 : 0.001); }
        dirt.instanceMatrix.needsUpdate = true; needles.instanceMatrix.needsUpdate = true;
        mug.userData.water.scale.y = 1 + 7 * smooth(seg(ts, 33.0, 36.2)); mug.userData.water.position.y = 0.006 + 0.005 * mug.userData.water.scale.y; }
      { const on = ts > 32.3; stump.visible = mug.visible = gauze.visible = on; }
      // кружка в руке (уют)
      { mug2.visible = hs.mugHand; if (hs.mugHand) { // ручка кружки — в кулаке правой руки, корпус к центру тела; при глотке кружка наклоняется ко рту
          const hp = hero.hands[0].localToWorld(V3(0, 0.02, 0.0)); const ry = hero.group.rotation.y; const dIn = V3(Math.cos(ry), 0, -Math.sin(ry));
          qq.setFromAxisAngle(dIn, -1.0 * hs.drink); mug2.quaternion.copy(qq).multiply(new THREE.Quaternion().setFromEuler(eu.set(0, ry + Math.PI, 0)));
          const off = V3(-0.112, -0.065, 0).applyQuaternion(mug2.quaternion); mug2.position.copy(hp).add(off.multiplyScalar(-1)).sub(V3(0, 0, 0)); mug2.position.copy(hp).sub(V3(-0.112, 0.065, 0).applyQuaternion(mug2.quaternion)); } }
      // ---- вертолёт ----
      { const on = ts > 39.1; heli.visible = on; if (on) { const A = V3(-34, 17, -48), B = V3(5.8, 5.3, -2.6); const u = easeOut(seg(ts, 39.1, 40.55)); heli.position.lerpVectors(A, B, u); heli.position.y += Math.sin(t * 1.7) * 0.08 * u;
        const dir = B.clone().sub(A); heli.rotation.set(0, lerp(-Math.atan2(dir.z, dir.x), 0, smooth(seg(ts, 40.0, 40.7))), lerp(-0.22, 0, smooth(seg(ts, 40.0, 40.7))) + Math.sin(t * 1.3) * 0.02);
        HU.rotor.rotation.y = t * 38; HU.tail.rotation.z = t * 50; HU.beacon.visible = Math.sin(t * 9) > 0; const L = 3.4 * smooth(seg(ts, 40.6, 41.3)); HU.ladder.visible = L > 0.02; HU.ladder.scale.set(1, Math.max(0.01, L), 1); HU.ladder.rotation.x = Math.sin(t * 1.9) * 0.04; } }
      // ---- тепло: от костра на отражатель, через вход внутрь ----
      { const hk = (smooth(seg(ts, 26.2, 26.6)) * (1 - smooth(seg(ts, 28.5, 28.7))) + smooth(seg(ts, 36.6, 36.85)) * (1 - smooth(seg(ts, 37.55, 37.7)))) ; heat.visible = hk > 0.01;
        if (heat.visible) { for (let i = 0; i < 64; i++) { const u = ((t * 0.55 + hash(i * 1.37)) % 1); const L = u * 3; const sgi = Math.min(2, Math.floor(L)); const v = L - sgi; const p = tmp.lerpVectors(HEATP[sgi], HEATP[sgi + 1], v);
          p.x += Math.sin(t * 5 + i) * 0.06; p.y += Math.sin(t * 4 + i * 2) * 0.08 + (hash(i * 3) - 0.5) * 0.3; p.z += (hash(i * 7) - 0.5) * 0.7; setI(heat, i, p, t * 2 + i, t + i, 0, Math.max(0.001, Math.sin(u * Math.PI) * hk * (0.8 + hash(i * 5) * 0.6))); } heat.instanceMatrix.needsUpdate = true; } }
      pitL.intensity = ts > 24.0 ? (ts > 26.3 ? 1.3 : 0.6) * (1 + 0.1 * Math.sin(t * 13)) : 0;
      // ---- конфетти ----
      { const on = ts > 41.3; confetti.visible = on; if (on) { for (let i = 0; i < 120; i++) { const u = ((ts - 41.3) * 0.3 + hash(i * 2.3)) % 1; setI(confetti, i, tmp.set(5.3 + (hash(i) - 0.5) * 9 + Math.sin(ts * 2 + i) * 0.4, 5 - u * 6, -2.0 - hash(i * 7) * 3 + 1.0), ts * 4 + i, ts * 3 + i, 0, 1); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- снегопад вокруг камеры ----
      { const [, , ctg] = camAt(t); const cx = ctg[0], cy = ctg[1], cz = ctg[2]; const wi = windInt(t), fi = fallInt(t); const big = bl > 0.5;
        for (let i = 0; i < NF; i++) { const F = FL[i]; const x = cx + ((F[0] + wi * F[3] + Math.sin(t * 1.3 + F[4]) * 0.3) % 12 + 18) % 12 - 6, y = cy - 3 + ((F[1] - fi * F[3]) % 9 + 9) % 9, z = cz + F[2] + Math.cos(t + F[4]) * 0.2;
          const hide = y < SN - 0.05 || (!big && i % 2 === 1); setI(flakes, i, tmp.set(x, y, z), F[4], F[4] * 2, 0, hide ? 0.001 : (big ? 1.3 : 1)); } flakes.instanceMatrix.needsUpdate = true; }
      // ---- цвет ----
      grade.uniforms.time.value = t;
      const freeze = smooth(seg(ts, T_ICE, T_ICE + 0.3)) * (1 - smooth(seg(ts, T_SHAT, T_SHAT + 0.2)));
      const flashBack = smooth(seg(ts, 18.5, 18.75)) * (1 - smooth(seg(ts, 21.6, 21.8)));
      const warm = smooth(seg(ts, 26.3, 26.8)) * (1 - smooth(seg(ts, 28.5, 28.7))) + smooth(seg(ts, 36.6, 36.9)) * (1 - smooth(seg(ts, 37.5, 37.7)));
      const coldT = bl * 0.6 + freeze * 0.4 + flashBack * 0.7;
      grade.uniforms.sat.value = STYLE4.sat + 0.05 - flashBack * 0.35 - freeze * 0.2;
      grade.uniforms.tint.value.set(1 - coldT * 0.1 + warm * 0.06, 1 - coldT * 0.02 + warm * 0.01, 1 + coldT * 0.1 - warm * 0.05);
      grade.uniforms.frost.value = Math.max(bl * 0.45 * (1 - seg(ts, 0.35, 1.4) * 0.6), freeze, flashBack * smooth(seg(ts, 20.4, 21.4)) * 0.45);
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T_SHAT - 0.03) / 0.1) * 0.18;
      // ---- камера ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (t < 0.4 ? Math.sin(t * 60) * 0.006 : 0) + (ts > T_SHAT && ts < T_SHAT + 0.4 ? wobble(ts, T_SHAT, 9, 7) * 0.05 : 0) + (ts > 7.76 && ts < 8.1 ? wobble(ts, 7.76, 10, 9) * 0.025 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += t < 0.4 ? Math.cos(t * 53) * 0.005 : 0; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render();
      // ---- HUD ----
      hero.group.updateMatrixWorld(true);
      const loopPts = []; if (ts > 3.2 && ts < 5.95) { const thH = ts > T_LOOP1 ? Math.PI * 2 : loopTh(ts); for (let i = 0; i <= 28; i++) loopPts.push(loopPos(thH * i / 28).add(V3(0, 0.02, 0))); }
      const heroC = new THREE.Vector3(); hero.spine.getWorldPosition(heroC);
      const lipSnow = new THREE.Vector3(); snowball.getWorldPosition(lipSnow);
      const canP = new THREE.Vector3(); can.getWorldPosition(canP); canP.y += 0.12;
      const heliP = heli.position.clone();
      hud.draw(t, cam, { hero, loop: loopPts.length > 1 ? loopPts : null, prints0: loopPos(0.25).add(V3(0, 0.02, 0)), heroC, spruceTop: V3(SPR.x, 6.5, SPR.z), lowBranch: V3(SPR.x + 1.8, 2.15, SPR.z + 1.6),
        pitC: V3(0.5, -1.1, -1.0), entC: V3(-1.1, -0.35, -0.7), roofP: V3(0.6, 0.5, -0.2), wallP: V3(0.5, -0.7, -2.15), wallHit: [V3(-0.4, 0.5, -0.3), V3(0.5, 0.5, -0.3), V3(1.4, 0.5, -0.3)], floorP: V3(0.8, FLOOR - 0.1, -0.3), heroSeat: V3(0.3, PIT.y0 + 0.15, -1.1),
        fireC: V3(FIRE.x, 0.25, FIRE.z), reflC: V3(REFL_X, 0.6, FIRE.z), snowball: lipSnow, canP, gauzeP: V3(MUGP.x, MUGP.y, MUGP.z), heliOn: heli.visible, heliP });
    },
  };
}
