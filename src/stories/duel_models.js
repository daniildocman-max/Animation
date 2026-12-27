// Models for «Перехитрил на дуэли»: wild-west town (false-front facades with porches and signs), clock tower with
// moving hands and a bell, cowboy hats, revolvers, gun belts with holsters, western suede hoodie with fringe, hood and
// a right patch pocket (x-ray-able), barrels, cacti, tumbleweed, mesas, glove, plaster.
import * as THREE from 'three';
import { clamp, lerp, rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, mergeGeo } from './bus_models.js';
import * as TX from '../tex.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------------- cowboy hat (head-local: sits on a Char3D head) ----------------
export function makeCowboyHat(col = 0x9a6a3a, band = 0x3a2418, o = {}) {
  const g = new THREE.Group(); const M = sm(col, { roughness: 0.8 }), B = sm(band, { roughness: 0.6 });
  // brim: disc with sides curled up
  const bg = new THREE.CylinderGeometry(0.56, 0.56, 0.03, 48, 1); const p = bg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const r = Math.hypot(x, z); const side = Math.abs(x) / 0.56; p.setY(i, p.getY(i) + Math.pow(clamp((r - 0.3) / 0.26), 2) * (0.13 * side * side - 0.03 * (1 - side))); }
  bg.computeVertexNormals(); const brim = new THREE.Mesh(bg, M); brim.scale.set(1, 1, 1.12); g.add(brim);
  // crown: tapered, pinched top crease
  const cg = new THREE.CylinderGeometry(0.235, 0.285, 0.3, 40, 6); const q = cg.attributes.position;
  for (let i = 0; i < q.count; i++) { const y = q.getY(i), x = q.getX(i), z = q.getZ(i); if (y > 0.149) q.setY(i, y - 0.06 * Math.exp(-(x * x) / 0.012) - 0.02 * (Math.abs(z) / 0.24)); const pinch = clamp((y + 0.05) / 0.2); if (z > 0) q.setX(i, x * (1 - 0.18 * pinch * clamp(z / 0.24))); }
  cg.computeVertexNormals(); const crown = new THREE.Mesh(cg, M); crown.position.y = 0.16; crown.scale.z = 1.08; g.add(crown);
  const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.288, 0.06, 40, 1, true), B); bd.position.y = 0.04; bd.scale.z = 1.08; g.add(bd);
  if (o.studs) for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; const s = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), metal(0xd8dce4, 0.25)); s.position.set(Math.sin(a) * 0.29, 0.04, Math.cos(a) * 0.31); g.add(s); }
  // bullet hole decal (hidden by default)
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: 0x140c08 })); hole.position.set(0.1, 0.2, 0.27); hole.rotation.y = 0.35; hole.visible = !!o.hole; g.add(hole); g.userData.hole = hole;
  shadowAll(g); return g;
}

// ---------------- revolver: barrel along +z, grip down (-y), origin at the grip centre ----------------
export function makeRevolver(o = {}) {
  const g = new THREE.Group(); const S = metal(o.steel ?? 0x4a4e58, 0.3), W = sm(o.wood ?? 0x6a3a1e, { roughness: 0.55 }), Br = metal(0xc8a050, 0.3);
  const grip = box(g, 0.035, 0.11, 0.05, W, 0, -0.03, -0.02, 0.012); grip.rotation.x = -0.32;
  box(g, 0.04, 0.05, 0.11, S, 0, 0.045, 0.03, 0.008);                         // frame
  const drum = cyl(g, 0.032, 0.032, 0.06, S, 0, 0.05, 0.06, 6); drum.rotation.x = Math.PI / 2; drum.rotation.y = Math.PI / 6;
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const f = cyl(g, 0.006, 0.006, 0.062, metal(0x2a2c32, 0.4), Math.cos(a) * 0.033, 0.05 + Math.sin(a) * 0.033, 0.06, 6); f.rotation.x = Math.PI / 2; }
  const bar = cyl(g, 0.011, 0.012, 0.17, S, 0, 0.062, 0.175, 12); bar.rotation.x = Math.PI / 2;
  const ej = cyl(g, 0.006, 0.006, 0.1, S, 0, 0.04, 0.15, 8); ej.rotation.x = Math.PI / 2;
  box(g, 0.006, 0.014, 0.01, S, 0, 0.078, 0.255);                              // front sight
  const ham = box(g, 0.012, 0.035, 0.02, S, 0, 0.08, -0.015); ham.rotation.x = -0.5;
  const tg = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16, Math.PI), Br); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, 0.018, 0.035); g.add(tg);
  box(g, 0.006, 0.02, 0.006, S, 0, 0.018, 0.03);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.062, 0.265); g.add(muzzle); g.userData.muzzle = muzzle;
  shadowAll(g); return g;
}

// ---------------- gun belt with a holster (hips-local of Char3D). side: -1 = right hip, +1 = left hip ----------------
export function makeGunBelt(side = -1, col = 0x6a4022, o = {}) {
  const g = new THREE.Group(); const L = sm(col, { roughness: 0.6 }), Bk = metal(0xd8b860, 0.3);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.03, 8, 48), L); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.76, 1.4); belt.position.y = 0.05; belt.rotation.z = 0; g.add(belt);
  box(g, 0.085, 0.07, 0.02, Bk, 0, 0.05, 0.188, 0.006);
  for (let k = 0; k < 9; k++) { const a = Math.PI * (0.62 + k * 0.085) * (side < 0 ? 1 : -1) + (side < 0 ? 0 : Math.PI * 2); const x = Math.sin(a) * 0.255, z = Math.cos(a) * 0.255 * 0.78; const b = cyl(g, 0.009, 0.009, 0.05, metal(0xd8a840, 0.35), x, 0.07, z, 8); }
  // holster: hangs at the side, slightly forward
  const hol = new THREE.Group(); hol.position.set(side * 0.29, -0.06, 0.03); g.add(hol);
  const hb = box(hol, 0.06, 0.2, 0.09, L, 0, -0.06, 0.02, 0.02); hb.rotation.x = 0.12;
  box(hol, 0.05, 0.04, 0.06, sm(0x4a2a16), 0, -0.17, 0.035, 0.012);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.006, 6, 24), sm(0x3a2416)); tie.rotation.x = Math.PI / 2; tie.position.set(side * -0.04, -0.2, 0.0); tie.scale.set(0.6, 1, 0.8); hol.add(tie);
  // revolver sitting in the holster (grip up, barrel down)
  const gun = (o.makeGun || makeRevolver)(o.gun); gun.rotation.set(-Math.PI / 2 + 0.12, side > 0 ? Math.PI : 0, 0); gun.rotation.order = 'YXZ'; gun.position.set(0, 0.03, 0.03); hol.add(gun);
  if (o.makeHolster) { for (const m of [...hol.children]) if (m !== gun) m.removeFromParent(); hol.add(o.makeHolster(side, col)); }
  if (o.makeGun) { gun.rotation.set(Math.PI / 2 + 0.12, 0, 0, 'YXZ'); gun.position.set(0, 0.1, -0.03); } // стиль 5: ствол в кобуре, рукоять вверх и назад
  g.userData = { holster: hol, gun, gunHome: { p: gun.position.clone(), r: gun.rotation.clone() } };
  shadowAll(g); return g;
}

// ---------------- western suede hoodie: fringe yoke, hood (up/down), right patch pocket ----------------
// attaches to a Char3D (coat colour = hoodie colour). Returns { hoodUp, hoodDown, pocket, pocketFront, hole }.
export function dressHoodie(ch, col = '#9a6a3e', o = {}) {
  const M = ch.M.coat; const D = sm(new THREE.Color(col).offsetHSL(0, 0.02, -0.1), { roughness: 0.75 });
  // fringe across the chest (yoke) and on the sleeves
  const fr = new THREE.Group(); ch.spine.add(fr);
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.222, 0.05, 40, 1, true, -1.35, 2.7), D); yoke.position.y = 0.47; yoke.scale.z = 0.76; fr.add(yoke);
  for (let k = 0; k < 15; k++) { const a = -1.25 + k / 14 * 2.5; const f = box(fr, 0.018, 0.1 + hash(k) * 0.02, 0.008, D, Math.sin(a) * 0.218, 0.4, Math.cos(a) * 0.218 * 0.76 + 0.006); f.rotation.y = a; }
  for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) { const s = i ? 1 : -1; const f = box(ch.elbows[i], 0.008, 0.08, 0.016, D, s * 0.075, -0.06 - k * 0.055, 0); }
  // baggy body: a loose shell over the torso with soft vertical folds, wide ribbed hem
  { const prof = []; for (let i = 0; i <= 12; i++) { const v = i / 12; const y = -0.05 + v * 0.58; prof.push([0.272 - 0.04 * v * v + 0.008 * Math.sin(v * 9), y]); }
    const g = new THREE.BufferGeometry(); const NS = 64, pos = [], idx = [], uv = [];
    for (let i = 0; i <= 12; i++) for (let k = 0; k <= NS; k++) { const th = k / NS * Math.PI * 2; const [r0, y] = prof[i]; const fold = 1 + (0.03 * Math.sin(th * 9 + 0.6) + 0.015 * Math.sin(th * 5)) * (1 - i / 12); const r = r0 * fold; pos.push(r * Math.sin(th), y, r * Math.cos(th) * 0.8); uv.push(k / NS * 3, i / 12); }
    for (let i = 0; i < 12; i++) for (let k = 0; k < NS; k++) { const q = i * (NS + 1) + k, w = q + NS + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
    g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const body = new THREE.Mesh(g, M); body.material = M; ch.spine.add(body); body.userData.baggy = true;
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.262, 0.075, 48), D); hem.position.y = 0.02; hem.scale.z = 0.8; ch.hips.add(hem);
    for (let k = 0; k < 28; k++) { const th = k / 28 * Math.PI * 2; const rib = box(hem, 0.006, 0.07, 0.006, D, Math.sin(th) * 0.264, 0, Math.cos(th) * 0.264); rib.rotation.y = th; }
    // sleeves: loose cuffs bunched at the wrists
    for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.03, 8, 20), D); c.rotation.x = Math.PI / 2; c.position.y = -0.27; ch.elbows[i].add(c); } }
  // drawstrings
  for (const s of [-1, 1]) { const st = cyl(ch.spine, 0.006, 0.006, 0.16, sm(0xf0e6d0), s * 0.05, 0.56, 0.175, 6); st.rotation.x = 0.1; }
  // hood down (bunched on the back of the neck)
  const hoodDown = new THREE.Group(); ch.spine.add(hoodDown); hoodDown.position.set(0, 0.66, -0.12);
  { const h = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.065, 12, 32), M); h.rotation.x = Math.PI / 2 - 0.35; h.scale.set(1.05, 1, 0.8); hoodDown.add(h);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M); b.rotation.x = Math.PI + 0.9; b.position.set(0, -0.03, -0.08); b.scale.set(1.2, 0.8, 0.9); hoodDown.add(b); }
  // hood up (shell around the head, open face)
  const hoodUp = new THREE.Group(); ch.head.add(hoodUp); hoodUp.position.y = 0.3;
  { const g = new THREE.SphereGeometry(0.37, 36, 24, Math.PI * 0.72, Math.PI * 1.56, 0, Math.PI * 0.78); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, side: THREE.DoubleSide })); m.scale.set(1, 1.08, 1.02); hoodUp.add(m);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 10, 40, Math.PI * 1.35), D); rim.rotation.set(0, 0, -Math.PI * 0.175 + Math.PI / 2 - Math.PI * 0.5); rim.position.z = 0.2; rim.scale.set(1, 1.12, 1); rim.rotation.y = 0; hoodUp.add(rim);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.0, depthWrite: false })); sh.visible = false; hoodUp.add(sh); }
  hoodUp.visible = false;
  // kangaroo pouch across the belly: soft curved shell with slanted side openings; the right hand goes in from the side,
  // its fist makes a lump under the fabric (x-ray-able via pfMat)
  const pocket = new THREE.Group(); ch.spine.add(pocket);
  const pfMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).offsetHSL(0, 0.03, -0.07), roughness: 0.85, transparent: true, opacity: 1, side: THREE.DoubleSide });
  const LUMP = { th: -0.55, y: 0.11 };
  const pouchR = (th, y) => 0.296 + 0.012 * Math.cos(th * 2) + 0.075 * Math.exp(-((th - LUMP.th) ** 2) / 0.06 - ((y - LUMP.y) ** 2) / 0.006); // lump: fist + revolver under the fabric
  const half = (v) => 0.98 - 0.36 * v; // bottom wider than top → slanted openings
  const PY = (v) => 0.03 + v * 0.22;
  { const NU = 40, NV = 14, pos = [], idx = [], uv = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const v = j / NV, u = i / NU; const th = (u * 2 - 1) * half(v); const y = PY(v); const r = pouchR(th, y) - 0.012 * Math.pow(v, 6); pos.push(r * Math.sin(th), y, r * Math.cos(th) * 0.88); uv.push(u, v * 0.4); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const q = j * (NU + 1) + i, w = q + NU + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    pocket.add(new THREE.Mesh(g, pfMat));
    // rolled hems along both openings and the top seam
    const edge = (fn, n = 24) => { const pts = []; for (let k = 0; k <= n; k++) pts.push(fn(k / n)); return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.014, 8), D); };
    const at = (th, y, dr = 0.004) => { const r = pouchR(th, y) + dr; return V3(r * Math.sin(th), y, r * Math.cos(th) * 0.88); };
    for (const sd of [-1, 1]) pocket.add(edge((v) => at(sd * half(v), PY(v))));
    const top = edge((u) => { const th = (u * 2 - 1) * half(1); return at(th, PY(1) - 0.004); }, 32); pocket.add(top);
    // stitch line along the bottom
    const stM = new THREE.MeshBasicMaterial({ color: 0x5a3418 });
    for (let k = 0; k < 15; k++) { const th = (k / 14 * 2 - 1) * half(0) * 0.92; const p = at(th, PY(0) + 0.018, 0.003); const st = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.004, 0.003), stM); st.position.copy(p); st.rotation.y = th; pocket.add(st); }
  }
  // anchor on the fabric right over the fist (muzzle exit / hole / callouts)
  const pocketFront = new THREE.Group(); pocket.add(pocketFront);
  { const th = LUMP.th, y = LUMP.y + 0.01, r = pouchR(th, y); pocketFront.position.set(r * Math.sin(th), y, r * Math.cos(th) * 0.88); pocketFront.rotation.y = th * 0.8; }
  const hole = new THREE.Group(); hole.position.set(0, 0, 0.004); pocketFront.add(hole);
  { const sc = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), new THREE.MeshBasicMaterial({ color: 0x2a1408 })); hole.add(sc); const c = new THREE.Mesh(new THREE.CircleGeometry(0.014, 16), new THREE.MeshBasicMaterial({ color: 0x050302 })); c.position.z = 0.001; hole.add(c); }
  hole.visible = false;
  shadowAll(fr); shadowAll(hoodDown); shadowAll(hoodUp); shadowAll(pocket);
  return { hoodUp, hoodDown, pocket, pocketFront, pfMat, hole, pouchR, PZ: 0.88 };
}

// vest (two front panels + back) for the young hero
export function dressVest(ch, col = 0x6a4428) {
  const M = sm(col, { roughness: 0.75 }); const g = new THREE.Group(); ch.spine.add(g);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.247, 0.5, 40, 1, true, Math.PI * 0.62, Math.PI * 1.76), M); sh.position.y = 0.3; sh.scale.z = 0.76; sh.material.side = THREE.DoubleSide; g.add(sh);
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), metal(0xd8c080, 0.3)); b.position.set(0.07, 0.42 - k * 0.12, 0.173 + k * 0.004); g.add(b); }
  const star = new THREE.Mesh(new THREE.CircleGeometry(0.04, 5), metal(0xe0c060, 0.25)); star.position.set(0.12, 0.45, 0.165); star.rotation.y = 0.5; star.visible = false; g.add(star);
  shadowAll(g); return g;
}
// neckerchief (spine-local)
export function makeBandana(ch, col = 0xc8302a) {
  const M = sm(col, { roughness: 0.7 }); const g = new THREE.Group(); ch.spine.add(g);
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 10, 28), M); r.rotation.x = Math.PI / 2; r.position.y = 0.66; r.scale.set(1, 0.85, 1); g.add(r);
  const t = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.13, 3), M); t.rotation.set(Math.PI, 0, 0); t.scale.z = 0.3; t.position.set(0, 0.57, 0.15); t.rotation.x = Math.PI - 0.35; g.add(t);
  shadowAll(g); return g;
}
// spurs on boots (feet-local)
export function addSpurs(ch) { for (const f of ch.feet) { const sp = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12), metal(0xc8ccd4, 0.3)); sp.position.set(0, -0.02, -0.14); sp.rotation.y = Math.PI / 2; f.add(sp); } }
// sticking plaster (head-local, on the forehead)
export function makePlaster() { const g = new THREE.Group(); const M = sm(0xf0c8a0, { roughness: 0.7 }); for (const a of [0.7, -0.7]) { const b = new THREE.Mesh(RB(0.16, 0.045, 0.012, 0.01), M); b.rotation.z = a; g.add(b); } return g; }

// glove (hand-local)
export function makeGlove(col = 0x8a5a30) { const g = new THREE.Group(); const M = sm(col, { roughness: 0.7 }); box(g, 0.1, 0.12, 0.035, M, 0, 0, 0, 0.015); for (let k = 0; k < 4; k++) box(g, 0.02, 0.08, 0.025, M, -0.036 + k * 0.024, 0.09, 0, 0.009); const th = box(g, 0.022, 0.06, 0.025, M, 0.06, 0.02, 0, 0.009); th.rotation.z = -0.6; box(g, 0.11, 0.05, 0.04, sm(0x6a4020), 0, -0.08, 0, 0.012); shadowAll(g); return g; }

// ---------------- town ----------------
const signTex = (str, bg = '#e8d8b0', fg = '#6a2a1a', sub = null) => canvasTex(1024, 256, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); const r = rng(str.length * 7); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(80,50,20,${r() * 0.12})`; c.fillRect(r() * w, r() * h, 20 + r() * 120, 2); }
  c.strokeStyle = fg; c.lineWidth = 12; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${sub ? 120 : 150}px Mont, Georgia, serif`; c.fillText(str, w / 2, sub ? h * 0.42 : h * 0.54);
  if (sub) { c.font = '900 52px Mont, Georgia, serif'; c.fillText(sub, w / 2, h * 0.8); } });
let _plankCache = null; const planksT = () => _plankCache || (_plankCache = TX.planks(21, ['#a8744a', '#9a6a40', '#b07c50', '#8a5e3a']));
// false-front building facing +z, front plane at z = 0, centred at x = 0
export function makeFacade(w, h, wallCol, sign, opts = {}) {
  const g = new THREE.Group(); const d = opts.d ?? 5;
  const siding = canvasTex(512, 512, (c, W, H) => { const r = rng(w * 13 + h); c.fillStyle = wallCol; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 26) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, y + 22, W, 4); c.fillStyle = 'rgba(255,240,210,0.14)'; c.fillRect(0, y, W, 3); for (let x = r() * 200; x < W; x += 140 + r() * 200) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y, 3, 26); } }
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '255,240,200'},${r() * 0.07})`; c.fillRect(r() * W, r() * H, 3 + r() * 30, 2); } }, [w / 3, h / 3]);
  const wm = new THREE.MeshStandardMaterial({ map: siding, roughness: 0.85 });
  wm.userData.s5 = { set: 'weathered_brown_planks', tint: wallCol, tile: 2.2, keep: 0.12, normal: 1.3 }; // подсказка для стиля 5 (src/style5.js)
  const trim = sm(opts.trim ?? 0xf0e2c0, { roughness: 0.8 }), dark = sm(0x2a1c14, { roughness: 0.9 }); dark.userData.s5 = { set: 'brown_planks_03', tint: 0x5a3a24, tile: 1.3, keep: 0.1 };
  box(g, w, h * 0.82, d, wm, 0, h * 0.41, -d / 2);                       // body
  box(g, w, h, 0.18, wm, 0, h / 2, 0.0);                                 // false front
  box(g, w + 0.2, 0.18, 0.3, trim, 0, h + 0.05, 0.05);                   // cornice
  for (let k = 0; k < Math.floor(w / 0.9); k++) box(g, 0.12, 0.2, 0.12, trim, -w / 2 + 0.45 + k * 0.9, h - 0.12, 0.14);
  // sign board
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, w * 0.78 / 4), new THREE.MeshStandardMaterial({ map: signTex(sign, opts.signBg, opts.signFg, opts.sub), roughness: 0.8 })); sg.position.set(0, h * 0.8, 0.1); g.add(sg);
  // upper windows
  const winM = new THREE.MeshStandardMaterial({ color: 0x2a3a48, roughness: 0.15, metalness: 0.3, emissive: 0x101820, emissiveIntensity: 0.4 });
  const n = Math.max(2, Math.floor(w / 2.2)); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; box(g, 0.9, 1.1, 0.06, trim, x, h * 0.55, 0.1); box(g, 0.74, 0.94, 0.05, winM, x, h * 0.55, 0.12); box(g, 0.05, 0.94, 0.08, trim, x, h * 0.55, 0.14); box(g, 0.74, 0.05, 0.08, trim, x, h * 0.55, 0.14); if (opts.shutters) for (const s of [-1, 1]) box(g, 0.32, 1.1, 0.04, sm(opts.shutters), x + s * 0.62, h * 0.55, 0.12); }
  // ground floor: door + shop windows
  const dw = opts.saloon ? 1.4 : 1.1; box(g, dw + 0.2, 2.3, 0.08, trim, 0, 1.15, 0.1); box(g, dw, 2.15, 0.05, dark, 0, 1.08, 0.12);
  if (opts.saloon) { for (const s of [-1, 1]) { const dd = new THREE.Group(); dd.position.set(s * dw / 2, 0, 0.2); g.add(dd); const leaf = box(dd, dw / 2 - 0.03, 0.85, 0.04, sm(0xb07a3e), -s * (dw / 4), 1.25, 0, 0.01); for (let k = 0; k < 4; k++) box(dd, 0.04, 0.6, 0.05, sm(0x7a4a22), -s * (0.1 + k * 0.15), 1.25, 0.01); } }
  for (const s of [-1, 1]) { const x = s * (dw / 2 + 0.95); if (Math.abs(x) + 0.7 > w / 2) continue; box(g, 1.3, 1.4, 0.06, trim, x, 1.25, 0.1); box(g, 1.14, 1.24, 0.05, winM, x, 1.25, 0.12); box(g, 0.05, 1.24, 0.08, trim, x, 1.25, 0.14); }
  // porch: floor boards, posts, roof
  const pd = opts.porch ?? 1.8; const pw = planksT(); const pm = new THREE.MeshStandardMaterial({ map: pw.map.clone(), roughness: 0.85 }); pm.map.repeat.set(w / 2, pd / 2); pm.map.needsUpdate = true; pm.userData.s5 = { set: 'brown_planks_03', tint: 0x5e4430, tile: 1.6, keep: 0.25 };
  box(g, w, 0.22, pd, pm, 0, 0.11, pd / 2); box(g, w, 0.08, 0.08, sm(0x7a5434), 0, 0.2, pd);
  const postM = sm(0x8a5e3a, { roughness: 0.85 }); const np = Math.max(2, Math.round(w / 2.6) + 1); for (let i = 0; i < np; i++) { const x = -w / 2 + 0.12 + i * (w - 0.24) / (np - 1); box(g, 0.13, 2.7, 0.13, postM, x, 1.57, pd - 0.08); }
  const roof = box(g, w + 0.15, 0.08, pd + 0.25, sm(opts.roof ?? 0x7a4a2a, { roughness: 0.9 }), 0, 2.95, pd / 2 + 0.05); roof.rotation.x = 0.1;
  if (opts.rail !== false) { box(g, w * 0.98, 0.06, 0.06, postM, 0, 0.95, pd - 0.08); }
  shadowAll(g); g.userData.porch = pd; return g;
}

// clock tower facing +x (clock face on the +x side). Returns { group, minute, hour, bell, faceCenter (local) }
export function makeClockTower() {
  const g = new THREE.Group();
  const bT = TX.brick(31, [168, 96, 64]); bT.map.repeat.set(1.5, 4); const bm = new THREE.MeshStandardMaterial({ map: bT.map, bumpMap: bT.bump, bumpScale: 2, roughness: 0.9 }); bm.userData.s5 = { set: 'red_brick_03', tint: 0x9a5236, tile: 1.5, keep: 0.3 };
  box(g, 3.2, 7.4, 3.2, bm, 0, 3.7, 0);
  box(g, 3.5, 0.3, 3.5, sm(0xe8d8b8), 0, 7.45, 0); box(g, 3.5, 0.4, 3.5, sm(0xe8d8b8), 0, 0.2, 0);
  // belfry: 4 posts + roof + bell
  const W = sm(0x7a4a2a, { roughness: 0.85 }); for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) box(g, 0.25, 2.0, 0.25, W, x, 8.6, z);
  box(g, 3.3, 0.2, 3.3, W, 0, 9.65, 0);
  const rf = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.9, 4), sm(0x8a3a2a, { roughness: 0.85 })); rf.rotation.y = Math.PI / 4; rf.position.y = 10.7; g.add(rf);
  const vane = box(g, 0.05, 0.9, 0.05, metal(0x3a3a3a), 0, 12.0, 0); const ar = box(g, 0.6, 0.06, 0.03, metal(0x3a3a3a), 0, 12.25, 0);
  const bell = new THREE.Group(); bell.position.set(0, 9.5, 0); g.add(bell);
  { const pr = [[0.02, 0], [0.18, -0.02], [0.24, -0.2], [0.3, -0.5], [0.46, -0.75], [0.48, -0.8], [0.02, -0.8]].map(([x, y]) => new THREE.Vector2(x, y)); const bg = new THREE.LatheGeometry(pr, 32); const bb = new THREE.Mesh(bg, metal(0xc89a3a, 0.3)); bb.material.side = THREE.DoubleSide; bell.add(bb); const cl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), metal(0x6a5030)); cl.position.y = -0.72; bell.add(cl); box(bell, 0.08, 0.1, 0.5, W, 0, 0.02, 0); }
  // clock face on +x
  const faceT = canvasTex(1024, 1024, (c, w, h) => { const cx = w / 2, cy = h / 2; c.fillStyle = '#f6eedc'; c.beginPath(); c.arc(cx, cy, 500, 0, 7); c.fill(); c.lineWidth = 34; c.strokeStyle = '#2a1c14'; c.stroke(); c.lineWidth = 8; c.beginPath(); c.arc(cx, cy, 430, 0, 7); c.stroke();
    c.fillStyle = '#2a1c14'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 92px Georgia, serif'; const RN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; c.save(); c.translate(cx + Math.sin(a) * 365, cy - Math.cos(a) * 365); c.rotate(a); c.fillText(RN[k], 0, 0); c.restore(); }
    for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2; c.lineWidth = k % 5 ? 6 : 14; c.beginPath(); c.moveTo(cx + Math.sin(a) * 445, cy - Math.cos(a) * 445); c.lineTo(cx + Math.sin(a) * (k % 5 ? 470 : 480), cy - Math.cos(a) * (k % 5 ? 470 : 480)); c.stroke(); } });
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.15, 64), new THREE.MeshStandardMaterial({ map: faceT, roughness: 0.6, emissive: 0x3a3020, emissiveIntensity: 0.25 })); face.rotation.y = Math.PI / 2; face.position.set(1.62, 5.9, 0); g.add(face);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.08, 10, 64), metal(0xb08a3a, 0.35)); ring.rotation.y = Math.PI / 2; ring.position.set(1.64, 5.9, 0); g.add(ring);
  const handM = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.5 });
  const mkHand = (len, wd) => { const p = new THREE.Group(); p.position.set(1.7, 5.9, 0); g.add(p); const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, len, wd), handM); m.position.y = len / 2 - 0.12; p.add(m); const tip = new THREE.Mesh(new THREE.ConeGeometry(wd * 1.4, 0.18, 4), handM); tip.position.y = len - 0.1; tip.scale.z = 0.25; tip.rotation.y = Math.PI / 2; p.add(tip); return p; };
  const hour = mkHand(0.62, 0.075), minute = mkHand(0.95, 0.05); minute.position.x = 1.74;
  const pin = cyl(g, 0.06, 0.06, 0.08, metal(0xb08a3a), 1.77, 5.9, 0, 12); pin.rotation.z = Math.PI / 2;
  // arched belfry openings trim + sign
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshStandardMaterial({ map: signTex('РАТУША', '#e8d8b0', '#6a2a1a'), roughness: 0.8 })); sg.rotation.y = Math.PI / 2; sg.position.set(1.62, 4.25, 0); g.add(sg);
  box(g, 0.1, 2.4, 1.4, sm(0x3a2418), 1.62, 1.2, 0); box(g, 0.12, 2.6, 1.6, sm(0xe8d8b8), 1.6, 1.3, 0);
  shadowAll(g);
  // set time in minutes past 12:00 (can be negative)
  const setTime = (mins) => { minute.rotation.x = -(mins / 60) * Math.PI * 2; hour.rotation.x = -(mins / 720) * Math.PI * 2; };
  return { group: g, minute, hour, bell, setTime, face: V3(1.75, 5.9, 0) };
}

export function makeBarrel(label = null, col = 0x9a6a3a) {
  const g = new THREE.Group(); const tx = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#' + new THREE.Color(col).getHexString(); c.fillRect(0, 0, w, h); const r = rng(5); for (let x = 0; x < w; x += 36) { c.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.15})`; c.fillRect(x, 0, 3, h); for (let k = 0; k < 6; k++) { c.fillStyle = `rgba(60,30,10,${r() * 0.15})`; c.fillRect(x + r() * 30, 0, 2, h); } }
    if (label) { c.save(); c.translate(w * 0.25, h * 0.52); c.scale(0.5, 1); c.fillStyle = 'rgba(30,18,10,0.85)'; c.font = '900 62px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, 0); c.restore(); } });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.86, 28, 6), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8 })); const p = b.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 + 0.12 * Math.cos(y / 0.43 * Math.PI / 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } b.geometry.computeVertexNormals(); b.position.y = 0.43; g.add(b);
  for (const y of [0.1, 0.32, 0.54, 0.76]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.3 * (1 + 0.12 * Math.cos((y - 0.43) / 0.43 * Math.PI / 2)) + 0.005, 0.012, 6, 32), metal(0x3a3a3e, 0.5)); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  shadowAll(g); return g;
}
export function makeCactus(seed = 1, h = 2.2) {
  const g = new THREE.Group(); const r = rng(seed); const M = sm(0x4a8a3a, { roughness: 0.7 }); M.userData.s5 = { set: 'bark_brown_02', tint: 0x6a8450, tile: 0.7, keep: 0.05, normal: 1.4 };
  const seg = (rad, len, parent, x, y, z, rz = 0) => { const gg = new THREE.CapsuleGeometry(rad, len, 6, 16); const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.08 * Math.cos(a * 8); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } gg.computeVertexNormals(); const m = new THREE.Mesh(gg, M); m.position.set(x, y, z); m.rotation.z = rz; parent.add(m); return m; };
  seg(0.17, h - 0.34, g, 0, h / 2, 0);
  for (const s of [-1, 1]) { if (r() < 0.25) continue; const y = h * (0.35 + r() * 0.25), len = 0.4 + r() * 0.4; const arm = new THREE.Group(); arm.position.set(s * 0.16, y, 0); g.add(arm); seg(0.1, 0.25, arm, s * 0.16, 0, 0, Math.PI / 2); seg(0.11, len, arm, s * 0.3, len / 2 + 0.05, 0); }
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), sm(0xff6a8a)); fl.position.y = h + 0.02; g.add(fl);
  shadowAll(g); return g;
}
export function makeTumbleweed(r0 = 0.45, seed = 3) {
  const g = new THREE.Group(); const r = rng(seed); const M = sm(0xb89a62, { roughness: 1 });
  const geos = []; for (let k = 0; k < 70; k++) { const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1); const c = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)).multiplyScalar(r0 * (0.5 + r() * 0.5));
    const t = new THREE.TorusGeometry(r0 * (0.35 + r() * 0.35), 0.008, 3, 14, Math.PI * (0.6 + r() * 0.8)); t.rotateX(r() * 6); t.rotateY(r() * 6); t.translate(c.x * 0.4, c.y * 0.4, c.z * 0.4); geos.push(t.toNonIndexed()); }
  const m = new THREE.Mesh(mergeGeo(geos), M); g.add(m); shadowAll(g); return g;
}
export function makeMesa(w, h, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const tx = canvasTex(256, 256, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#d88a5a'); gr.addColorStop(0.5, '#c06a42'); gr.addColorStop(1, '#a85a3a'); c.fillStyle = gr; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 10 + r() * 14) { c.fillStyle = `rgba(${r() > 0.5 ? '255,220,180' : '90,40,20'},0.18)`; c.fillRect(0, y, W, 3 + r() * 4); } });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.55, h, 9, 3), new THREE.MeshStandardMaterial({ map: tx, roughness: 1, fog: true })); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (hash(i * 3 + seed) - 0.5) * 0.15; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 0.6); } m.geometry.computeVertexNormals(); m.position.y = h / 2; g.add(m);
  m.material.userData.s5 = { set: 'brown_mud_02', tint: 0xb87650, tile: 34, cyl: true, keep: 0.05, normal: 1.6 };
  return g;
}
export function makeTrough() { const g = new THREE.Group(); const W = sm(0x8a5e3a, { roughness: 0.85 }); box(g, 1.8, 0.08, 0.6, W, 0, 0.15, 0); for (const s of [-1, 1]) { box(g, 1.8, 0.5, 0.06, W, 0, 0.4, s * 0.28); box(g, 0.06, 0.5, 0.6, W, s * 0.87, 0.4, 0); }
  box(g, 1.7, 0.02, 0.5, Object.assign(new THREE.MeshStandardMaterial({ color: 0x5a8aa8, roughness: 0.1, metalness: 0.2 }), { userData: { s5: { water: true } } }), 0, 0.55, 0); shadowAll(g); return g; }
export function makeHitchRail(len = 3) { const g = new THREE.Group(); const W = sm(0x7a5434, { roughness: 0.9 }); box(g, len, 0.1, 0.1, W, 0, 0.95, 0); for (const s of [-1, 1]) box(g, 0.12, 1.0, 0.12, W, s * (len / 2 - 0.1), 0.5, 0); shadowAll(g); return g; }
export function makeBench() { const g = new THREE.Group(); const W = sm(0x8a5e3a, { roughness: 0.85 }); box(g, 1.6, 0.06, 0.4, W, 0, 0.45, 0); box(g, 1.6, 0.35, 0.05, W, 0, 0.7, -0.18); for (const s of [-1, 1]) box(g, 0.06, 0.45, 0.36, W, s * 0.72, 0.22, 0); shadowAll(g); return g; }
// wanted-style poster of the gunslinger (canvas)
export function makePoster(title, sub, face = true) {
  const t = canvasTex(512, 720, (c, w, h) => { c.fillStyle = '#efe0b8'; c.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(120,80,30,${r() * 0.1})`; c.fillRect(r() * w, r() * h, 2 + r() * 40, 2); }
    c.fillStyle = '#3a2214'; c.textAlign = 'center'; c.font = '900 76px Mont, Georgia'; c.fillText(title, w / 2, 100);
    if (face) { c.fillStyle = '#d8c8a0'; c.fillRect(96, 150, 320, 340); c.fillStyle = '#3a2214'; c.beginPath(); c.ellipse(256, 340, 110, 130, 0, 0, 7); c.fill(); c.fillStyle = '#d8c8a0'; c.beginPath(); c.ellipse(256, 350, 92, 108, 0, 0, 7); c.fill(); c.fillStyle = '#3a2214'; c.fillRect(110, 220, 292, 30); c.beginPath(); c.moveTo(170, 230); c.lineTo(190, 150); c.lineTo(322, 150); c.lineTo(342, 230); c.fill();
      c.beginPath(); c.ellipse(220, 330, 12, 16, 0, 0, 7); c.ellipse(292, 330, 12, 16, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(232, 395, 40, 13, 0.25, 0, 7); c.ellipse(280, 395, 40, 13, -0.25, 0, 7); c.fill(); }
    c.font = '900 50px Mont, Georgia'; c.fillText(sub, w / 2, 570); c.font = '900 40px Mont, Georgia'; c.fillText('★ ★ ★', w / 2, 640); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.87), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); return m;
}
// muzzle flash sprite texture
export const flashTex = () => canvasTex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,220,90,0.95)'); gr.addColorStop(0.6, 'rgba(255,120,20,0.5)'); gr.addColorStop(1, 'rgba(255,80,0,0)'); c.fillStyle = gr;
  c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = i % 2 ? 50 : 128; c.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } c.closePath(); c.fill(); });
