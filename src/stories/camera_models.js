// Models for «Домашняя камера»: matchbox (sleeve + tray), film cassettes, film, tape ribbons, tools, soda can, cat.
// 1 unit = 33 mm (box 53×36×15 mm → 1.6×1.08×0.45). The box lies flat: +Y = front (lens), film runs along X under the tray bottom.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, rng, canvasTex } from '../lib.js';
import { V3, sm, metal, box, cyl, sph, shadowAll, woodM } from './spy_models.js';

export const BW = 1.6, BD = 1.08, BH = 0.45, TH = 0.028; // sleeve outer size, card thickness
export const WIN = 0.72, HOLE = 0.2, FOIL = 0.5, CR = 0.38, CX = BW / 2 + CR + 0.04; // window 24 mm, hole 6 mm, foil, cassette radius / position

// flat plate (thickness along Y, top at y=th) with an optional square hole, planar UVs 0..1
export function plateGeo(w, d, th, hole = 0) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, -d / 2); s.lineTo(w / 2, -d / 2); s.lineTo(w / 2, d / 2); s.lineTo(-w / 2, d / 2); s.closePath();
  if (hole) { const h = hole / 2; const p = new THREE.Path(); p.moveTo(-h, -h); p.lineTo(-h, h); p.lineTo(h, h); p.lineTo(h, -h); p.closePath(); s.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, 0.5 - p.getZ(i) / d);
  return g;
}
const plugGeo = (h, th, w, d) => { const g = new THREE.BoxGeometry(h, th, h); g.translate(0, th / 2, 0); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, 0.5 - p.getZ(i) / d); return g; };

let LT = null;
export function labelTex() { if (LT) return LT; LT = canvasTex(1024, 692, (g, w, h) => {
  g.fillStyle = '#d8342a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffe9b8'; g.lineWidth = 12; g.beginPath(); g.roundRect(26, 26, w - 52, h - 52, 34); g.stroke(); g.lineWidth = 4; g.beginPath(); g.roundRect(46, 46, w - 92, h - 92, 24); g.stroke();
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; g.fillStyle = i % 2 ? '#f0562e' : '#c42a22'; g.save(); g.beginPath(); g.roundRect(52, 52, w - 104, h - 104, 20); g.clip(); g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, 800, a, a + Math.PI / 16); g.closePath(); g.fill(); g.restore(); }
  g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(w / 2, h / 2, 190, 0, 7); g.fill(); g.strokeStyle = '#7a1a14'; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#fff3cf'; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, h / 2, 174, 0, 7); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = '800 118px Mont'; g.lineWidth = 22; g.strokeStyle = '#7a1a14'; g.strokeText('СПИЧКИ', w / 2, 118); g.fillStyle = '#fff3cf'; g.fillText('СПИЧКИ', w / 2, 118);
  g.font = '800 70px Mont'; g.lineWidth = 16; g.strokeText('ПОДПИШИСЬ', w / 2, h - 96); g.fillStyle = '#ffd54a'; g.fillText('ПОДПИШИСЬ', w / 2, h - 96);
  for (const sx of [-1, 1]) { g.save(); g.translate(w / 2 + sx * 330, h / 2 + 6); g.rotate(sx * 0.32); g.fillStyle = '#f2cf92'; g.fillRect(-11, -50, 22, 180); g.fillStyle = '#ffd54a'; g.beginPath(); g.moveTo(0, -170); g.quadraticCurveTo(58, -90, 34, -46); g.quadraticCurveTo(0, -14, -34, -46); g.quadraticCurveTo(-58, -90, 0, -170); g.fill(); g.fillStyle = '#ff8a2a'; g.beginPath(); g.ellipse(0, -64, 20, 34, 0, 0, 7); g.fill(); g.restore(); }
  // flame in the medallion (will be cut through)
  g.fillStyle = '#ff7a22'; g.beginPath(); g.moveTo(w / 2, h / 2 - 140); g.quadraticCurveTo(w / 2 + 110, h / 2 - 10, w / 2 + 66, h / 2 + 80); g.quadraticCurveTo(w / 2, h / 2 + 140, w / 2 - 66, h / 2 + 80); g.quadraticCurveTo(w / 2 - 110, h / 2 - 10, w / 2, h / 2 - 140); g.fill();
  g.fillStyle = '#d8342a'; g.beginPath(); g.ellipse(w / 2, h / 2 + 40, 40, 62, 0, 0, 7); g.fill();
  const r = rng(5); for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(60,0,0,0.06)'; g.fillRect(r() * w, r() * h, 2 + r() * 8, 1 + r() * 3); } }); return LT; }
let ST = null;
const strikeTex = () => ST || (ST = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#5a2c20'; g.fillRect(0, 0, w, h); const r = rng(15); for (let y = 8; y < h; y += 17) for (let x = (y % 34 ? 8 : 16); x < w; x += 17) { g.fillStyle = r() > 0.5 ? '#3c1a12' : '#7c4230'; g.beginPath(); g.arc(x, y, 5.4, 0, 7); g.fill(); } for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(220,170,140,0.35)'; g.lineWidth = 2 + r() * 3; const y = r() * h, x = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 120 + r() * 240, y + (r() - 0.5) * 30); g.stroke(); } }));
let KT = null;
const cardTex = () => KT || (KT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); const r = rng(77); for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(120,90,50,0.09)' : 'rgba(255,255,255,0.25)'; g.fillRect(r() * w, r() * h, 3 + r() * 14, 1 + r() * 2); } }));

// paint that spreads along +X (front = uFront), ragged brush edge
export function paintMat() { const m = new THREE.MeshStandardMaterial({ color: 0x131316, roughness: 0.62, side: THREE.DoubleSide }); m.userData.u = { uFront: { value: -9 } };
  m.onBeforeCompile = (s) => { s.uniforms.uFront = m.userData.u.uFront; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; uniform float uFront;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat eg = sin(vLp.z*31.0)*0.035 + sin(vLp.z*73.0+vLp.y*40.0)*0.018 + sin(vLp.z*9.0)*0.05; if (vLp.x > uFront + eg) discard;'); }; return m; }

// ---------- tray (origin: centre of its bottom) ----------
export const TW = BW - 0.02, TD = BD - TH * 2 - 0.02, TY = 0.35;
export function makeTray() { const g = new THREE.Group(); const card = sm(0xf3e6c8, { map: cardTex(), roughness: 0.85 }), blue = sm(0x4a86c8, { map: cardTex(), roughness: 0.8 });
  const full = new THREE.Mesh(plateGeo(TW - TH * 2 - 0.004, TD - TH * 2 - 0.004, TH - 0.003), card), cut = new THREE.Mesh(plateGeo(TW - TH * 2 - 0.004, TD - TH * 2 - 0.004, TH - 0.003, WIN), card), plug = new THREE.Mesh(plugGeo(WIN - 0.012, TH, TW, TD), card); g.add(full, cut, plug); cut.visible = plug.visible = false; for (const m of [full, cut]) m.position.y = 0.003;
  for (const s of [-1, 1]) { box(g, TW, TY, TH, blue, 0, TY / 2, s * (TD / 2 - TH / 2)); box(g, TH, TY, TD - TH * 2, blue, s * (TW / 2 - TH / 2), TY / 2, 0);
    // light card inside + rim
    box(g, TW - TH * 2, TY - 0.004, 0.006, card, 0, TY / 2 + 0.004, s * (TD / 2 - TH - 0.003)); box(g, 0.006, TY - 0.006, TD - TH * 2 - 0.012, card, s * (TW / 2 - TH - 0.003), TY / 2 + 0.003, 0); }
  const pm = paintMat(); const paint = new THREE.Group(); const e = 0.018; { const b = new THREE.Mesh(plateGeo(TW - TH * 2 - 0.014, TD - TH * 2 - 0.014, 0.003, WIN + 0.004), pm); b.position.y = TH + 0.001; paint.add(b); }
  const wall = (w, x, z, ry) => { const geo = new THREE.PlaneGeometry(w, TY - 0.012, 40, 4); geo.rotateY(ry); geo.translate(x, TY / 2 + 0.004, z); const m = new THREE.Mesh(geo, pm); paint.add(m); };
  for (const s of [-1, 1]) { wall(TW - TH * 2 - 0.01, 0, s * (TD / 2 - TH - 0.006 - e / 4), 0); wall(TD - TH * 2 - 0.01, s * (TW / 2 - TH - 0.006 - e / 4), 0, Math.PI / 2); }
  g.add(paint); shadowAll(g); g.userData = { full, cut, plug, paint: pm.userData.u.uFront, paintG: paint, mats: [card, blue, pm] };
  g.userData.cutState = (k) => { full.visible = k < 1; cut.visible = k >= 1; plug.visible = k === 1; }; // 0 whole, 1 cut (piece visible), 2 piece removed
  return g; }

// ---------- sleeve (origin: centre of the bottom) ----------
export function makeSleeve() { const g = new THREE.Group(); const lab = new THREE.MeshStandardMaterial({ map: labelTex(), roughness: 0.55 }), card = sm(0xe8d6b0, { map: cardTex(), roughness: 0.85 }), st = new THREE.MeshStandardMaterial({ map: strikeTex(), roughness: 0.95 }), back = sm(0xd8342a, { map: cardTex(), roughness: 0.7 });
  const full = new THREE.Mesh(plateGeo(BW, BD, TH), lab), cut = new THREE.Mesh(plateGeo(BW, BD, TH, HOLE), lab), plug = new THREE.Mesh(plugGeo(HOLE - 0.008, TH, BW, BD), lab); for (const m of [full, cut, plug]) { m.position.y = BH - TH; g.add(m); } cut.visible = plug.visible = false;
  { const lin = new THREE.Mesh(plateGeo(BW - 0.002, BD - TH * 2, 0.004, HOLE), card); lin.position.y = BH - TH - 0.005; g.add(lin); g.userData.lin = lin; }
  box(g, BW, TH, BD, back, 0, TH / 2, 0); box(g, BW - 0.01, 0.004, BD - TH * 2 - 0.004, sm(0x2e2019), 0, TH + 0.002, 0);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(BW, BH - TH * 2, TH), [card, card, card, card, st, st]); w.position.set(0, BH / 2, s * (BD / 2 - TH / 2)); g.add(w); }
  shadowAll(g); Object.assign(g.userData, { full, cut, plug, mats: [lab, card, st, back] });
  g.userData.cutState = (k) => { full.visible = k < 1; g.userData.lin.visible = k >= 1; cut.visible = k >= 1; plug.visible = k === 1; }; g.userData.cutState(0); return g; }

// ---------- 35 mm cassette, axis along Z ----------
export function makeCassette(kind) { const g = new THREE.Group(); const full = kind === 'full';
  const t = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = full ? '#ffc21f' : '#e9ece8'; c.fillRect(0, 0, w, h); c.fillStyle = full ? '#1c1c20' : '#8a949c'; c.fillRect(0, h * 0.74, w, h * 0.26); c.fillStyle = full ? '#e8302a' : '#5a646c'; c.fillRect(0, h * 0.68, w, h * 0.06); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const x of [w * 0.25, w * 0.75]) { c.fillStyle = full ? '#1c1c20' : '#4a545c'; c.font = `800 ${full ? 92 : 104}px Mont`; c.fillText(full ? 'ПЛЁНКА' : 'ПУСТО', x, h * 0.24); c.font = '800 80px Mont'; c.fillText(full ? '35 мм' : '0 кадров', x, h * 0.5); c.fillStyle = '#fff'; c.font = '800 66px Mont'; c.fillText(full ? 'ISO 200' : '35 мм', x, h * 0.875); } });
  const body = cyl(g, CR, CR, 1.2, new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.1 }), 0, 0, 0, 48); body.rotation.set(-Math.PI / 2, 0, 0); body.geometry.rotateY(-Math.PI / 2 + (full ? -0.3 : 0.3));
  const capM = metal(full ? 0x3a3a40 : 0x9aa2a8, 0.35); for (const s of [-1, 1]) { const c = cyl(g, CR + 0.02, CR + 0.02, 0.06, capM, 0, 0, s * 0.6, 48); c.rotation.x = Math.PI / 2; const c2 = cyl(g, CR * 0.7, CR * 0.7, 0.03, capM, 0, 0, s * 0.64, 32); c2.rotation.x = Math.PI / 2; }
  const spool = new THREE.Group(); g.add(spool); const sp = cyl(spool, 0.13, 0.13, 1.62, sm(full ? 0x222226 : 0xf2f2ee, { roughness: 0.4 }), 0, 0, -0.06, 20); sp.rotation.x = Math.PI / 2; box(spool, 0.3, 0.05, 0.14, sm(full ? 0x222226 : 0xf2f2ee, { roughness: 0.4 }), 0, 0, -0.9, 0.015);
  box(g, 0.2, 0.05, 1.14, sm(0x1c1c20, { roughness: 0.95 }), kind === 'full' ? 0.3 : -0.3, -CR + 0.045, 0, 0.01); // felt lip
  shadowAll(g); g.userData.spool = spool; return g; }

// ---------- film: plane along +X from x=0; setLen(l) ----------
export function makeFilm(L = 2.0) { const t = canvasTex(256, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#8a4a24'; g.fillRect(0, 0, w, h); g.fillStyle = '#5c3018'; g.fillRect(10, 86, w - 20, h - 172); g.fillStyle = 'rgba(255,200,140,0.18)'; g.fillRect(10, 86, w - 20, 60);
    for (const y of [20, h - 62]) for (let i = 0; i < 4; i++) { g.clearRect(12 + i * 64, y, 38, 42); } }, [1, 1]);
  t.wrapS = THREE.RepeatWrapping; const geo = new THREE.PlaneGeometry(1, 1.02, 1, 1); geo.rotateX(-Math.PI / 2); geo.translate(0.5, 0, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.28, metalness: 0.15 })); m.castShadow = true;
  m.userData.setLen = (l, scroll = 0) => { m.visible = l > 0.01; m.scale.x = Math.max(l, 0.001); t.repeat.set(l / 0.62, 1); t.offset.x = -l / 0.62 + scroll; }; m.userData.setLen(L); return m; }

export const tapeM = (c = 0x26262c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, side: THREE.DoubleSide });
// strip lying along -Z from the origin, flap bends up; fix = glued length; setBend(angle)
export function makeStrip(len, w, fix, mat, tab = null) { const N = 26; const g = new THREE.Group(); const geo = new THREE.PlaneGeometry(w, len, 1, N); const m = new THREE.Mesh(geo, tab ? [mat, tab] : mat); m.castShadow = true; g.add(m);
  if (tab) { geo.clearGroups(); const cut = Math.round(N * 0.8); geo.addGroup(0, cut * 6, 0); geo.addGroup(cut * 6, (N - cut) * 6, 1); }
  g.userData.setBend = (ang, wave = 0) => { const p = geo.attributes.position; let y = 0, z = 0, a = 0; const ds = len / N; const nb = N - Math.round(N * fix); for (let i = 0; i <= N; i++) { for (let j = 0; j < 2; j++) p.setXYZ(i * 2 + j, (j - 0.5) * w, y, z); if (i < N) { if (i >= N - nb) a += ang / nb * (i < N - nb * 0.55 ? 1.8 : 0.35) + Math.sin(i * 0.7) * wave; z += Math.cos(a) * ds; y += Math.sin(a) * ds; } } p.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); };
  g.userData.setBend(0); return g; }
// ribbon loop around the box in the YZ plane; a/b = {x, y0, y1, d}; setK(0..1) reveals; head(k) → point
export function makeLoop(a, b, mat, rings = [a, b]) { const K = rings.length;
  // every ring turns its corners at the same u (fractions of ring a) — otherwise the edges come out saw-toothed
  const ha = a.y1 - a.y0, P = 2 * (ha + a.d), br = [0, a.d / 2, a.d / 2 + ha, a.d * 1.5 + ha, a.d * 1.5 + ha * 2, P].map((v) => v / P), cnt = [14, 18, 28, 18, 14];
  const prof = (o, u) => { let i = 0; while (i < 4 && u > br[i + 1]) i++; const f = clamp((u - br[i]) / (br[i + 1] - br[i])), h = o.d / 2; return i === 0 ? [o.y1, h * f] : i === 1 ? [lerp(o.y1, o.y0, f), h] : i === 2 ? [o.y0, lerp(h, -h, f)] : i === 3 ? [lerp(o.y0, o.y1, f), -h] : [o.y1, lerp(-h, 0, f)]; };
  const us = [0]; cnt.forEach((n, i) => { for (let k = 1; k <= n; k++) us.push(lerp(br[i], br[i + 1], k / n)); }); const N = us.length - 1;
  const pos = [], idx = []; us.forEach((u, i) => { for (const o of rings) { const [y, z] = prof(o, u); pos.push(o.x, y, z); } if (i < N) for (let j = 0; j < K - 1; j++) { const q = i * K + j; idx.push(q, q + 1, q + K, q + 1, q + K + 1, q + K); } });
  let geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo = geo.toNonIndexed(); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  m.userData.setK = (k) => { m.visible = k > 0; let n = 0; while (n < N && us[n + 1] <= clamp(k) + 1e-6) n++; geo.setDrawRange(0, n * 6 * (K - 1)); }; m.userData.head = (k) => { const p = prof(a, clamp(k)), q = prof(b, clamp(k)); return V3((a.x + b.x) / 2, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }; return m; }

// ---------- the whole camera: parts at their assembled places ----------
export function makeCamera() { const g = new THREE.Group(); const sleeve = makeSleeve(), tray = makeTray(); tray.position.y = TH + 0.036; g.add(sleeve, tray);
  const foilM = new THREE.MeshStandardMaterial({ color: 0xdfe5ea, roughness: 0.28, metalness: 0.75 }); const foil = new THREE.Group(); const fp = box(foil, FOIL, 0.01, FOIL, foilM, 0, 0.005, 0); foil.position.y = BH + 0.006; g.add(foil);
  const back = box(foil, FOIL - 0.002, 0.004, FOIL - 0.002, sm(0xff8a2a, { roughness: 0.4 }), 0, -0.003, 0); back.castShadow = false;
  const pin = new THREE.Mesh(new THREE.CircleGeometry(0.013, 20), new THREE.MeshBasicMaterial({ color: 0x050506 })); pin.rotation.x = -Math.PI / 2; pin.position.y = 0.0115; const rim = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0045, 8, 24), foilM); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.011; foil.add(pin, rim);
  const tm = tapeM(), bt = tapeM(0x1f74d8); const tapes = []; for (let i = 0; i < 4; i++) { const s = box(g, 0.66, 0.006, 0.13, bt, 0, 0, 0); const a = i * Math.PI / 2; s.userData.home = V3(Math.sin(a) * 0.255, BH + 0.02 + (i % 2) * 0.009, -Math.cos(a) * 0.255); s.position.copy(s.userData.home); s.rotation.y = -a; tapes.push(s); }
  const shutter = makeStrip(0.86, 0.3, 0.38, tm, tapeM(0xe8302a)); shutter.position.set(0, BH + 0.04, -0.5); g.add(shutter);
  const cL = makeCassette('full'), cR = makeCassette('empty'); cL.position.set(-CX, CR, 0); cR.position.set(CX, CR, 0); g.add(cL, cR);
  const film = makeFilm(1.72); film.position.set(-CX + 0.34, 0.048, 0); g.add(film);
  const joint = box(g, 0.24, 0.008, 0.9, tapeM(0xf2efe2), CX - 0.42, 0.0555, 0);
  const e = 0.012; const A = (x) => ({ x, y0: -e, y1: BH + e, d: BD + e * 2 }); const hug = (sg) => { const Rc = CR + 0.016, a0 = Math.asin((BH + 0.02 - CR) / Rc), ring = (x, y1) => ({ x: sg * x, y0: -e - 0.005, y1, d: BD + 0.034 }); const R = [ring(0.785, BH + 0.02)]; for (let i = 0; i <= 12; i++) { const an = lerp(a0, 1.1, i / 12); R.push(ring(CX - Math.cos(an) * Rc, CR + Math.sin(an) * Rc)); } return makeLoop(R[0], R[R.length - 1], tm, R); }; const loops = [makeLoop(A(-0.84), A(-0.54), tm), makeLoop(A(0.54), A(0.84), tm), hug(-1), hug(1)]; loops.forEach((l) => g.add(l));
  const parts = { sleeve, tray, foil, pin, rim, tapes, shutter, cL, cR, film, joint, loops }; for (const k of ['sleeve', 'tray', 'foil', 'shutter', 'cL', 'cR', 'film', 'joint']) parts[k].userData.home = parts[k].position.clone();
  const xm = [...sleeve.userData.mats, ...tray.userData.mats, foilM, tm, bt]; let last = -1;
  parts.xray = (k) => { if (k === last) return; last = k; film.material.emissive.setHex(0xc0622a).multiplyScalar(k * 0.75); const o = 1 - k * 0.92; for (const m of xm) { const tr = k > 0.001; if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; } m.opacity = o; } };
  parts.finish = () => { sleeve.userData.cutState(2); tray.userData.cutState(2); tray.userData.paint.value = 9; loops.forEach((l) => l.userData.setK(1)); };
  g.userData = parts; return g; }

// ---------- matches ----------
export function makeMatch(L = 1.3) { const g = new THREE.Group(); box(g, 0.052, L, 0.052, sm(0xf0cc90, { map: cardTex(), roughness: 0.8 }), 0, -L / 2, 0); const h = sph(g, 0.052, sm(0xd8281e, { roughness: 0.7 }), 0, -0.02, 0); h.scale.set(1, 1.6, 1); g.userData.head = h; return g; }
export function makeFlame() { const g = new THREE.Group(); const mk = (r, h, c, o) => { const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new THREE.Vector2(Math.max(0.0005, r * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - u * 0.25)), u * h - h * 0.14)); } return new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); };
  const a = mk(0.17, 0.72, new THREE.Color(1.6, 0.5, 0.06), 0.75), b = mk(0.115, 0.5, new THREE.Color(1.9, 1.1, 0.2), 0.9), c = mk(0.055, 0.27, new THREE.Color(2, 1.9, 1.4), 1); a.renderOrder = 3; b.renderOrder = 4; c.renderOrder = 5; g.add(a, b, c); return g; }

// ---------- tools: tip at the origin, handle up along +Y ----------
export function makeCutter() { const g = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.1, 0.2); s.lineTo(0.1, 0.75); s.lineTo(-0.1, 0.75); s.lineTo(-0.1, 0.36); s.closePath(); const bl = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false }), metal(0xd4dbe0, 0.22)); bl.position.z = -0.007; g.add(bl);
  for (let i = 0; i < 3; i++) box(g, 0.2, 0.008, 0.017, metal(0x707a80), 0, 0.42 + i * 0.11, 0).rotation.z = 0.45; box(g, 0.3, 2.3, 0.2, sm(0xffc21f, { roughness: 0.4 }), 0, 1.85, 0, 0.07); box(g, 0.12, 1.4, 0.03, sm(0x2a2a2e), 0, 1.9, 0.1, 0.01); box(g, 0.16, 0.24, 0.1, sm(0xe8302a), 0, 1.35, 0.12, 0.03); shadowAll(g); g.userData.grip = V3(0, 1.5, 0); return g; }
export function makeBrush() { const g = new THREE.Group(); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.05, 0.36, 20), sm(0x141416, { roughness: 0.5 })); br.position.y = 0.18; br.scale.z = 0.6; g.add(br); const f = cyl(g, 0.1, 0.13, 0.32, metal(0xc8ccd0, 0.25), 0, 0.5, 0, 20); f.scale.z = 0.65; cyl(g, 0.045, 0.09, 1.9, sm(0xd8342a, { roughness: 0.35 }), 0, 1.6, 0, 16); shadowAll(g); g.userData.grip = V3(0, 1.35, 0); return g; }
export function makeNeedle() { const g = new THREE.Group(); const m = metal(0xe2e8ee, 0.16); cyl(g, 0.018, 0.001, 0.4, m, 0, 0.2, 0, 14); cyl(g, 0.018, 0.018, 1.0, m, 0, 0.9, 0, 14); sph(g, 0.13, sm(0x2a8ae8, { roughness: 0.25 }), 0, 1.45, 0); shadowAll(g); g.userData.grip = V3(0, 1.5, -0.1); return g; }
export function makeScissors() { const g = new THREE.Group(); const m = metal(0xd4dbe0, 0.22), h = sm(0xe8302a, { roughness: 0.4 }); g.userData.b = []; for (const s of [-1, 1]) { const b = new THREE.Group(); b.position.y = 1.0; const sh = new THREE.Shape(); sh.moveTo(0, -1.0); sh.lineTo(s * 0.13, -0.2); sh.lineTo(s * 0.1, 0.3); sh.lineTo(-s * 0.05, 0.3); sh.lineTo(-s * 0.03, -0.9); sh.closePath(); const bl = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }), m); bl.position.z = s * 0.018 - 0.015; b.add(bl);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 12, 28), h); r.position.set(-s * 0.26, 0.72, 0); r.scale.y = 1.25; b.add(r); g.add(b); g.userData.b.push(b); } const pv = cyl(g, 0.05, 0.05, 0.1, metal(0x8a9298), 0, 1.0, 0); pv.rotation.x = Math.PI / 2; g.userData.open = (a) => { g.userData.b[0].rotation.z = a; g.userData.b[1].rotation.z = -a; }; shadowAll(g); g.userData.grip = V3(0, 1.85, 0); return g; }
export function makeTapeRoll(c = 0x18181c) { const g = new THREE.Group(); const p = [[0.26, -0.15], [0.55, -0.15], [0.57, -0.13], [0.57, 0.13], [0.55, 0.15], [0.26, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)); const r = new THREE.Mesh(new THREE.LatheGeometry(p, 48), sm(c, { roughness: 0.35, side: THREE.DoubleSide })); g.add(r); const q = [[0.235, -0.155], [0.265, -0.155], [0.265, 0.155], [0.235, 0.155], [0.235, -0.155]].map(([x, y]) => new THREE.Vector2(x, y)); g.add(new THREE.Mesh(new THREE.LatheGeometry(q, 40), sm(0xe8c890, { side: THREE.DoubleSide }))); shadowAll(g); return g; }
export function makePaintPot() { const g = new THREE.Group(); const p = [[0.0, 0], [0.42, 0], [0.45, 0.04], [0.45, 0.6], [0.41, 0.6], [0.41, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)); g.add(new THREE.Mesh(new THREE.LatheGeometry(p, 40), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.35, side: THREE.DoubleSide }))); const s = new THREE.Mesh(new THREE.CircleGeometry(0.41, 32), sm(0x0c0c0f, { roughness: 0.12 })); s.rotation.x = -Math.PI / 2; s.position.y = 0.46; g.add(s);
  const t = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#1c1c20'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 58px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ЧЁРНАЯ', w * 0.25, h / 2 + 4); c.fillText('ЧЁРНАЯ', w * 0.75, h / 2 + 4); }); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.456, 0.456, 0.34, 40, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); l.position.y = 0.3; l.rotation.y = Math.PI / 2; g.add(l); shadowAll(g); return g; }

export const CANR = 1.0;
export function makeCan() { const g = new THREE.Group(); const t = canvasTex(1024, 768, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff9a2a'); gr.addColorStop(1, '#f0601a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 46; i++) { c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(r() * w, r() * h, 5 + r() * 14, 0, 7); c.fill(); }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, h * 0.72); c.bezierCurveTo(w * 0.25, h * 0.58, w * 0.25, h * 0.86, w * 0.5, h * 0.72); c.bezierCurveTo(w * 0.75, h * 0.58, w * 0.75, h * 0.86, w, h * 0.72); c.lineTo(w, h * 0.82); c.bezierCurveTo(w * 0.75, h * 0.94, w * 0.75, h * 0.68, w * 0.5, h * 0.82); c.bezierCurveTo(w * 0.25, h * 0.94, w * 0.25, h * 0.68, 0, h * 0.82); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 66px Mont'; c.lineJoin = 'round'; for (const x of [w * 0.25, w * 0.75]) { c.lineWidth = 14; c.strokeStyle = '#a83a0a'; c.strokeText('ЛИМОНАД', x, h * 0.2); c.fillStyle = '#fff'; c.fillText('ЛИМОНАД', x, h * 0.2); } });
  const p = [[0, 0.08], [0.7, 0.02], [0.78, 0], [CANR, 0.22], [CANR, 3.1], [0.82, 3.36], [0.84, 3.42], [0.78, 3.42], [0.76, 3.34], [0, 3.34]].map(([x, y]) => new THREE.Vector2(x, y)); g.add(new THREE.Mesh(new THREE.LatheGeometry(p, 64), new THREE.MeshStandardMaterial({ color: 0xd8dee2, metalness: 0.75, roughness: 0.28, side: THREE.DoubleSide })));
  const l = new THREE.Mesh(new THREE.CylinderGeometry(CANR + 0.004, CANR + 0.004, 2.8, 64, 1, true), new THREE.MeshStandardMaterial({ map: t, metalness: 0.35, roughness: 0.35 })); l.position.y = 1.68; l.rotation.y = Math.PI / 2; g.add(l);
  const tb = cyl(g, 0.2, 0.2, 0.03, metal(0xc8d0d4), 0, 3.38, 0.2, 20); tb.scale.z = 1.5; const a = FOIL * 1.25 / CANR; const hole = new THREE.Mesh(new THREE.CylinderGeometry(CANR + 0.009, CANR + 0.009, FOIL * 1.25, 20, 1, true, -a / 2, a), new THREE.MeshBasicMaterial({ color: 0x1a1412 })); hole.position.y = 1.5; g.add(hole); hole.visible = false; shadowAll(g); hole.castShadow = false; g.userData.hole = hole; return g; }

// light ray along a polyline; setK(k) grows it
export function makeRay(pts, r = 0.012, col = new THREE.Color(1.7, 1.35, 0.45)) { const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, toneMapped: false }); const seg = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), m); c.geometry.translate(0, 0.5, 0); c.position.copy(pts[i - 1]); c.quaternion.setFromUnitVectors(V3(0, 1, 0), pts[i].clone().sub(pts[i - 1]).normalize()); g.add(c); seg.push([c, tot, l]); tot += l; }
  const hd = new THREE.Mesh(new THREE.SphereGeometry(r * 2.2, 12, 8), m); g.add(hd); g.userData.setK = (k, op = 1) => { g.visible = k > 0 && op > 0.01; m.opacity = op; const d = clamp(k) * tot; for (const [c, s, l] of seg) { const q = clamp((d - s) / l); c.visible = q > 0.001; c.scale.y = Math.max(0.001, q * l); if (d >= s && d <= s + l + 1e-6) hd.position.copy(c.position).add(V3(0, q * l, 0).applyQuaternion(c.quaternion)); } }; return g; }

// ---------- clay cat (sits facing +Z, ~0.95 high) ----------
export function makeCat() { const g = new THREE.Group(); const fur = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#f0923a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c4621c'; c.lineWidth = 26; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = 30 + i * 76; c.beginPath(); c.moveTo(x, 40); c.quadraticCurveTo(x + 24, 150, x - 6, 250); c.stroke(); } }); const fm = new THREE.MeshStandardMaterial({ map: fur, roughness: 0.6 }), wm = sm(0xfff2de), pk = sm(0xf08a8a), bk = sm(0x141010, { roughness: 0.2 });
  const body = sph(g, 0.27, fm, 0, 0.3, -0.04); body.scale.set(0.95, 1.18, 0.95); const ch = sph(g, 0.17, wm, 0, 0.33, 0.12); ch.scale.set(0.9, 1.2, 0.75); for (const s of [-1, 1]) { const l = cyl(g, 0.062, 0.07, 0.34, fm, s * 0.1, 0.18, 0.19, 18); l.rotation.x = -0.08; const p = sph(g, 0.078, wm, s * 0.1, 0.045, 0.235); p.scale.set(1, 0.65, 1.25); const th = sph(g, 0.14, fm, s * 0.2, 0.13, -0.02); th.scale.set(0.75, 0.95, 1.3); }
  const head = new THREE.Group(); head.position.set(0, 0.66, 0.04); g.add(head); const sk = sph(head, 0.25, fm, 0, 0.1, 0); sk.scale.set(1.12, 0.94, 0.95); const mz = []; for (const s of [-1, 1]) { const m = sph(head, 0.075, wm, s * 0.055, 0.035, 0.21); m.scale.set(1, 0.8, 0.8); const e = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.2, 20), fm); e.position.set(s * 0.17, 0.33, 0); e.rotation.z = -s * 0.32; e.scale.z = 0.6; head.add(e); const e2 = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.13, 20), pk); e2.position.set(s * 0.17, 0.32, 0.035); e2.rotation.z = -s * 0.32; e2.scale.z = 0.5; head.add(e2);
    const ey = new THREE.Group(); ey.position.set(s * 0.115, 0.13, 0.205); const w = sph(ey, 0.062, bk); w.scale.set(0.85, 1.15, 0.5); sph(ey, 0.02, new THREE.MeshBasicMaterial({ color: 0xffffff }), -0.015, 0.03, 0.03); head.add(ey); mz.push(ey); for (let k = -1; k <= 1; k++) { const wh = cyl(head, 0.004, 0.003, 0.2, wm, s * 0.2, 0.03 + k * 0.025, 0.2, 6); wh.rotation.z = Math.PI / 2 + k * s * 0.18; wh.rotation.y = -s * 0.4; } }
  const ns = sph(head, 0.026, pk, 0, 0.075, 0.275); ns.scale.set(1.3, 0.8, 0.8); const bow = new THREE.Group(); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.12, 16), sm(0x2a7ad8)); b.rotation.z = s * Math.PI / 2; b.position.x = s * 0.06; bow.add(b); } sph(bow, 0.03, sm(0xffd21f)); bow.position.set(0, 0.52, 0.25); g.add(bow);
  const tail = []; let par = new THREE.Group(); par.position.set(0.12, 0.08, -0.25); g.add(par); for (let i = 0; i < 9; i++) { const s = sph(par, 0.055 - i * 0.002, i > 6 ? wm : fm, 0, 0, 0); s.scale.y = 1.4; tail.push(par); const n = new THREE.Group(); n.position.y = 0.075; par.add(n); par = n; }
  shadowAll(g); g.userData = { head, eyes: mz, tail, anim: (t, happy = 0) => { tail.forEach((q, i) => { q.rotation.z = i ? Math.sin(t * 3 - i * 0.5) * 0.16 - 0.08 : -0.9; }); const bl = ((t + 0.5) % 2.7) < 0.12; head.rotation.x = -0.1 * happy; mz.forEach((e) => (e.scale.y = bl ? 0.18 : 1)); head.rotation.z = Math.sin(t * 1.4) * 0.09; head.rotation.y = Math.sin(t * 0.9) * 0.08; } }; return g; }
