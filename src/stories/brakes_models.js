// Модели для «Отказали тормоза» (стиль 4): блочная легковушка с «вскрытием» (правый борт снимается, кузов поднимается,
// видны педали, рычаг КПП, ручник, замок зажигания, аварийка, двигатель, тормозная магистраль), грузовик, барьер, знаки.
// Машина: перед = +x, верх = +y, правый борт (пассажир) = +z; начало координат — на дороге под центром машины.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, lerp, clamp } from '../lib.js';
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const sm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
export const metal = (c, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.55 });
export const RB = (w, h, d, r = 0.03, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
export function rb(p, w, h, d, m, x = 0, y = 0, z = 0, r = 0.03) { const o = new THREE.Mesh(RB(w, h, d, r), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }
export function rod(p, a, b, w, m) { const o = rb(p, w, a.distanceTo(b) + w * 0.6, w, m, 0, 0, 0, w * 0.35); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); return o; }
export function plane(p, w, h, tex, x, y, z, ry = 0, o = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -2, ...o })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; p.add(m); return m; }
const label = (str, w, h, bg, fg, size, extra) => canvasTex(w, h, (g) => { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, h * 0.12); g.fill(); if (extra) extra(g, w, h); g.fillStyle = fg; g.font = `800 ${size}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, w / 2, h / 2 + size * 0.05); });

// ---------- размеры салона (нужны позам героя) ----------
export const CAR = { W: 1.96, hip: V3(-0.3, 0.74, -0.45), wheelC: V3(0.21, 1.05, -0.45), wheelR: 0.185, wheelA: 0.55, key: V3(0.41, 0.93, -0.13), haz: V3(0.425, 1.0, 0.16),
  gear: V3(-0.03, 0.56, 0.0), gearL: 0.27, hb: V3(-0.64, 0.62, 0.02), hbL: 0.4, floor: 0.36, hinge: V3(0.5, 0.86, 0), pedals: { clutch: -0.7, brake: -0.44, gas: -0.27 } };
export const GATE = { 5: [0.075, 0.07], 4: [-0.075, 0.0], 3: [0.075, 0.0], 2: [-0.075, -0.07], 1: [0.075, -0.07], 0: [0, 0] }; // передача → (dx, dz) рукоятки

export function makeCar(col = 0xe5382a) {
  const g = new THREE.Group(), U = {}; const hw = CAR.W / 2;
  const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }), white = sm(0xf4f2ea, { roughness: 0.4 });
  const dark = sm(0x33373f, { roughness: 0.75 }), chrome = metal(0xd4d9de, 0.25), inner = sm(0x737b8a, { roughness: 0.8 }), dash = sm(0x646d80, { roughness: 0.7 }), seatM = sm(0xd9a566, { roughness: 0.8 }), steel = metal(0x8d959e, 0.4);
  // ---------- шасси ----------
  const ch = U.chassis = new THREE.Group(); g.add(ch);
  rb(ch, 2.5, 0.07, 1.78, inner, -0.95, CAR.floor - 0.035, 0, 0.02);                    // пол сзади и посередине
  rb(ch, 0.5, 0.07, 1.05, inner, 0.53, CAR.floor - 0.035, 0.365, 0.02); rb(ch, 0.5, 0.07, 0.3, inner, 0.53, CAR.floor - 0.035, -0.74, 0.02); // пол у ног справа и слева
  U.floorHole = rb(ch, 0.5, 0.07, 0.45, inner, 0.53, CAR.floor - 0.035, -0.375, 0.02);    // кусок под педалью тормоза (вылетает)
  for (const s of [-1, 1]) rb(ch, 3.9, 0.12, 0.12, steel, 0, 0.3, s * 0.52, 0.03);        // лонжероны
  for (const x of [1.36, -1.34]) rb(ch, 0.1, 0.1, 1.6, steel, x, 0.36, 0, 0.03);
  // двигатель
  const en = U.engine = new THREE.Group(); en.position.set(1.42, 0.55, 0); ch.add(en);
  rb(en, 0.62, 0.36, 0.86, metal(0x7d858e, 0.45), 0, 0, 0, 0.05); rb(en, 0.4, 0.1, 0.9, sm(0x3a6ad0), 0, 0.22, 0, 0.03);
  U.pistons = [0, 1, 2, 3].map((i) => { const p = rb(en, 0.17, 0.2, 0.15, chrome, 0, 0.3, -0.33 + i * 0.22, 0.04); return p; });
  rb(en, 0.16, 0.26, 0.5, dark, 0.38, 0.0, 0, 0.03); const fan = U.fan = new THREE.Group(); fan.position.set(0.49, 0.02, 0); en.add(fan); for (let k = 0; k < 2; k++) { const b = rb(fan, 0.03, 0.4, 0.08, sm(0xffc21f), 0, 0, 0, 0.01); b.rotation.x = k * Math.PI / 2; }
  // колёса с дисками и суппортами
  U.wheels = []; U.front = []; const tyreG = new THREE.CylinderGeometry(0.37, 0.37, 0.27, 28, 1); tyreG.rotateX(Math.PI / 2); const discG = new THREE.CylinderGeometry(0.25, 0.25, 0.05, 28); discG.rotateX(Math.PI / 2); U.calipers = [];
  for (const x of [1.36, -1.34]) for (const s of [-1, 1]) { const st = new THREE.Group(); st.position.set(x, 0.37, s * 0.875); ch.add(st); if (x > 0) U.front.push(st);
    const w = new THREE.Group(); st.add(w); const t = new THREE.Mesh(tyreG, dark); t.castShadow = t.receiveShadow = true; w.add(t);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.285, 24).rotateX(Math.PI / 2), chrome); w.add(hub); for (let k = 0; k < 3; k++) { const b = rb(w, 0.07, 0.4, 0.3, white, 0, 0, 0, 0.02); b.rotation.z = k * Math.PI / 3; }
    const disc = new THREE.Mesh(discG, metal(0xb8bec6, 0.3)); disc.position.z = -s * 0.2; w.add(disc);
    const cal = rb(st, 0.16, 0.2, 0.13, sm(0xffb01f, { emissive: 0xff7a10, emissiveIntensity: 0 }), -0.17, 0.13, -s * 0.2, 0.03); U.calipers.push(cal); U.wheels.push(w); }
  // тормозная магистраль: от цилиндра у педали к колёсам (заполняется жидкостью)
  const br = U.brake = new THREE.Group(); ch.add(br); const mc = V3(0.86, 0.74, -0.44); rb(br, 0.3, 0.13, 0.13, chrome, mc.x, mc.y, mc.z, 0.03); rb(br, 0.15, 0.13, 0.14, sm(0xf5efd8), mc.x, mc.y + 0.12, mc.z, 0.03); rb(br, 0.09, 0.04, 0.09, sm(0xffc21f), mc.x, mc.y + 0.2, mc.z, 0.015);
  const pipeM = sm(0x6d7680, { roughness: 0.5 }); U.fluid = [];
  const paths = [[1.36, -0.66], [1.36, 0.66], [-1.34, -0.66], [-1.34, 0.66]].map(([x, z]) => { const fr = x > 0; return [mc.clone(), V3(mc.x + (fr ? 0.1 : -0.02), 0.44, -0.44), V3(fr ? 1.02 : 0.76, 0.44, fr ? z * 0.9 : -0.44), ...(fr ? [] : [V3(0.76, 0.44, 0.42), V3(-1.05, 0.44, 0.42), V3(-1.05, 0.44, z * 0.9)]), V3(x - 0.17, 0.5, z)]; });
  paths.forEach((pts) => { for (let i = 0; i < pts.length - 1; i++) rod(br, pts[i], pts[i + 1], 0.045, pipeM); });
  U.fluidPaths = paths.map((pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, L, len: L[L.length - 1] }; });
  U.fluidAt = (p, u, out) => { const s = clamp(u) * p.len; let i = 1; while (i < p.L.length - 1 && p.L[i] < s) i++; return out.lerpVectors(p.pts[i - 1], p.pts[i], (s - p.L[i - 1]) / (p.L[i] - p.L[i - 1] || 1)); };
  const NF = U.NF = 46; U.fluidI = new THREE.InstancedMesh(RB(0.085, 0.085, 0.085, 0.025, 2), new THREE.MeshStandardMaterial({ color: 0xff9a1f, emissive: 0xff6a00, emissiveIntensity: 0.55, roughness: 0.3 }), NF * 4); U.fluidI.frustumCulled = false; br.add(U.fluidI); br.visible = false;
  // ---------- салон ----------
  const cab = U.cabin = new THREE.Group(); g.add(cab);
  const seat = (z) => { const s = new THREE.Group(); s.position.set(0, 0, z); cab.add(s); rb(s, 0.62, 0.2, 0.6, seatM, -0.26, 0.57, 0, 0.07); const b = rb(s, 0.17, 0.78, 0.58, seatM, -0.63, 0.98, 0, 0.07); b.rotation.z = 0.1; rb(s, 0.13, 0.2, 0.34, seatM, -0.69, 1.47, 0, 0.05); rb(s, 0.45, 0.12, 0.4, dark, -0.28, 0.42, 0, 0.02); return s; };
  seat(CAR.hip.z); U.passSeat = seat(0.48);
  U.bench = new THREE.Group(); cab.add(U.bench); rb(U.bench, 0.6, 0.24, 1.66, seatM, -1.2, 0.56, 0, 0.07); rb(U.bench, 0.17, 0.75, 1.66, seatM, -1.53, 0.97, 0, 0.07);
  // торпедо: лицевая грань x ≈ 0.43
  rb(cab, 0.4, 0.3, 1.78, dash, 0.65, 0.98, 0, 0.07); rb(cab, 0.07, 0.62, 1.78, inner, 0.82, 0.66, 0, 0.02);
  rb(cab, 0.12, 0.1, 0.44, dark, 0.45, 1.13, -0.45, 0.03);                                // козырёк приборов
  const cl = U.cluster = plane(cab, 0.4, 0.13, canvasTex(512, 170, (c) => { c.fillStyle = '#10131a'; c.fillRect(0, 0, 512, 170); for (const x of [130, 382]) { c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(x, 95, 60, Math.PI * 0.85, Math.PI * 2.15); c.stroke(); c.strokeStyle = '#ff4a2a'; c.lineWidth = 9; c.beginPath(); c.moveTo(x, 95); c.lineTo(x + 42, 65); c.stroke(); } }), 0.442, 1.03, -0.45, -Math.PI / 2); cl.material.emissive = new THREE.Color(0xffffff); cl.material.emissiveMap = cl.material.map; cl.material.emissiveIntensity = 0.7;
  rb(cab, 0.05, 0.16, 0.36, dark, 0.44, 0.9, 0.42, 0.02); for (let i = 0; i < 3; i++) rb(cab, 0.03, 0.014, 0.3, steel, 0.418, 0.86 + i * 0.04, 0.42, 0.006); // решётка печки
  // аварийка: крупная красная кнопка с треугольником
  rb(cab, 0.04, 0.17, 0.2, dark, 0.44, CAR.haz.y, CAR.haz.z, 0.02);
  const hz = U.haz = new THREE.Group(); hz.position.copy(CAR.haz); cab.add(hz); const hzM = U.hazM = sm(0xe8281e, { roughness: 0.35, emissive: 0xff1a0a, emissiveIntensity: 0.1 }); rb(hz, 0.05, 0.125, 0.15, hzM, -0.012, 0, 0, 0.018);
  plane(hz, 0.11, 0.1, canvasTex(256, 232, (c) => { c.strokeStyle = '#fff'; c.lineJoin = 'round'; for (const [r, w] of [[1, 20], [0.45, 16]]) { c.lineWidth = w; c.beginPath(); c.moveTo(128, 135 - 105 * r); c.lineTo(128 + 105 * r, 135 + 72 * r); c.lineTo(128 - 105 * r, 135 + 72 * r); c.closePath(); c.stroke(); } }), -0.0385, 0, 0, -Math.PI / 2);
  // замок зажигания и ключ с брелоком
  rb(cab, 0.05, 0.12, 0.12, chrome, 0.43, CAR.key.y, CAR.key.z, 0.03); const key = U.key = new THREE.Group(); key.position.copy(CAR.key); cab.add(key); rb(key, 0.07, 0.045, 0.014, chrome, -0.035, 0, 0, 0.005); rb(key, 0.055, 0.085, 0.032, sm(0xffc21f), -0.085, 0, 0, 0.014);
  U.fob = new THREE.Group(); U.fob.position.set(-0.1, -0.04, 0); key.add(U.fob); rb(U.fob, 0.012, 0.06, 0.012, chrome, 0, -0.03, 0, 0.004); rb(U.fob, 0.045, 0.06, 0.05, sm(0x2fb8e8), 0, -0.085, 0, 0.012);
  // руль
  const wh = U.wheelS = new THREE.Group(); wh.position.copy(CAR.wheelC); const a = CAR.wheelA; wh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(Math.sin(a), Math.cos(a), 0), V3(-Math.cos(a), Math.sin(a), 0))); cab.add(wh); const ws = U.steer = new THREE.Group(); wh.add(ws);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(CAR.wheelR, 0.026, 12, 32), dark); rim.castShadow = true; ws.add(rim); rb(ws, 0.35, 0.05, 0.03, dark, 0, 0, 0, 0.012); rb(ws, 0.05, 0.18, 0.03, dark, 0, -0.09, 0, 0.012); rb(ws, 0.13, 0.11, 0.05, sm(col), 0, 0, 0.008, 0.02);
  rod(cab, V3(0.23, 1.03, -0.45), V3(0.5, 0.9, -0.45), 0.06, dark);
  // навесной замок на руле («руль заблокирован»)
  const lk = U.lock = new THREE.Group(); lk.position.set(0.05, 0.0, 0.1); wh.add(lk); const gold = metal(0xffc021, 0.3); rb(lk, 0.21, 0.17, 0.08, gold, 0, -0.06, 0, 0.03); rb(lk, 0.035, 0.07, 0.02, dark, 0, -0.065, 0.036, 0.01); const sh = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 10, 20, Math.PI), chrome); sh.position.y = 0.04; lk.add(sh); for (const s of [-1, 1]) rb(lk, 0.036, 0.05, 0.036, chrome, s * 0.068, 0.025, 0, 0.012); lk.visible = false;
  // тоннель, рычаг КПП, ручник
  rb(cab, 1.1, 0.2, 0.25, dash, -0.28, 0.46, 0.0, 0.04);
  const gp = plane(cab, 0.23, 0.23, canvasTex(256, 256, (c) => { c.fillStyle = '#e9ebee'; c.beginPath(); c.roundRect(4, 4, 248, 248, 34); c.fill(); c.strokeStyle = '#1b1e26'; c.lineWidth = 15; c.lineCap = 'round'; const X = [62, 128, 194]; c.beginPath(); for (const x of X) { c.moveTo(x, 78); c.lineTo(x, 178); } c.moveTo(62, 128); c.lineTo(194, 128); c.stroke(); c.fillStyle = '#d8281e'; c.font = '800 44px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['1', '3', '5'].forEach((s, i) => c.fillText(s, X[i], 38)); ['2', '4', 'R'].forEach((s, i) => c.fillText(s, X[i], 222)); }), CAR.gear.x, CAR.gear.y + 0.004, CAR.gear.z); gp.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  const gl = U.gear = new THREE.Group(); gl.position.copy(CAR.gear); cab.add(gl); rb(gl, 0.035, CAR.gearL, 0.035, chrome, 0, CAR.gearL / 2, 0, 0.012); rb(gl, 0.09, 0.05, 0.09, dark, 0, 0.02, 0, 0.02); U.knob = rb(gl, 0.095, 0.095, 0.095, sm(0x1b1e26, { roughness: 0.3 }), 0, CAR.gearL, 0, 0.03);
  const hb = U.hb = new THREE.Group(); hb.position.copy(CAR.hb); cab.add(hb); rb(cab, 0.16, 0.1, 0.12, dark, CAR.hb.x, CAR.hb.y - 0.03, CAR.hb.z, 0.03); rb(hb, CAR.hbL, 0.045, 0.05, chrome, CAR.hbL / 2, 0, 0, 0.018); rb(hb, 0.2, 0.066, 0.07, dark, CAR.hbL - 0.1, 0, 0, 0.026); U.hbBtn = rb(hb, 0.04, 0.035, 0.035, sm(0xe8281e), CAR.hbL + 0.012, 0, 0, 0.012);
  // педали: рычаг качается вокруг оси под торпедо
  U.ped = {}; for (const [k, z] of Object.entries(CAR.pedals)) { const p = new THREE.Group(); p.position.set(CAR.hinge.x, CAR.hinge.y, z); cab.add(p); rod(p, V3(0, 0, 0), V3(-0.2, -0.33, 0), 0.035, steel); const pad = rb(p, 0.035, k === 'brake' ? 0.19 : 0.14, k === 'gas' ? 0.09 : k === 'brake' ? 0.25 : 0.15, k === 'brake' ? sm(0xe8281e, { roughness: 0.7 }) : dark, -0.215, -0.345, 0, 0.012); pad.rotation.z = -0.6; for (let i = -1; i <= 1; i++) { const r = rb(pad, 0.012, 0.016, k === 'gas' ? 0.07 : 0.12, chrome, -0.02, i * 0.04, 0, 0.004); } U.ped[k] = p; }
  // ---------- кузов ----------
  const sh1 = U.shell = new THREE.Group(); g.add(sh1); const cut = U.cut = new THREE.Group(); sh1.add(cut); // cut — правый борт (снимается в «разрезе»)
  const R = 1.93;
  for (const s of [-1, 1]) { const P = s > 0 ? cut : sh1; const z = s * (hw - 0.04);
    rb(sh1, 1.32, 0.5, 0.08, paint, 1.44, 0.75, z, 0.035); rb(sh1, 0.98, 0.54, 0.08, paint, -1.62, 0.77, z, 0.035); // крылья
    rb(P, 1.0, 0.62, 0.085, paint, 0.27, 0.7, z, 0.03); rb(P, 0.86, 0.62, 0.085, paint, -0.67, 0.7, z, 0.03);      // двери
    for (const x of [-0.08, -0.95]) rb(P, 0.17, 0.045, 0.03, chrome, x, 0.88, s * (hw + 0.012), 0.012);
    rb(P, 1.9, 0.055, 0.1, dark, -0.18, 1.02, z, 0.02);                                  // уплотнитель окна
    rod(P, V3(0.88, 1.02, z - s * 0.02), V3(0.42, R - 0.05, z - s * 0.02), 0.075, paint); rod(P, V3(-0.24, 1.02, z - s * 0.02), V3(-0.24, R - 0.05, z - s * 0.02), 0.08, paint); rod(sh1, V3(-1.5, 1.02, z - s * 0.02), V3(-1.36, R - 0.05, z - s * 0.02), 0.1, paint);
    rb(P, 0.1, 0.13, 0.2, paint, 0.78, 1.1, s * (hw + 0.1), 0.035);                       // зеркало
    for (const x of [1.36, -1.34]) { const ar = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.02, 32, 1, false, 0, Math.PI).rotateX(Math.PI / 2), dark); ar.rotation.z = Math.PI / 2; ar.position.set(x, 0.42, s * (hw + 0.004)); sh1.add(ar); } }
  rb(sh1, 2.0, 0.1, CAR.W - 0.06, white, -0.47, R, 0, 0.045);                            // крыша
  for (const s of [-1, 1]) rb(sh1, 1.5, 0.05, 0.05, dark, -0.5, R + 0.1, s * 0.7, 0.02); for (const x of [-1.0, 0.0]) rb(sh1, 0.05, 0.05, 1.5, dark, x, R + 0.12, 0, 0.02); // багажник на крыше
  const hd = U.hood = new THREE.Group(); hd.position.set(0.8, 0.98, 0); sh1.add(hd); rb(hd, 1.3, 0.09, CAR.W - 0.02, paint, 0.65, 0.02, 0, 0.04); for (const s of [-1, 1]) rb(hd, 1.2, 0.02, 0.18, white, 0.65, 0.063, s * 0.22, 0.008);
  rb(sh1, 0.62, 0.09, CAR.W - 0.02, paint, -1.78, 1.02, 0, 0.04); const tg = rb(sh1, 0.08, 0.52, CAR.W - 0.02, paint, -2.08, 0.78, 0, 0.035);
  rb(sh1, 0.09, 0.46, CAR.W - 0.02, paint, 2.08, 0.76, 0, 0.035);                          // передок
  rb(sh1, 0.05, 0.17, 0.86, dark, 2.12, 0.78, 0, 0.02); for (let i = 0; i < 6; i++) rb(sh1, 0.03, 0.14, 0.03, chrome, 2.143, 0.78, -0.35 + i * 0.14, 0.01);
  const hlM = U.hlM = sm(0xfff6d8, { emissive: 0xfff0c0, emissiveIntensity: 0.5, roughness: 0.2 }); U.blinkM = sm(0xff9a1a, { emissive: 0xff7a00, emissiveIntensity: 0.1, roughness: 0.3 }); const tlM = U.tlM = sm(0xd8201a, { emissive: 0xff2010, emissiveIntensity: 0.25 });
  for (const s of [-1, 1]) { rb(sh1, 0.07, 0.22, 0.26, chrome, 2.11, 0.79, s * 0.66, 0.05); rb(sh1, 0.06, 0.17, 0.21, hlM, 2.135, 0.79, s * 0.66, 0.05); rb(sh1, 0.09, 0.13, 0.11, U.blinkM, 2.1, 0.79, s * 0.885, 0.03);
    rb(sh1, 0.06, 0.18, 0.2, tlM, -2.11, 0.82, s * 0.74, 0.03); rb(sh1, 0.07, 0.12, 0.13, U.blinkM, -2.11, 0.66, s * 0.8, 0.03); }
  U.bumper = new THREE.Group(); U.bumper.position.set(2.17, 0.46, 0); sh1.add(U.bumper); rb(U.bumper, 0.15, 0.18, CAR.W + 0.06, chrome, 0, 0, 0, 0.05); plane(U.bumper, 0.52, 0.13, label('У 911 РА', 256, 64, '#f4f4f0', '#111', 42), 0.079, 0, 0, Math.PI / 2);
  rb(sh1, 0.15, 0.18, CAR.W + 0.06, chrome, -2.17, 0.46, 0, 0.05); plane(sh1, 0.52, 0.13, label('У 911 РА', 256, 64, '#f4f4f0', '#111', 42), -2.249, 0.46, 0, -Math.PI / 2);
  g.userData = U; return g;
}

// ---------- встречный грузовик (перед = +x) ----------
export function makeTruck() { const g = new THREE.Group(); const c = sm(0x2f78e0, { roughness: 0.4 }), d = sm(0x24262c), w = sm(0xf2f2ee), ch = metal(0xd4d9de, 0.25);
  rb(g, 1.9, 2.3, 2.3, c, 2.7, 1.75, 0, 0.16); rb(g, 0.1, 0.85, 2.0, sm(0x20364e, { roughness: 0.15 }), 3.62, 2.2, 0, 0.05); rb(g, 0.1, 0.5, 1.4, d, 3.63, 1.25, 0, 0.04); for (let i = 0; i < 3; i++) rb(g, 0.06, 0.06, 1.3, ch, 3.68, 1.1 + i * 0.15, 0, 0.02); rb(g, 0.25, 0.32, 2.4, ch, 3.65, 0.65, 0, 0.08);
  for (const s of [-1, 1]) { rb(g, 0.1, 0.26, 0.32, sm(0xfff6d8, { emissive: 0xfff0b0, emissiveIntensity: 1.2 }), 3.66, 0.98, s * 0.88, 0.05); rb(g, 0.1, 0.4, 0.2, c, 3.3, 2.2, s * 1.3, 0.05); }
  rb(g, 5.2, 2.7, 2.4, w, -1.1, 2.1, 0, 0.1); const t = canvasTex(1024, 512, (c2) => { c2.fillStyle = '#f2f2ee'; c2.fillRect(0, 0, 1024, 512); c2.fillStyle = '#ffb31f'; c2.fillRect(0, 380, 1024, 60); c2.fillStyle = '#e5382a'; c2.font = '800 190px Mont'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('КИРПИЧИ', 512, 215); }); plane(g, 4.7, 2.3, t, -1.1, 2.1, 1.206, 0); plane(g, 4.7, 2.3, t, -1.1, 2.1, -1.206, Math.PI);
  rb(g, 7.0, 0.25, 1.6, d, 0, 0.7, 0, 0.05); const wg = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 24).rotateX(Math.PI / 2); g.userData.wheels = []; for (const x of [2.6, -1.6, -2.8]) for (const s of [-1, 1]) { const m = new THREE.Mesh(wg, d); m.position.set(x, 0.5, s * 0.98); m.castShadow = true; g.add(m); rb(m, 0.3, 0.3, 0.38, ch, 0, 0, 0, 0.06); g.userData.wheels.push(m); }
  return g; }

// ---------- барьер «Проезд закрыт» — разлетается в первом кадре ----------
export function makeBarrier() { const g = new THREE.Group(), parts = []; const st = canvasTex(512, 64, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#e8281e'; for (let i = -1; i < 8; i++) { c.beginPath(); c.moveTo(i * 80, 64); c.lineTo(i * 80 + 40, 64); c.lineTo(i * 80 + 80, 0); c.lineTo(i * 80 + 40, 0); c.fill(); } });
  const m = new THREE.MeshStandardMaterial({ map: st, roughness: 0.6 }); const wood = sm(0xc98a4a, { roughness: 0.85 });
  for (const y of [0.55, 1.0]) for (const s of [-1, 1]) { const b = new THREE.Mesh(RB(0.08, 0.26, 1.6, 0.025), m); const uv = b.geometry.attributes.uv, p = b.geometry.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / 1.6 + 0.5, p.getY(i) / 0.26 + 0.5); b.position.set(0, y, s * 0.81); b.castShadow = true; g.add(b); parts.push(b); }
  for (const s of [-1.35, 0, 1.35]) { parts.push(rb(g, 0.1, 1.25, 0.1, wood, -0.1, 0.62, s, 0.02)); }
  const sg = new THREE.Group(); sg.position.set(-0.06, 1.55, 0); g.add(sg); rb(sg, 0.05, 0.7, 1.5, sm(0xffc21f), 0, 0, 0, 0.04); plane(sg, 1.4, 0.62, canvasTex(700, 310, (c) => { c.fillStyle = '#ffc21f'; c.fillRect(0, 0, 700, 310); c.strokeStyle = '#16181e'; c.lineWidth = 14; c.strokeRect(14, 14, 672, 282); c.fillStyle = '#16181e'; c.font = '800 106px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('КРУТОЙ', 350, 100); c.fillText('СПУСК', 350, 215); }), 0.03, 0, 0, Math.PI / 2); parts.push(sg);
  parts.forEach((p) => { p.userData.p0 = p.position.clone(); }); g.userData.parts = parts; return g; }

// ---------- дорожный знак «ПОДПИШИСЬ» (лицом к +x) ----------
export function makeSubSign() { const g = new THREE.Group(); const m = metal(0xaab1b9, 0.4); for (const s of [-0.55, 0.55]) rb(g, 0.07, 2.6, 0.07, m, -0.06, 1.3, s, 0.02); rb(g, 0.07, 0.8, 2.1, sm(0xffffff), 0, 2.25, 0, 0.06);
  plane(g, 2.02, 0.72, canvasTex(1010, 360, (c) => { c.fillStyle = '#1668e0'; c.beginPath(); c.roundRect(0, 0, 1010, 360, 44); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.roundRect(20, 20, 970, 320, 32); c.stroke(); c.fillStyle = '#fff'; c.font = '800 120px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', 505, 188); }), 0.039, 2.25, 0, Math.PI / 2); return g; }
