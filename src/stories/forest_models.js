// Models for «Бункер в лесу»: frog hero (3D eyes with lids, drawn mouth), log cabin (cutaway, door, trapdoor, rug),
// warrior gear (helmet, spear, torch, fur cape), hound dogs, barrels, stone wall (instanced), oak door, lever, rope,
// cot, shelves, breathing pipe, hollow tree, round trees, arrows, fire flames.
import * as THREE from 'three';
import { rng, hash, canvasTex, clamp, lerp } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- textures ----------
export const logTex = (seed = 3) => canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#8a5a34'; g.fillRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < 140; i++) { const y = r() * h; g.strokeStyle = r() > 0.5 ? 'rgba(60,35,18,0.35)' : 'rgba(170,120,70,0.25)'; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3); g.stroke(); }
  for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h; g.fillStyle = 'rgba(50,28,12,0.5)'; g.beginPath(); g.ellipse(x, y, 8 + r() * 6, 5, 0, 0, 7); g.fill(); } });
export const endTex = () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#d8b07a'; g.fillRect(0, 0, w, h); for (let k = 1; k < 9; k++) { g.strokeStyle = k % 2 ? 'rgba(140,90,45,0.55)' : 'rgba(170,120,70,0.35)'; g.lineWidth = 2.5; g.beginPath(); g.arc(64, 64, k * 7.5, 0, 7); g.stroke(); } g.fillStyle = '#7a4a24'; g.beginPath(); g.arc(64, 64, 4, 0, 7); g.fill(); });
export const plankTex = (seed = 5, base = '#a0703f') => canvasTex(512, 512, (g, w, h) => { const r = rng(seed); const n = 6; for (let i = 0; i < n; i++) { const c = new THREE.Color(base).offsetHSL(0, 0, (r() - 0.5) * 0.08); g.fillStyle = '#' + c.getHexString(); g.fillRect(i * w / n, 0, w / n, h);
    for (let k = 0; k < 18; k++) { g.strokeStyle = 'rgba(60,35,15,0.22)'; g.lineWidth = 1.5; const x = i * w / n + r() * w / n; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 10, h); g.stroke(); }
    g.fillStyle = 'rgba(40,22,10,0.7)'; g.fillRect(i * w / n, 0, 3, h); g.fillStyle = '#3a2a1a'; for (const y of [30, h - 30]) { g.beginPath(); g.arc(i * w / n + 14, y, 4, 0, 7); g.arc((i + 1) * w / n - 14, y, 4, 0, 7); g.fill(); } } });
export const stoneTex = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a948a'; g.fillRect(0, 0, w, h); const r = rng(12); for (let i = 0; i < 400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 4, 0, 7); g.fill(); } for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(90,120,60,0.25)'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 20, 10, r() * 3, 0, 7); g.fill(); } });

// ---------- frog face texture (mouth, nostrils, blush) ----------
const frogCache = new Map();
export function frogFaceTex(mouth) {
  if (frogCache.has(mouth)) return frogCache.get(mouth);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); const cx = 512, my = 262;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const blushR = mouth === 'blow' ? 1.5 : 1;
  g.fillStyle = 'rgba(240,120,130,0.75)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 258, my + 8, 50 * blushR, 22 * blushR, 0, 0, 7); g.fill(); }
  g.fillStyle = '#2a1408'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 26, my - 62, 9, 7, 0, 0, 7); g.fill(); }
  g.strokeStyle = '#3a1a0c'; g.lineWidth = 15; g.fillStyle = '#5a1414';
  const open = (w, h, y = my + 6) => { g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = '#e0605a'; g.beginPath(); g.ellipse(cx, y + h * 0.85, w * 0.7, h * 0.55, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 10; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.stroke(); };
  switch (mouth) {
    case 'grin': { g.beginPath(); g.moveTo(cx - 175, my - 12); g.quadraticCurveTo(cx, my + 150, cx + 175, my - 12); g.quadraticCurveTo(cx, my + 30, cx - 175, my - 12); g.closePath(); g.fill(); g.save(); g.clip(); g.fillStyle = '#e0605a'; g.beginPath(); g.ellipse(cx, my + 80, 70, 30, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 11; g.beginPath(); g.moveTo(cx - 175, my - 12); g.quadraticCurveTo(cx, my + 150, cx + 175, my - 12); g.quadraticCurveTo(cx, my + 30, cx - 175, my - 12); g.stroke(); break; }
    case 'open': open(60, 44); break;
    case 'o': { g.fillStyle = '#5a1414'; g.beginPath(); g.ellipse(cx, my + 10, 28, 34, 0, 0, 7); g.fill(); g.lineWidth = 10; g.stroke(); break; }
    case 'scream': open(78, 70, my + 20); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 120, my + 50); g.quadraticCurveTo(cx, my - 20, cx + 120, my + 50); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 120, my + 10); for (let k = 1; k <= 10; k++) g.lineTo(cx - 120 + k * 24, my + 10 + (k % 2 ? -14 : 14)); g.stroke(); break;
    case 'blow': { g.fillStyle = '#5a1414'; g.beginPath(); g.ellipse(cx, my + 14, 16, 14, 0, 0, 7); g.fill(); g.lineWidth = 9; g.stroke(); break; }
    case 'flat': g.beginPath(); g.moveTo(cx - 110, my + 18); g.lineTo(cx + 110, my + 18); g.stroke(); break;
    case 'cough': open(46, 30, my + 14); break;
    default: { g.beginPath(); g.moveTo(cx - 180, my - 6); g.quadraticCurveTo(cx, my + 110, cx + 180, my - 6); g.stroke(); for (const s of [-1, 1]) { g.lineWidth = 11; g.beginPath(); g.moveTo(cx + s * 180, my - 6); g.lineTo(cx + s * 200, my - 22); g.stroke(); } }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; frogCache.set(mouth, t); return t;
}

// turns a smooth Char3D into the frog hero: wide head, bulging eyes with lids, hood with drawstrings
export function frogify(ch, skinCol) {
  ch.hair.visible = false;
  ch.head.children.forEach((o) => { if (o.isMesh && Math.abs(o.position.x) > 0.25 && o !== ch.skull) o.visible = false; }); // ears
  const HS = [1.42, 0.98, 1.12]; ch.skull.scale.set(...HS); ch.faceMesh.scale.set(...HS); ch.skull.position.y = ch.faceMesh.position.y = 0.27;
  const skinM = ch.M.skin; const eyes = [];
  const white = new THREE.MeshPhysicalMaterial({ color: 0xfbfbf6, roughness: 0.25, clearcoat: 0.8 }); const black = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.1, clearcoat: 1 });
  const hiM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.2, 0.58, 0.1); ch.head.add(e);
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.14, 28, 20), skinM); sock.position.set(0, -0.02, -0.035); sock.castShadow = true; e.add(sock);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.122, 28, 20), white); ball.position.z = 0.012; e.add(ball);
    const piv = new THREE.Group(); piv.position.z = 0.012; e.add(piv);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 16), black); pu.position.z = 0.1; pu.scale.z = 0.5; piv.add(pu);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), hiM); hi.position.set(-0.025, 0.03, 0.136); piv.add(hi);
    const lidG = new THREE.SphereGeometry(0.128, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); const lid = new THREE.Mesh(lidG, skinM); lid.position.z = 0.012; lid.castShadow = true;
    const lidP = new THREE.Group(); lidP.position.z = 0.012; e.add(lidP); lid.position.z = 0; lidP.add(lid);
    // lower lid (for squeeze / happy)
    const low = new THREE.Mesh(new THREE.SphereGeometry(0.127, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skinM); const lowP = new THREE.Group(); lowP.position.z = 0.012; lowP.add(low); e.add(lowP);
    eyes.push({ e, piv, pu, lidP, lowP, s });
  }
  // hood collar + drawstrings
  const hood = ch.M.coat; const col = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.085, 16, 32), hood); col.rotation.x = Math.PI / 2; col.position.set(0, 0.66, -0.015); col.scale.set(1.15, 0.85, 1); col.castShadow = true; ch.spine.add(col);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), hood); back.position.set(0, 0.62, -0.17); back.scale.set(1.15, 0.7, 0.5); back.rotation.x = -1.2; ch.spine.add(back);
  const strM = sm(0xf4f0e6);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 6), strM); st.position.set(s * 0.05, 0.53, 0.205); st.rotation.x = -0.12; ch.spine.add(st); const ag = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.025, 4, 8), strM); ag.position.set(s * 0.05, 0.45, 0.212); ch.spine.add(ag); }
  // hoodie hem band + sleeve cuffs already via 'cuff'; pocket
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 28), hood); hem.position.set(0, -0.05, 0); hem.scale.z = 0.76; ch.hips.add(hem);
  // shoe soles are red-ish via sole colour; nothing else
  const look = [0, 0];
  const setFace = (f) => {
    ch.faceMat.map = frogFaceTex(f.mouth || 'smile'); ch.faceMat.needsUpdate = true;
    const ey = f.eyes || 'open'; const lk = f.look || look;
    for (const E of eyes) {
      let up = -1.0, lo = 0.0, sc = 1, pus = 1, tilt = 0;
      if (ey === 'wide') { up = -1.35; sc = 1.12; pus = 0.72; }
      else if (ey === 'half') up = 0.55;
      else if (ey === 'closed') up = 1.5;
      else if (ey === 'happy') { up = 0.9; lo = -0.9; }
      else if (ey === 'squeeze') { up = 1.3; lo = -0.5; sc = 0.92; }
      if (f.brow === 'angry') { tilt = -E.s * 0.4; up = Math.max(up, -0.05); }
      else if (f.brow === 'worried') { tilt = E.s * 0.35; up = Math.max(up, -0.5); }
      E.lidP.rotation.set(up, 0, tilt, 'ZXY'); E.lowP.rotation.set(lo, 0, 0); E.e.scale.setScalar(sc); E.pu.scale.set(pus, pus, 0.5);
      E.piv.rotation.set(-lk[1] * 0.5, lk[0] * 0.6, 0);
    }
  };
  ch.setFace = (f) => { ch.face = f; setFace(f); };
  ch.eyes = eyes; return ch;
}

// ---------- warrior gear ----------
export function warriorHelmet(ch, col = 0x8a8f96) {
  const m = metal(col, 0.35); const h = new THREE.Group(); h.position.y = 0.33; ch.head.add(h);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), m); dome.scale.set(1.02, 1.15, 1.04); h.add(dome);
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 12), m); spike.position.y = 0.42; h.add(spike);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.03, 8, 32), metal(0xb08a3a, 0.4)); band.rotation.x = Math.PI / 2; band.scale.set(1.02, 1.04, 1); h.add(band);
  const nose = new THREE.Mesh(RB(0.05, 0.2, 0.03, 0.012), m); nose.position.set(0, -0.07, 0.345); h.add(nose);
  for (const s of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 10), sm(0xf0e6c8)); horn.position.set(s * 0.36, 0.12, 0); horn.rotation.z = -s * 1.05; h.add(horn); }
  ch.hair.scale.set(1.05, 0.6, 1.05); shadowAll(h); return h;
}
export function furCape(ch, col = 0x6a4a2a) {
  const m = sm(col, { roughness: 1 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.66, 20, 1, true, Math.PI * 0.55, Math.PI * 0.9), m); c.material.side = THREE.DoubleSide; c.position.set(0, 0.3, -0.03); c.scale.z = 0.85; ch.spine.add(c);
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 10, 24), sm(new THREE.Color(col).offsetHSL(0, 0, 0.08).getHex(), { roughness: 1 })); roll.rotation.x = Math.PI / 2; roll.position.set(0, 0.64, -0.02); roll.scale.set(1.15, 0.85, 1); ch.spine.add(roll);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 24), sm(0x3a2414)); belt.position.y = 0.05; belt.scale.z = 0.78; ch.hips.add(belt);
  box(ch.hips, 0.09, 0.08, 0.03, metal(0xc8a040), 0, 0.05, 0.19);
  shadowAll(ch.spine); return c;
}
export function makeSpear() { const g = new THREE.Group(); cyl(g, 0.018, 0.018, 1.9, sm(0x7a5230), 0, 0.35, 0, 8); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 4), metal(0xa8b0b8, 0.25)); tip.position.y = 1.38; tip.scale.z = 0.4; g.add(tip); cyl(g, 0.026, 0.026, 0.05, metal(0x555555), 0, 1.27, 0, 8); shadowAll(g); return g; }
// torch: grip at origin, flame along +y
export function makeTorch() {
  const g = new THREE.Group(); cyl(g, 0.022, 0.018, 0.62, sm(0x6a4424), 0, 0.12, 0, 8); cyl(g, 0.04, 0.032, 0.12, sm(0x3a2a1a, { roughness: 1 }), 0, 0.44, 0, 10);
  const fm = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, toneMapped: false, depthWrite: false });
  const fl = []; for (const [r, h, col, op] of [[0.07, 0.3, 0xff5a14, 0.85], [0.05, 0.22, 0xffa020, 0.95], [0.028, 0.14, 0xfff0a0, 1]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10, 1), fm(col, op)); f.geometry.translate(0, h / 2, 0); f.position.y = 0.48; g.add(f); fl.push(f); }
  g.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  g.userData.update = (t, i = 0) => fl.forEach((f, k) => { const s = 0.85 + 0.2 * Math.sin(t * (19 + k * 4) + i) * Math.sin(t * 7.7 + k + i); f.scale.set(1 + 0.1 * Math.sin(t * 13 + k), s, 1 + 0.1 * Math.cos(t * 11 + k)); f.rotation.z = Math.sin(t * 6 + k + i) * 0.15; });
  return g;
}
export function makeArrow() { const g = new THREE.Group(); const sh = cyl(g, 0.009, 0.009, 0.75, sm(0xc8a070), 0, 0, 0, 6); sh.rotation.x = Math.PI / 2; const hd = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 4), metal(0x8a9098)); hd.rotation.x = Math.PI / 2; hd.position.z = 0.41; g.add(hd);
  const fm = sm(0xe8302a, { side: THREE.DoubleSide }); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.11), fm); f.position.z = -0.32; f.rotation.set(Math.PI / 2, 0, i * Math.PI / 3 * 2); f.translateX(0.018); g.add(f); } shadowAll(g); return g; }

// ---------- dog ----------
export function makeDog(col = 0xc8955a, dark = 0x6a4022, seed = 1) {
  const g = new THREE.Group(); const body = new THREE.Group(); body.position.y = 0.42; g.add(body); const fur = sm(col, { roughness: 0.8 }), drk = sm(dark, { roughness: 0.8 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.38, 8, 16), fur); torso.rotation.x = Math.PI / 2; torso.scale.set(1, 1, 1.05); body.add(torso);
  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), drk); spot.position.set(0.06, 0.09, -0.05); spot.scale.set(0.9, 0.5, 1.2); body.add(spot);
  const neck = new THREE.Group(); neck.position.set(0, 0.06, 0.25); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.16, 0.06); neck.add(head);
  head.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), fur), {}));
  const snout = new THREE.Mesh(RB(0.13, 0.1, 0.16, 0.045), fur); snout.position.set(0, -0.03, 0.14); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.2, clearcoat: 1 })); nose.position.set(0, 0.0, 0.225); nose.scale.set(1.2, 0.85, 0.9); head.add(nose);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.07, 0.08); head.add(jaw); const jm = new THREE.Mesh(RB(0.1, 0.035, 0.13, 0.015), fur); jm.position.set(0, -0.01, 0.06); jaw.add(jm);
  const tongue = new THREE.Mesh(RB(0.06, 0.012, 0.09, 0.005), sm(0xe8606a)); tongue.position.set(0, 0.01, 0.07); jaw.add(tongue);
  const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.1, clearcoat: 1 }); const eyes = [];
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), eyeM); e.position.set(s * 0.065, 0.045, 0.115); head.add(e); eyes.push(e); const hi = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hi.position.set(-0.008, 0.01, 0.022); e.add(hi); }
  const ears = []; for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.1, 0.09, -0.01); head.add(p); const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), drk); ear.scale.set(0.35, 1.1, 0.75); ear.position.set(s * 0.025, -0.08, 0); p.add(ear); ears.push(p); }
  const legs = []; for (const [x, z] of [[-0.09, 0.2], [0.09, 0.2], [-0.09, -0.2], [0.09, -0.2]]) { const p = new THREE.Group(); p.position.set(x, -0.05, z); body.add(p); const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.26, 6, 10), fur); l.position.y = -0.17; p.add(l); const paw = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), fur); paw.position.set(0, -0.33, 0.02); paw.scale.set(1, 0.6, 1.3); p.add(paw); legs.push(p); }
  const tail = new THREE.Group(); tail.position.set(0, 0.08, -0.3); body.add(tail); const tm = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.2, 6, 8), fur); tm.position.y = 0.11; tail.add(tm); tail.rotation.x = -0.7;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 20), sm(0xd8302a)); collar.position.set(0, 0.04, 0.0); collar.rotation.x = Math.PI / 2 - 0.5; neck.add(collar);
  shadowAll(g);
  // pose: { ph, walk (0..1), headNod, headTurn, tail, jaw, sit }
  g.userData = { body, neck, head, jaw, ears, legs, tail, eyes,
    pose: (p) => { const ph = p.ph || 0, w = p.walk || 0; legs.forEach((l, i) => { const o = (i === 0 || i === 3) ? 0 : Math.PI; l.rotation.x = Math.sin(ph + o) * 0.6 * w; });
      body.position.y = 0.42 + Math.abs(Math.sin(ph)) * 0.03 * w - (p.crouch || 0) * 0.12; body.rotation.x = (p.pitch || 0);
      neck.rotation.set(p.headNod || 0, p.headTurn || 0, p.headTilt || 0); jaw.rotation.x = p.jaw || 0;
      tail.rotation.set(-0.7 + (p.tailDown || 0) * 1.6, Math.sin((p.wag || 0)) * 0.6, 0); ears.forEach((e, i) => (e.rotation.z = (i ? -1 : 1) * ((p.ears || 0) + Math.sin(ph * 0.5) * 0.1 * w)));
      eyes.forEach((e) => e.scale.set(1, p.blink ? 0.15 : 1, 1)); } };
  return g;
}

// ---------- props ----------
export function makeBarrel(label = null, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed); const prof = []; for (let i = 0; i <= 12; i++) { const u = i / 12; prof.push(new THREE.Vector2(0.27 + Math.sin(u * Math.PI) * 0.06, u * 0.8)); }
  const t = canvasTex(512, 256, (c, W, H) => { c.fillStyle = '#9a6a3a'; c.fillRect(0, 0, W, H); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#8a5a30' : '#a4743f'; c.fillRect(i * W / 16, 0, W / 16 - 2, H); c.fillStyle = 'rgba(40,20,8,0.6)'; c.fillRect((i + 1) * W / 16 - 2, 0, 2, H); }
    if (label) { c.save(); c.translate(W * 0.25, H * 0.5); c.fillStyle = 'rgba(30,18,8,0.85)'; c.font = `800 ${label.length > 6 ? 40 : 56}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, 0); c.restore(); } });
  const b = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); g.add(b);
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.27, 28), sm(0x8a5a30)); top.rotation.x = -Math.PI / 2; top.position.y = 0.79; g.add(top);
  for (const y of [0.1, 0.25, 0.55, 0.7]) { const rr = 0.27 + Math.sin(y / 0.8 * Math.PI) * 0.06 + 0.006; const h = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 6, 32), metal(0x4a4a4a, 0.5)); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  shadowAll(g); return g;
}
export function makeShelfJars() {
  const g = new THREE.Group(); const w = sm(0x8a5a32); for (const x of [-0.55, 0.55]) box(g, 0.05, 1.3, 0.3, w, x, 0.65, 0); for (const y of [0.35, 0.8, 1.25]) box(g, 1.15, 0.04, 0.3, w, 0, y, 0);
  const r = rng(6); const glass = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, transmission: 0, transparent: true, opacity: 0.85 });
  for (const y of [0.37, 0.82]) for (let i = 0; i < 5; i++) { const c = [0xe8402a, 0x7ab83a, 0xffb02a, 0x8a3a6a][Math.floor(r() * 4)]; const j = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 14), glass(c)); j.position.set(-0.42 + i * 0.21, y + 0.105, 0); g.add(j); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 14), sm(0xd8d0c0)); l.position.set(j.position.x, y + 0.2, 0); g.add(l); }
  shadowAll(g); return g;
}
export function makeSack(seed = 1) { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), sm(0xc8b080, { roughness: 1 })); m.scale.set(1, 1.3, 0.9); m.position.y = 0.26; g.add(m); const tie = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 10), sm(0xc8b080, { roughness: 1 })); tie.position.y = 0.6; g.add(tie); g.rotation.y = seed; shadowAll(g); return g; }
export function makeCrate(w, h, d, label = null) {
  const t = canvasTex(512, 384, (c, W, H) => { c.fillStyle = '#b08050'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#a87848' : '#b88a58'; c.fillRect(0, i * H / 5, W, H / 5 - 5); c.fillStyle = 'rgba(60,35,15,0.6)'; c.fillRect(0, (i + 1) * H / 5 - 5, W, 5); }
    c.strokeStyle = '#6a4424'; c.lineWidth = 22; c.strokeRect(11, 11, W - 22, H - 22); if (label) { c.fillStyle = 'rgba(40,24,10,0.85)'; c.font = `800 ${label.length > 6 ? 62 : 90}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2); } });
  const g = new THREE.Group(); const b = new THREE.Mesh(RB(w, h, d, 0.02), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); b.position.y = h / 2; g.add(b); shadowAll(g); return g;
}
export function makeCot() {
  const g = new THREE.Group(); const w = sm(0x8a5a32); for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) box(g, 0.07, 0.4, 0.07, w, x, 0.2, z); box(g, 1.7, 0.08, 0.7, w, 0, 0.38, 0, 0.01);
  box(g, 1.6, 0.12, 0.62, sm(0xd8cfb8), 0, 0.47, 0, 0.04); box(g, 1.0, 0.1, 0.64, sm(0x3a7a4a, { roughness: 0.95 }), 0.28, 0.54, 0, 0.04); box(g, 0.34, 0.12, 0.44, sm(0xffffff), -0.6, 0.56, 0, 0.05); shadowAll(g); return g;
}
export function makeCandle() { const g = new THREE.Group(); cyl(g, 0.045, 0.045, 0.16, sm(0xfff4e0), 0, 0.08, 0, 12); const f = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 8), new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false })); f.position.y = 0.2; g.add(f); g.userData.flame = f; return g; }
export function makeMug() { const g = new THREE.Group(); cyl(g, 0.045, 0.04, 0.1, sm(0xe8302a, { roughness: 0.4 }), 0, 0, 0, 16); const c = new THREE.Mesh(new THREE.CircleGeometry(0.042, 16), sm(0x6a3a1a)); c.rotation.x = -Math.PI / 2; c.position.y = 0.045; g.add(c); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 12), sm(0xe8302a)); hd.position.x = 0.05; g.add(hd); shadowAll(g); return g; }
export function makeBottle() { const g = new THREE.Group(); const gl = new THREE.MeshPhysicalMaterial({ color: 0x9ad86a, roughness: 0.1, transparent: true, opacity: 0.8 }); cyl(g, 0.05, 0.05, 0.16, gl, 0, -0.06, 0, 14); cyl(g, 0.018, 0.04, 0.08, gl, 0, 0.06, 0, 12); cyl(g, 0.02, 0.02, 0.03, sm(0x8a5a32), 0, 0.11, 0, 8);
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 14, 1, true), new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, W, H) => { c.fillStyle = '#fff4d8'; c.fillRect(0, 0, W, H); c.fillStyle = '#c83a2a'; c.font = '800 40px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('УКСУС', W / 2, H / 2); }) })); lab.position.y = -0.06; g.add(lab); shadowAll(g); return g; }
export function makePouch() { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), sm(0x8a6a3a, { roughness: 1 })); m.scale.set(1, 1.2, 0.8); m.position.y = -0.04; g.add(m); cyl(g, 0.03, 0.045, 0.04, sm(0x8a6a3a), 0, 0.05, 0, 10); shadowAll(g); return g; }
export function makeHammer() { const g = new THREE.Group(); cyl(g, 0.016, 0.016, 0.34, sm(0x9a6a3a), 0, -0.1, 0, 8); box(g, 0.05, 0.05, 0.16, metal(0x555a60), 0, -0.27, 0.02, 0.01); shadowAll(g); return g; }
export function makeShovel() { const g = new THREE.Group(); cyl(g, 0.017, 0.017, 0.75, sm(0x9a6a3a), 0, -0.25, 0, 8); const bl = new THREE.Mesh(RB(0.2, 0.24, 0.025, 0.01), metal(0x8a9098, 0.4)); bl.position.y = -0.72; g.add(bl); shadowAll(g); return g; }
export function makeRam() { const g = new THREE.Group(); const lt = logTex(9); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 1.7, 18), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.85 })); l.rotation.z = Math.PI / 2; g.add(l);
  const em = new THREE.MeshStandardMaterial({ map: endTex(), roughness: 0.8 }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.125, 18), em); e.position.x = s * 0.851; e.rotation.y = s * Math.PI / 2; g.add(e); } shadowAll(g); return g; }
export function makeLever() { // pivot at origin (floor); handle along +y, rotates about z
  const g = new THREE.Group(); box(g, 0.3, 0.12, 0.3, sm(0x6a6a6a, { flatShading: true }), 0, 0.06, 0, 0.03); const arm = new THREE.Group(); arm.position.y = 0.12; g.add(arm);
  cyl(arm, 0.03, 0.035, 0.95, sm(0x8a5a32), 0, 0.47, 0, 10); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), sm(0xd8302a, { roughness: 0.4 })); kn.position.y = 0.97; arm.add(kn); shadowAll(g); g.userData.arm = arm; return g;
}
export function makeOakDoor(w = 1.05, h = 1.0) { // hinge at origin, door extends along +x (local), face normal +z
  const g = new THREE.Group(); const pt = plankTex(14, '#7a4e28'); const pm = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.75 });
  const d = new THREE.Mesh(RB(w, h, 0.08, 0.02), pm); d.position.set(w / 2, h / 2, 0); g.add(d);
  for (const y of [0.18, h - 0.18]) box(g, w * 0.92, 0.07, 0.1, metal(0x2a2a2a, 0.5), w / 2, y, 0, 0.01);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16), metal(0x2a2a2a, 0.4)); ring.position.set(w * 0.85, h * 0.5, 0.06); g.add(ring);
  const hides = []; const hm = [0x7a5a3a, 0x9a7a52]; for (let i = 0; i < 2; i++) { const shp = new THREE.Shape(); const r = rng(20 + i); const n = 14; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; const rr = 1 + (r() - 0.5) * 0.35; const x = Math.cos(a) * w * 0.3 * rr, y = Math.sin(a) * h * 0.24 * rr; k ? shp.lineTo(x, y) : shp.moveTo(x, y); }
    const hd = new THREE.Mesh(new THREE.ExtrudeGeometry(shp, { depth: 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }), new THREE.MeshPhysicalMaterial({ color: hm[i], roughness: 0.35, clearcoat: 0.6 })); hd.position.set(w * (0.3 + i * 0.42), h * (0.66 - i * 0.32), 0.05 + i * 0.012); hd.rotation.z = (r() - 0.5) * 0.4; g.add(hd); hides.push(hd); }
  shadowAll(g); g.userData.hides = hides; return g;
}
export function makeLadder(h) { const g = new THREE.Group(); const w = sm(0x9a6a3a); for (const s of [-1, 1]) box(g, 0.05, h, 0.05, w, s * 0.2, h / 2, 0); for (let y = 0.25; y < h - 0.1; y += 0.3) box(g, 0.4, 0.04, 0.04, w, 0, y, 0); shadowAll(g); return g; }
export function makeRug() { const t = canvasTex(512, 384, (c, W, H) => { c.fillStyle = '#b8302a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#f0c040'; c.lineWidth = 16; c.strokeRect(24, 24, W - 48, H - 48); c.strokeStyle = '#2a3a8a'; c.lineWidth = 10; c.strokeRect(52, 52, W - 104, H - 104);
    c.fillStyle = '#f0c040'; for (let i = 0; i < 3; i++) { c.save(); c.translate(W / 2 + (i - 1) * 120, H / 2); c.rotate(Math.PI / 4); c.fillRect(-28, -28, 56, 56); c.restore(); } });
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 1.2), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); m.receiveShadow = true; m.castShadow = true; return m; }

// round tree; userData.crown
export function makeTree(h, seed, leafCol = 0x4f8a3a) {
  const g = new THREE.Group(); const r = rng(seed); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * h / 4, 0.2 * h / 4, h * 0.6, 10), sm(0x5b3b24)); tr.position.y = h * 0.3; g.add(tr);
  const crown = new THREE.Group(); crown.position.y = h * 0.55; g.add(crown);
  for (let k = 0; k < 6; k++) { const s = h * (0.2 + r() * 0.12); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), sm(new THREE.Color(leafCol).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.1).getHex(), { flatShading: true })); b.position.set((r() - 0.5) * h * 0.35, h * (0.12 + r() * 0.25), (r() - 0.5) * h * 0.3); crown.add(b); }
  shadowAll(g); g.userData.crown = crown; return g;
}
export function makePine(h, seed) {
  const g = new THREE.Group(); const r = rng(seed); const green = sm(new THREE.Color(0x2f6a3a).offsetHSL(0, 0, (r() - 0.5) * 0.06).getHex(), { roughness: 0.85, flatShading: true });
  cyl(g, 0.08 * h / 4, 0.12 * h / 4, h * 0.3, sm(0x5a3a22), 0, h * 0.15, 0, 8);
  for (let i = 0; i < 4; i++) { const y = h * (0.2 + i * 0.19), rr = h * (0.28 - i * 0.055), hh = h * 0.34; const c = new THREE.Mesh(new THREE.ConeGeometry(rr, hh, 9), green); c.position.y = y + hh / 2; c.rotation.y = r() * 3; g.add(c); }
  shadowAll(g); return g;
}
// big oak with a hollow; trunk material can go x-ray (opacity) to show the pipe inside
export function makeHollowTree() {
  const g = new THREE.Group(); const bark = canvasTex(256, 512, (c, W, H) => { c.fillStyle = '#6a4428'; c.fillRect(0, 0, W, H); const r = rng(3); for (let i = 0; i < 60; i++) { c.strokeStyle = r() > 0.5 ? 'rgba(40,24,12,0.5)' : 'rgba(140,100,60,0.3)'; c.lineWidth = 2 + r() * 5; const x = r() * W; c.beginPath(); c.moveTo(x, 0); for (let y = 0; y <= H; y += 40) c.lineTo(x + Math.sin(y * 0.05 + i) * 8, y); c.stroke(); } }, [3, 2]);
  const tm = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.9, transparent: false });
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.55, 3.4, 24, 1, true), tm); tr.position.y = 1.7; g.add(tr);
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.38, 0.4, 24), tm); topCap.position.y = 3.6; g.add(topCap);
  for (let i = 0; i < 3; i++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 1.6, 10), tm); const a = i * 2.1 + 0.4; br.position.set(Math.cos(a) * 0.5, 3.3, Math.sin(a) * 0.4 - 0.2); br.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(br); }
  for (let i = 0; i < 4; i++) { const rt = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.8, 8), tm); const a = i * 1.57 + 0.3; rt.position.set(Math.cos(a) * 0.5, 0.15, Math.sin(a) * 0.5); rt.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(rt); }
  const crown = new THREE.Group(); crown.position.y = 4.3; g.add(crown); const r = rng(77);
  for (let k = 0; k < 8; k++) { const s = 0.9 + r() * 0.6; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), sm(new THREE.Color(0x4a8a36).offsetHSL(0, 0, (r() - 0.5) * 0.1).getHex(), { flatShading: true })); b.position.set((r() - 0.5) * 2.6, r() * 1.4, (r() - 0.5) * 1.6 - 0.4); crown.add(b); }
  // hollow: dark rim + hole facing +z at y 2.3
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 10, 24), sm(0x4a2e18)); rim.position.set(0, 2.3, 0.44); rim.scale.y = 1.35; g.add(rim);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), new THREE.MeshBasicMaterial({ color: 0x120a04 })); hole.position.set(0, 2.3, 0.43); hole.scale.y = 1.35; g.add(hole);
  shadowAll(g); g.userData = { trunk: tm, hole, rim }; return g;
}

// ---------- log cabin ----------
// floor y = 0, x in [X0, X1], z in [Z0, 0]. door in left wall at z [DZ0, DZ1]. front wall / front roof can be hidden (cutaway)
export const HUT = { X0: -3.1, X1: 1.7, Z0: -2.8, H: 2.3, r: 0.13, DZ0: -1.55, DZ1: -0.65, DH: 1.75, ridge: 3.75 };
export function makeHut() {
  const g = new THREE.Group(); const { X0, X1, Z0, H, r } = HUT; const lt = logTex(4); lt.repeat.set(3, 1); const lm = new THREE.MeshStandardMaterial({ map: lt, roughness: 0.85 }); const em = new THREE.MeshStandardMaterial({ map: endTex(), roughness: 0.8 });
  const mats = [lm, em]; const n = Math.round(H / (r * 1.85)); const step = H / n;
  const logX = (x0, x1, y, z, parent) => { const L = x1 - x0; const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 14), lm); m.rotation.z = Math.PI / 2; m.position.set((x0 + x1) / 2, y, z); parent.add(m); for (const x of [x0, x1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 14), em); e.position.set(x + (x === x0 ? -0.001 : 0.001), y, z); e.rotation.y = x === x0 ? -Math.PI / 2 : Math.PI / 2; parent.add(e); } };
  const logZ = (z0, z1, y, x, parent) => { const L = z1 - z0; const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 14), lm); m.rotation.x = Math.PI / 2; m.position.set(x, y, (z0 + z1) / 2); parent.add(m); for (const z of [z0, z1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 14), em); e.position.set(x, y, z + (z === z0 ? -0.001 : 0.001)); e.rotation.y = z === z0 ? Math.PI : 0; parent.add(e); } };
  const back = new THREE.Group(), left = new THREE.Group(), right = new THREE.Group(), front = new THREE.Group(); g.add(back, left, right, front);
  for (let i = 0; i < n; i++) { const y = r + i * step; const ov = 0.22;
    logX(X0 - ov, X1 + ov, y, Z0, back);
    if (y > HUT.DH + 0.05) logZ(Z0 - ov, 0.0, y + step / 2 > H ? y : y, X0, left); else { logZ(Z0 - ov, HUT.DZ0, y, X0, left); logZ(HUT.DZ1, 0.0, y, X0, left); }
    logZ(Z0 - ov, 0.0, y, X1, right);
    // front wall: window gap
    if (y > 0.9 && y < 1.75) { logX(X0 - ov, -1.1, y, 0, front); logX(0.1, X1 + ov, y, 0, front); } else logX(X0 - ov, X1 + ov, y, 0, front);
  }
  // front left/right overhang log ends of side walls toward +z
  for (let i = 0; i < n; i++) { const y = r + i * step; for (const x of [X0, X1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 14), lm); m.rotation.x = Math.PI / 2; m.position.set(x, y, 0.11); front.add(m); const e = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 14), em); e.position.set(x, y, 0.221); front.add(e); } }
  // window frame & shutters on the front
  { const fm = sm(0x5a3a1e); box(front, 1.3, 0.08, 0.1, fm, -0.5, 0.88, 0.12); box(front, 1.3, 0.08, 0.1, fm, -0.5, 1.78, 0.12); for (const s of [-1, 1]) { const sh = box(front, 0.32, 0.86, 0.04, sm(0x3a7a4a), -0.5 + s * 0.82, 1.33, 0.12, 0.01); }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.85), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.4 })); gl.position.set(-0.5, 1.33, -0.05); front.add(gl); }
  // door frame on left wall + door
  const frame = sm(0x5a3a1e); box(left, 0.16, 0.1, HUT.DZ1 - HUT.DZ0 + 0.2, frame, X0, HUT.DH + 0.02, (HUT.DZ0 + HUT.DZ1) / 2); for (const z of [HUT.DZ0 - 0.05, HUT.DZ1 + 0.05]) box(left, 0.16, HUT.DH, 0.1, frame, X0, HUT.DH / 2, z);
  const door = new THREE.Group(); door.position.set(X0, 0, HUT.DZ0); g.add(door); { const pt = plankTex(8, '#8a5a30'); const dm = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.8 }); const d = new THREE.Mesh(RB(0.07, HUT.DH - 0.05, HUT.DZ1 - HUT.DZ0 - 0.02, 0.015), dm); d.position.set(0, (HUT.DH - 0.05) / 2, (HUT.DZ1 - HUT.DZ0) / 2); door.add(d);
    for (const y of [0.3, 1.35]) box(door, 0.09, 0.08, HUT.DZ1 - HUT.DZ0 - 0.1, sm(0x5a3a1e), 0, y, (HUT.DZ1 - HUT.DZ0) / 2); }
  // gables + roof
  const roofT = canvasTex(512, 512, (c, W, h) => { c.fillStyle = '#6a4a2e'; c.fillRect(0, 0, W, h); const rr = rng(5); for (let j = 0; j < 12; j++) for (let i = 0; i < 9; i++) { const x = i * W / 8 + (j % 2) * W / 16, y = j * h / 12; const v = 90 + rr() * 50; c.fillStyle = `rgb(${v + 20},${v - 10},${v - 40})`; c.beginPath(); c.roundRect(x - W / 16 + 2, y, W / 8 - 4, h / 12 + 6, 8); c.fill(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x - W / 16 + 2, y + h / 12, W / 8 - 4, 4); } }, [3, 2]);
  const rm = new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.9, side: THREE.DoubleSide });
  const zc = Z0 / 2, half = -Z0 / 2 + 0.45, rise = HUT.ridge - H; const sl = Math.hypot(half, rise); const ang = Math.atan2(rise, half);
  const roofBack = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0 + 0.9, 0.12, sl), rm); roofBack.position.set((X0 + X1) / 2, H + rise / 2, zc - half / 2); roofBack.rotation.x = -ang; g.add(roofBack);
  const roofFront = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0 + 0.9, 0.12, sl), rm); roofFront.position.set((X0 + X1) / 2, H + rise / 2, zc + half / 2); roofFront.rotation.x = ang; g.add(roofFront);
  const gableShape = new THREE.Shape(); gableShape.moveTo(Z0, 0); gableShape.lineTo(0, 0); gableShape.lineTo(zc, rise); gableShape.closePath();
  const gm = new THREE.MeshStandardMaterial({ map: plankTex(11, '#8a5a32'), roughness: 0.85, side: THREE.DoubleSide });
  const gables = []; for (const x of [X0, X1]) { const gb = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), gm); gb.rotation.y = -Math.PI / 2; gb.position.set(x, H, 0); g.add(gb); gables.push(gb); }
  // half-gables for the cutaway (back half only)
  // floor planks (pieces): left strip, trapdoor, right strip. Slab region is separate (story)
  const fT = plankTex(6, '#a87848'); fT.repeat.set(1, 1); const fm2 = new THREE.MeshStandardMaterial({ map: fT, roughness: 0.8 });
  shadowAll(g);
  g.userData = { back, left, right, front, door, roofBack, roofFront, gables, logMat: lm, endMat: em, roofMat: rm, floorMat: fm2, gableMat: gm };
  return g;
}

// stone wall (instanced): x [x0,x1], y [y0,y1], z [z0,z1]; returns mesh with per-stone data for build / damage
export function makeStoneWall(x0, x1, y0, y1, z0, z1) {
  const rows = 9, cols = 8; const dy = (y1 - y0) / rows, dz = (z1 - z0) / cols; const geo = new THREE.IcosahedronGeometry(0.5, 2);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const s = 1 + Math.sin(v.x * 9 + v.y * 7) * 0.05; p.setXYZ(i, clamp(v.x * 1.25, -0.5, 0.5) * s, clamp(v.y * 1.25, -0.5, 0.5) * s, clamp(v.z * 1.25, -0.5, 0.5) * s); } geo.computeVertexNormals(); }
  const m = new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 0.9 }); const N = rows * (cols + 1); const im = new THREE.InstancedMesh(geo, m, N); im.castShadow = true; im.receiveShadow = true;
  const stones = []; const r = rng(5);
  for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) { let za = z0 + (i - (j % 2) * 0.5) * dz, zb = za + dz; za = Math.max(za, z0); zb = Math.min(zb, z1); if (zb - za < 0.05) continue;
    const c = new THREE.Color(0xb0a898).offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * 0.1, (r() - 0.5) * 0.14);
    stones.push({ p: V3((x0 + x1) / 2 + (r() - 0.5) * 0.03, y0 + (j + 0.5) * dy, (za + zb) / 2), s: V3((x1 - x0) * (0.92 + r() * 0.08), dy * 0.92, (zb - za) * 0.94), row: j, rot: (r() - 0.5) * 0.12, c, seed: r() }); }
  stones.forEach((s, i) => im.setColorAt(i, s.c)); im.count = stones.length; im.userData.stones = stones; return im;
}
