// Models for «Дом-замок от зомби» (стиль 4): дом с окном и дверью на петле, траншея-ров вокруг участка (колья, шифер),
// дерево с колокольчиком, верёвка-шнур, доски, подъёмный мост (петли, верёвки, лебёдка, рычаг, «ПОДПИШИСЬ» снизу),
// башни и зубцы замка, блочный зомби (своё лицо, зелёная кожа с пятнами, рваная рубашка, короткие рукава).
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { BlockyChar } from '../blocky.js';
import * as TX from '../tex.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- раскладка ----------
// дом: x −2.5…2.5, z −8.5…−4.5; дверь на правой (+x) стене, окно для шнура — на передней (+z)
export const HOUSE = { x0: -2.5, x1: 2.5, z0: -8.5, z1: -4.5, H: 2.8, doorZ: -6.5, winX: -1.4, winY0: 1.0, winY1: 1.9 };
// траншея-кольцо шириной 2 м: внутренний остров и внешняя граница; передний отрезок обрезан плоскостью разреза z = 0
export const TR = { ix0: -4.5, ix1: 4.5, iz0: -10.5, iz1: -2.0, ox0: -6.5, ox1: 6.5, oz0: -12.5, oz1: 0, D: 2.4 };
export const BRIDGE = { x: 4.42, z: -6.5, L: 2.55, W: 1.6, T: 0.14 };
export const TREE = { x: -34, z: 10.0, branchY: 3.15 };  // впереди-слева: верёвка подходит к окну спереди, а не вдоль стены
export const BELL = V3(TREE.x + 1.75, TREE.branchY - 0.12, TREE.z + 0.0);
export const WINDOW = V3(HOUSE.winX, 1.55, HOUSE.z1);

const wood = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });

// ---------- дом ----------
export function makeHouse() {
  const g = new THREE.Group(); const H = HOUSE;
  const pl = TX.planks(14, ['#c98a4e', '#b97a42', '#d39556', '#a86c3a']);
  const wallM = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8 }); pl.map.repeat.set(1.2, 1.2);
  const inner = sm(0x6a4a36, { roughness: 0.95 }); const frame = sm(0xf4efe4); const T = 0.18;
  const W = (x0, x1, y0, y1, z0, z1, m = wallM) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(b); return b; };
  // фундамент
  W(H.x0 - 0.08, H.x1 + 0.08, 0, 0.28, H.z0 - 0.08, H.z1 + 0.08, sm(0x8f8a80, { roughness: 0.9 }));
  // задняя и левая стены
  W(H.x0, H.x1, 0.28, H.H, H.z0, H.z0 + T); W(H.x0, H.x0 + T, 0.28, H.H, H.z0, H.z1);
  // правая стена с дверным проёмом z −7.05…−5.95, y до 2.1
  const dz0 = H.doorZ - 0.55, dz1 = H.doorZ + 0.55, dy = 2.1;
  W(H.x1 - T, H.x1, 0.28, H.H, H.z0, dz0); W(H.x1 - T, H.x1, 0.28, H.H, dz1, H.z1); W(H.x1 - T, H.x1, dy, H.H, dz0, dz1);
  // передняя стена с окном
  const wx0 = H.winX - 0.5, wx1 = H.winX + 0.5;
  W(H.x0, wx0, 0.28, H.H, H.z1 - T, H.z1); W(wx1, H.x1, 0.28, H.H, H.z1 - T, H.z1); W(wx0, wx1, 0.28, H.winY0, H.z1 - T, H.z1); W(wx0, wx1, H.winY1, H.H, H.z1 - T, H.z1);
  // второе (глухое) окно справа на фасаде
  box(g, 1.0, 0.95, 0.06, frame, 1.2, 1.45, H.z1 + 0.02); box(g, 0.84, 0.8, 0.05, sm(0x9ad0ff, { roughness: 0.15, metalness: 0.2, emissive: 0x24385a, emissiveIntensity: 0.25 }), 1.2, 1.45, H.z1 + 0.05); box(g, 0.05, 0.8, 0.07, frame, 1.2, 1.45, H.z1 + 0.07); box(g, 0.84, 0.05, 0.07, frame, 1.2, 1.45, H.z1 + 0.07);
  // рама открытого окна + ставни + подоконник
  for (const [x, y, w, h] of [[wx0 + 0.04, (H.winY0 + H.winY1) / 2, 0.08, H.winY1 - H.winY0 + 0.16], [wx1 - 0.04, (H.winY0 + H.winY1) / 2, 0.08, H.winY1 - H.winY0 + 0.16], [H.winX, H.winY1 + 0.04, 1.0, 0.08]]) box(g, w, h, 0.05, frame, x, y, H.z1 + 0.025);
  box(g, 1.15, 0.07, 0.22, frame, H.winX, H.winY0 - 0.02, H.z1 + 0.06);
  const shut = sm(0x3f7a4a); for (const s of [-1, 1]) { box(g, 0.42, 0.98, 0.05, shut, H.winX + s * 0.76, (H.winY0 + H.winY1) / 2, H.z1 + 0.03); box(g, 0.42, 0.05, 0.06, sm(0x2e5a36), H.winX + s * 0.76, (H.winY0 + H.winY1) / 2, H.z1 + 0.06); }
  // интерьер: пол, тёмные стены изнутри (виден через окно), лампа
  W(H.x0 + T, H.x1 - T, 0.28, 0.3, H.z0 + T, H.z1 - T, sm(0x8a5a3a));
  W(H.x0 + T, H.x1 - T, 0.3, H.H, H.z0 + T, H.z0 + T + 0.02, inner);
  W(H.x0 + T, H.x1 - T, H.H - 0.02, H.H, H.z0 + T, H.z1 - T, inner);
  // крыша: двускатная вдоль x
  const d = H.z1 - H.z0 + 0.7; const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(0, 1.55); sh.lineTo(d / 2, 0); sh.lineTo(d / 2, -0.12); sh.lineTo(0, 1.43); sh.lineTo(-d / 2, -0.12); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: H.x1 - H.x0 + 0.6, bevelEnabled: false }); rg.translate(0, 0, -(H.x1 - H.x0 + 0.6) / 2); rg.rotateY(Math.PI / 2);
  const roofT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c8452f'; c.fillRect(0, 0, w, h); const r = rng(3); for (let y = 0; y < h; y += 32) for (let x = -(y % 64) / 2; x < w; x += 32) { c.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.12})`; c.fillRect(x + 2, y + 2, 28, 26); c.fillStyle = 'rgba(80,10,0,0.45)'; c.fillRect(x, y + 28, 32, 4); } }, [2, 2]);
  const roof = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.8 })); roof.position.set(0, H.H, (H.z0 + H.z1) / 2); g.add(roof);
  // фронтоны
  const gs = new THREE.Shape(); gs.moveTo(-(H.z1 - H.z0) / 2, 0); gs.lineTo(0, 1.35); gs.lineTo((H.z1 - H.z0) / 2, 0); gs.closePath(); const gg = new THREE.ShapeGeometry(gs);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(gg, wallM); m.rotation.y = s * Math.PI / 2; m.position.set(s > 0 ? H.x1 : H.x0, H.H, (H.z0 + H.z1) / 2); g.add(m); }
  box(g, 0.5, 1.2, 0.5, sm(0x8a4a3a), -1.3, H.H + 1.1, -7.2); box(g, 0.6, 0.12, 0.6, sm(0x5a3a30), -1.3, H.H + 1.72, -7.2);
  // крыльцо у двери
  box(g, 1.0, 0.16, 1.9, wood(0x9a6a3a), H.x1 + 0.5, 0.08, H.doorZ); box(g, 0.5, 0.1, 1.3, wood(0x8a5a32), H.x1 + 1.15, 0.05, H.doorZ);
  // дверь на петле (pivot у петли z = dz1)
  const door = new THREE.Group(); door.position.set(H.x1 - 0.05, 0.28, dz1 - 0.02); g.add(door);
  const dm = wood(0x7a3f22); const dTex = TX.planks(21, ['#7a3f22', '#6e3820', '#84462a', '#723a20']); const dm2 = new THREE.MeshStandardMaterial({ map: dTex.map, roughness: 0.75 });
  box(door, 0.08, 1.8, 1.04, dm2, 0, 0.9, -0.53); box(door, 0.1, 0.12, 0.9, dm, 0.01, 0.4, -0.53); box(door, 0.1, 0.12, 0.9, dm, 0.01, 1.4, -0.53);
  const kn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), metal(0xd8b04a)); kn.position.set(0.08, 0.95, -0.92); door.add(kn);
  g.userData.door = door;
  // светильник в доме (тёплый)
  const lamp = new THREE.PointLight(0xffd8a0, 2.2, 5, 1.4); lamp.position.set(H.winX + 0.2, 2.2, H.z1 - 1.2); g.add(lamp); g.userData.lamp = lamp;
  shadowAll(g); return g;
}

// ---------- шифер: волнистый лист (геометрия-плоскость с волной, не кубизируется) ----------
let slateGeoC = null;
export function slateGeo() {
  if (slateGeoC) return slateGeoC; const w = 1.0, h = TR.D; const g = new THREE.PlaneGeometry(w, h, 40, 1); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, 0.035 * (1 - Math.cos((x + w / 2) / w * Math.PI * 2 * 6.5))); }
  g.computeVertexNormals(); g.translate(0, h / 2, 0); slateGeoC = g; return g;
}
export function slateMat() {
  const t = canvasTex(256, 512, (c, w, h) => { c.fillStyle = '#a8adaa'; c.fillRect(0, 0, w, h); const r = rng(5);
    for (let i = 0; i < 900; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'; c.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
    for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(90,110,70,0.18)'; c.beginPath(); c.arc(r() * w, h - r() * 80, 10 + r() * 30, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); });
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, side: THREE.DoubleSide });
}

// ---------- кол: квадратный брусок с четырёхгранным остриём ----------
export function stakeGeo() {
  const s = new THREE.BoxGeometry(0.1, 0.62, 0.1); s.translate(0, 0.31, 0);
  const tip = new THREE.ConeGeometry(0.075, 0.26, 4, 1); tip.rotateY(Math.PI / 4); tip.translate(0, 0.62 + 0.13, 0);
  const a = s.toNonIndexed(), b = tip.toNonIndexed(); const pos = [], nor = [], uv = [];
  for (const q of [a, b]) { pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); uv.push(...q.attributes.uv.array); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.computeVertexNormals(); return out;
}

// ---------- дерево с колокольчиком ----------
export function makeBell() {
  const g = new THREE.Group(); const gold = metal(0xe8b83a, 0.3);
  box(g, 0.05, 0.12, 0.05, metal(0x6a5a40), 0, -0.04, 0);
  const pivot = new THREE.Group(); pivot.position.y = -0.1; g.add(pivot);
  box(pivot, 0.2, 0.08, 0.2, gold, 0, -0.05, 0, 0.03); box(pivot, 0.28, 0.2, 0.28, gold, 0, -0.18, 0, 0.05); box(pivot, 0.38, 0.07, 0.38, gold, 0, -0.31, 0, 0.03);
  box(pivot, 0.08, 0.08, 0.08, metal(0x8a6a2a), 0, -0.37, 0, 0.02);
  shadowAll(g); g.userData.pivot = pivot; return g;
}

// ---------- доски, мост, петли, лебёдка, рычаг ----------
export function makePlank(len = 2.9) {
  const g = new THREE.Group(); const t = TX.planks(31, ['#c8925a', '#b98450', '#d29c62', '#c08a52']);
  box(g, len, 0.07, 0.3, new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.8 }), len / 2, 0.035, 0); shadowAll(g); return g;
}
function subscribeTex() {
  return canvasTex(1024, 640, (c, w, h) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h);
    c.font = '900 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(245,240,225,0.92)';
    c.save(); c.translate(w / 2, h * 0.42); c.rotate(-0.04); c.fillText('ПОДПИШИСЬ', 0, 0); c.restore();
    c.fillStyle = 'rgba(230,50,40,0.95)'; c.beginPath(); c.roundRect(w / 2 - 170, h * 0.66, 340, 120, 26); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2 - 34, h * 0.66 + 30); c.lineTo(w / 2 + 44, h * 0.66 + 60); c.lineTo(w / 2 - 34, h * 0.66 + 90); c.closePath(); c.fill();
    const r = rng(9); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.5})`; c.fillRect(r() * w, r() * h, 3 + r() * 9, 2 + r() * 5); } }, [1, 1]);
}
// подъёмный мост: pivot на петлях у порога (x = BRIDGE.x), настил уходит в +x; rotation.z = π/2 — поднят стеной
export function makeBridge() {
  const B = BRIDGE; const g = new THREE.Group(); g.position.set(B.x, 0.0, B.z);
  const t = TX.planks(41, ['#9a6232', '#8a5628', '#a66a38', '#8f5a2c']); const deckM = new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.8 });
  const deck = new THREE.Group(); g.add(deck);
  box(deck, B.L, B.T, B.W, deckM, B.L / 2, B.T / 2, 0);
  const iron = metal(0x3a3c40, 0.45);
  for (const x of [0.35, B.L / 2, B.L - 0.3]) box(deck, 0.12, B.T + 0.03, B.W + 0.03, iron, x, B.T / 2, 0);
  for (const x of [0.35, B.L / 2, B.L - 0.3]) for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), metal(0x8a8c90, 0.3)); r.position.set(x, B.T + 0.02, s * 0.6); deck.add(r); }
  // кольца для верёвок на дальнем крае
  for (const s of [-1, 1]) box(deck, 0.14, 0.16, 0.06, iron, B.L - 0.12, B.T + 0.08, s * (B.W / 2 - 0.08));
  // «ПОДПИШИСЬ» на нижней стороне (видно, когда мост поднят)
  const sub = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.94), new THREE.MeshStandardMaterial({ map: subscribeTex(), transparent: true, alphaTest: 0.05, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
  sub.matrixAutoUpdate = true; const m = new THREE.Matrix4().makeBasis(V3(0, 0, -1), V3(1, 0, 0), V3(0, -1, 0)); sub.quaternion.setFromRotationMatrix(m); sub.position.set(B.L / 2 + 0.08, -0.006, 0); deck.add(sub);
  shadowAll(g); g.userData.deck = deck; return g;
}
export function makeHinges() {
  const g = new THREE.Group(); const iron = metal(0x2e3034, 0.4); const B = BRIDGE;
  for (const s of [-1, 1]) { const z = B.z + s * 0.5; box(g, 0.34, 0.1, 0.22, iron, B.x - 0.12, 0.06, z, 0.02); const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 14), metal(0x5a5c60, 0.35)); bar.rotation.x = Math.PI / 2; bar.position.set(B.x, 0.08, z); g.add(bar);
    box(g, 0.5, 0.05, 0.18, iron, B.x + 0.25, 0.165, z, 0.015); for (const x of [0.12, 0.38]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), metal(0x9a9ca0, 0.3)); b.position.set(B.x + x, 0.2, z); g.add(b); } }
  shadowAll(g); return g;
}
export const WINCH = V3(HOUSE.x1 + 0.22, 2.45, HOUSE.doorZ);
export function makeWinch() {
  const g = new THREE.Group(); g.position.copy(WINCH); const iron = metal(0x3a3c40, 0.45);
  for (const s of [-1, 1]) box(g, 0.32, 0.42, 0.06, iron, -0.04, 0, s * 0.62);
  box(g, 0.12, 0.5, 1.4, wood(0x6a4426), -0.17, 0, 0);
  const drum = new THREE.Group(); g.add(drum); const dm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.18, 16), wood(0x8a5a32)); dm.rotation.x = Math.PI / 2; drum.add(dm);
  for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 6, 16), sm(0xd8c08a, { roughness: 1 })); r.position.z = -0.48 + i * 0.03 + (i > 4 ? 0.8 : 0); drum.add(r); }
  const crank = new THREE.Group(); crank.position.z = 0.68; drum.add(crank); box(crank, 0.05, 0.3, 0.04, iron, 0, 0.13, 0); box(crank, 0.05, 0.05, 0.16, sm(0xc83a2a), 0, 0.27, 0.08);
  shadowAll(g); g.userData.drum = drum; return g;
}
export const LEVER = V3(HOUSE.x1 + 0.75, 0.16, HOUSE.doorZ + 1.15);
export function makeLever() {
  const g = new THREE.Group(); g.position.copy(LEVER); const iron = metal(0x3a3c40, 0.45);
  box(g, 0.3, 0.14, 0.22, iron, 0, 0.07, 0, 0.02);
  const piv = new THREE.Group(); piv.position.y = 0.12; g.add(piv);
  box(piv, 0.05, 0.75, 0.05, metal(0x6a6c70, 0.35), 0, 0.37, 0); box(piv, 0.1, 0.12, 0.1, sm(0xe0302a), 0, 0.78, 0, 0.03);
  shadowAll(g); g.userData.piv = piv; return g;
}
// толстая верёвка между двумя точками мира (обновляется каждый кадр)
export function makeRopeSeg(r = 0.035, col = 0xd8c08a) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 1, r * 2), new THREE.MeshStandardMaterial({ color: col, roughness: 1, map: canvasTex(32, 128, (c, w, h) => { c.fillStyle = '#d8c08a'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,60,20,0.5)'; c.lineWidth = 4; for (let y = -w; y < h; y += 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + w); c.stroke(); } }, [1, 6]) }));
  m.castShadow = true; m.userData.set = (a, b) => { const d = b.clone().sub(a); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, Math.max(0.001, d.length()), 1); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); };
  return m;
}
// провисающий шнур от колокольчика к окну: TubeGeometry с drawRange (растёт по ходу)
export function makeCord(a, b, sag = 1.6) {
  const pts = []; for (let i = 0; i <= 80; i++) { const u = i / 80; const p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); pts.push(p); }
  const curve = new THREE.CatmullRomCurve3(pts); const geo = new THREE.TubeGeometry(curve, 240, 0.03, 6, false);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe8d6a8, roughness: 1 })); m.castShadow = true; m.userData.curve = curve; m.userData.total = geo.index.count; return m;
}

// ---------- замок: башни и зубцы ----------
function stoneMat(seed = 3) { const b = TX.brick(seed, [150, 148, 140]); b.map.repeat.set(1, 2); return new THREE.MeshStandardMaterial({ map: b.map, roughness: 0.9 }); }
export function makeTower(h = 4.8, w = 1.35) {
  const g = new THREE.Group(); const m = stoneMat(); const top = sm(0x9a968c, { roughness: 0.9 });
  box(g, w, h, w, m, 0, h / 2, 0); box(g, w + 0.2, 0.2, w + 0.2, top, 0, h + 0.1, 0);
  const n = 3; for (let i = 0; i < n; i++) for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i - (n - 1) / 2) * (w + 0.2) / n; box(g, sz ? 0.32 : 0.22, 0.32, sx ? 0.32 : 0.22, top, sx ? sx * (w / 2 + 0.0) : k, h + 0.36, sz ? sz * (w / 2 + 0.0) : k); }
  box(g, 0.24, 0.42, 0.06, sm(0x2a2420), 0, h * 0.72, w / 2 + 0.01); box(g, 0.24, 0.42, 0.06, sm(0x2a2420), w / 2 + 0.01, h * 0.45, 0).rotation.y = Math.PI / 2;
  box(g, 0.05, 1.3, 0.05, metal(0x6a6c70), 0, h + 0.85, 0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.45, 8, 1), new THREE.MeshStandardMaterial({ color: 0xe8302a, side: THREE.DoubleSide, roughness: 0.7 })); flag.position.set(0.4, h + 1.25, 0); g.add(flag); g.userData.flag = flag;
  shadowAll(g); return g;
}
export function makeWallRun(len, h = 0.75) {
  const g = new THREE.Group(); const m = stoneMat(7); const top = sm(0x9a968c, { roughness: 0.9 });
  box(g, len, h, 0.36, m, 0, h / 2, 0); const n = Math.max(2, Math.round(len / 0.55));
  for (let i = 0; i < n; i += 1) if (i % 2 === 0) box(g, len / n * 0.98, 0.28, 0.4, top, -len / 2 + (i + 0.5) * len / n, h + 0.14, 0);
  shadowAll(g); return g;
}

// ---------- зомби ----------
const zfCache = new Map();
// лицо зомби: тёмные провалы глаз с красными точками, нахмуренные брови, ноздри, рот: 'closed' | 'open' | 'roar'
export function zombieFace(mouth = 'closed', eyes = 'open') {
  const key = mouth + eyes; if (zfCache.has(key)) return zfCache.get(key);
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const cx = S / 2, ey = 236;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  for (const s of [-1, 1]) { const x = cx + s * 112;
    g.fillStyle = 'rgba(25,45,12,0.35)'; rr(x - 86, ey - 52, 172, 112, 26); g.fill();
    if (eyes === 'x') { g.strokeStyle = '#140d0c'; g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 32, ey - 28); g.lineTo(x + 32, ey + 28); g.moveTo(x + 32, ey - 28); g.lineTo(x - 32, ey + 28); g.stroke(); }
    else { g.fillStyle = '#140d0c'; rr(x - 66, ey - 30, 132, 60, 10); g.fill();
      g.fillStyle = '#ff3a26'; rr(x - s * 14 - 13, ey - 13, 26, 26, 5); g.fill(); g.fillStyle = '#ffd0b0'; g.fillRect(x - s * 14 - 6, ey - 7, 9, 9); }
    g.save(); g.translate(x, ey - 78); g.rotate(s * 0.22); g.fillStyle = '#2c4818'; rr(-74, -15, 148, 30, 6); g.fill(); g.restore(); }
  g.fillStyle = '#2a4014'; g.fillRect(cx - 34, 322, 22, 20); g.fillRect(cx + 12, 322, 22, 20);
  const my = 410;
  if (mouth === 'closed') { g.fillStyle = '#1a0f0c'; rr(cx - 92, my - 14, 184, 28, 6); g.fill(); g.fillStyle = '#d8d0a8'; for (let i = 0; i < 5; i++) g.fillRect(cx - 74 + i * 34, my - 14, 14, 12); }
  else { const w = mouth === 'roar' ? 230 : 180, h = mouth === 'roar' ? 120 : 78; g.fillStyle = '#3a0e0c'; rr(cx - w / 2, my - h / 2, w, h, 12); g.fill();
    g.fillStyle = '#c8404a'; g.beginPath(); g.ellipse(cx, my + h * 0.38, w * 0.3, h * 0.25, 0, 0, 7); g.fill();
    g.fillStyle = '#e8e0b8'; for (let i = 0; i < 6; i++) { const tx = cx - w / 2 + 10 + i * (w - 20) / 6; g.fillRect(tx, my - h / 2, (w - 20) / 6 - 8, 16 + (i % 2) * 10); if (i % 2 === 0) g.fillRect(tx + 4, my + h / 2 - 18, (w - 20) / 6 - 12, 18); } }
  // шрам-шов на щеке
  g.strokeStyle = 'rgba(40,30,20,0.75)'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx + 150, 300); g.lineTo(cx + 190, 370); g.stroke(); for (let i = 0; i < 4; i++) { const u = i / 3; g.beginPath(); g.moveTo(cx + 150 + 40 * u - 14, 300 + 70 * u + 6); g.lineTo(cx + 150 + 40 * u + 14, 300 + 70 * u - 6); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; zfCache.set(key, t); return t;
}
let zSkinC = null;
function zombieSkin() { if (zSkinC) return zSkinC; zSkinC = canvasTex(256, 256, (c, w, h) => { const r = rng(17); c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const s = 10 + r() * 26; c.fillStyle = r() > 0.45 ? `rgba(40,80,20,${0.18 + r() * 0.2})` : `rgba(210,255,170,${0.15 + r() * 0.2})`; c.beginPath(); c.roundRect(r() * w, r() * h, s, s * (0.6 + r() * 0.6), 4); c.fill(); }
  for (let i = 0; i < 10; i++) { c.fillStyle = 'rgba(90,40,30,0.25)'; c.fillRect(r() * w, r() * h, 6 + r() * 8, 3 + r() * 6); } }, [1, 1]); return zSkinC; }
let tornC = null;
function tornTex() { if (tornC) return tornC; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const r = rng(23); g.fillStyle = '#6aa84a'; g.beginPath(); g.moveTo(0, 256); let x = 0; while (x < 512) { const w = 30 + r() * 50; g.lineTo(x + w * 0.5, 256 - 60 - r() * 120); g.lineTo(x + w, 256 - 10 - r() * 30); x += w; } g.lineTo(512, 256); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 5; g.stroke();
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(40,30,20,${0.2 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * 512, 40 + r() * 120, 14 + r() * 26, 8 + r() * 14, r() * 3, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,0.3)'; for (let i = 0; i < 3; i++) { const px = 60 + r() * 380, py = 30 + r() * 60; g.fillRect(px, py, 26, 26); g.fillStyle = '#6aa84a'; g.fillRect(px + 4, py + 4, 18, 18); g.fillStyle = 'rgba(0,0,0,0.3)'; }
  tornC = new THREE.CanvasTexture(c); tornC.colorSpace = THREE.SRGBColorSpace; tornC.anisotropy = 8; return tornC; }
const Z_SHIRTS = ['#2fb0b8', '#2aa0a8', '#3a8f9a', '#5a7a8a', '#8a5a3a', '#2fb0b8', '#6a6a72', '#2fb0b8', '#9a3a3a', '#3aa0b0'];
const Z_PANTS = ['#3c3cb0', '#3a3aa0', '#2a3a7a', '#4a4a5a', '#3c3cb0', '#5a4a3a', '#3c3cb0', '#2c3c8c'];
export function makeZombie(i = 0) {
  const skin = ['#6aa84a', '#64a046', '#72ae50', '#5e9a42'][i % 4];
  const z = new BlockyChar({ skin, coat: Z_SHIRTS[i % Z_SHIRTS.length], pants: Z_PANTS[i % Z_PANTS.length], shoes: '#5a5a5e', sole: '#3a3a3c', hair: null, hairStyle: 'none', top: 'tee', neck: 0.015, cuff: skin });
  // кожа с пятнами
  z.M.skin.map = zombieSkin(); z.M.skin.color.set(skin); z.M.skin.needsUpdate = true;
  // короткие рукава: предплечье и локоть — кожа, без манжет
  z.elbows.forEach((el) => { for (const c of [...el.children]) { if (!c.isMesh) continue; if (c.userData.decal) { el.remove(c); continue; } c.material = z.M.skin; } });
  // рваный низ рубашки (спереди и сзади)
  for (const [zz, ry] of [[0.1565, 0], [-0.1565, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: tornTex(), transparent: true, alphaTest: 0.05, depthWrite: false, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.position.set(0, 0.155, zz); m.rotation.y = ry; m.renderOrder = 2; m.userData.decal = true; z.spine.add(m); }
  z.faceMat.map = zombieFace('closed'); z.faceMat.needsUpdate = true;
  z.zface = (mouth, eyes = 'open') => { z.faceMat.map = zombieFace(mouth, eyes); };
  z.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return z;
}
// поза зомби: руки вперёд, лёгкая качка; ph — фаза шага, walk — 0/1
export function zombiePose(walkPoseFn, ph, walk = 1, sway = 0, reach = 1) {
  const w = walkPoseFn(ph, 0.32 * walk); const s = Math.sin(ph * 0.5 + sway);
  return { ...w, armR: [1.45 * reach + 0.08 * Math.sin(ph + 1), 0.06, 0], armL: [1.4 * reach + 0.08 * Math.sin(ph), 0.1, 0], elbowR: 0.12, elbowL: 0.2, spine: [0.1, 0.06 * s, 0.05 * s], head: [0.05, 0.12 * Math.sin(sway * 3), 0.18 * Math.sin(sway * 2 + 1)] };
}
