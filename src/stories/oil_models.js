// Models for «Домашняя АЗС»: frog hero «Квакс», greenhouse + hand pump, still (перегонный куб), mangal, hollow tree, fuel nozzle,
// barrels / jerrycans, flowing pipes, gas-station sign, official's car.
import * as THREE from 'three';
import { canvasTex, rng, clamp } from '../lib.js';
import { Char3D } from '../char3d.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, makeCar } from './tornado_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ================= HERO: frog «Квакс» =================
function frogFaceTex(mouth) {
  return canvasTex(1024, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H); const cx = 512, my = 286; g.lineCap = 'round'; g.lineJoin = 'round';
    // cheeks
    g.fillStyle = 'rgba(255,120,130,0.85)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 178, 300, 46, 20, 0, 0, 7); g.fill(); }
    // nostrils
    g.fillStyle = '#1e140c'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 26, 238, 7, 9, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#2a140c'; g.fillStyle = '#2a140c'; g.lineWidth = 15;
    const openM = (w, h, tongue = true) => { g.fillStyle = '#5a1414'; g.beginPath(); g.ellipse(cx, my + 6, w, h, 0, 0, 7); g.fill(); if (tongue) { g.save(); g.clip(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(cx, my + 6 + h * 0.75, w * 0.7, h * 0.55, 0, 0, 7); g.fill(); g.restore(); } g.lineWidth = 10; g.strokeStyle = '#2a140c'; g.beginPath(); g.ellipse(cx, my + 6, w, h, 0, 0, 7); g.stroke(); };
    switch (mouth) {
      case 'grin': g.fillStyle = '#5a1414'; g.beginPath(); g.moveTo(cx - 120, my - 16); g.quadraticCurveTo(cx, my + 110, cx + 120, my - 16); g.quadraticCurveTo(cx, my + 14, cx - 120, my - 16); g.fill(); g.save(); g.clip(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(cx, my + 60, 50, 26, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 11; g.beginPath(); g.moveTo(cx - 120, my - 16); g.quadraticCurveTo(cx, my + 110, cx + 120, my - 16); g.quadraticCurveTo(cx, my + 14, cx - 120, my - 16); g.stroke(); break;
      case 'open': openM(46, 34); break;
      case 'o': openM(24, 30, false); break;
      case 'scream': openM(64, 56); break;
      case 'frown': g.beginPath(); g.moveTo(cx - 80, my + 26); g.quadraticCurveTo(cx, my - 22, cx + 80, my + 26); g.stroke(); break;
      case 'wavy': g.beginPath(); g.moveTo(cx - 80, my); for (let k = 1; k <= 10; k++) g.lineTo(cx - 80 + k * 16, my + (k % 2 ? -10 : 10)); g.stroke(); break;
      case 'flat': g.beginPath(); g.moveTo(cx - 60, my + 4); g.lineTo(cx + 60, my + 4); g.stroke(); break;
      case 'shh': g.beginPath(); g.ellipse(cx, my + 4, 16, 12, 0, 0, 7); g.stroke(); break;
      default: g.beginPath(); g.moveTo(cx - 118, my - 14); g.quadraticCurveTo(cx, my + 66, cx + 118, my - 14); g.stroke();
        g.lineWidth = 12; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 118, my - 14); g.lineTo(cx + s * 130, my - 26); g.stroke(); }
    }
  }, [1, 1]);
}
export function makeFrog() {
  const H = new Char3D({ smooth: true, coat: '#f4b52c', pants: '#1aa39a', shoes: '#f4efe2', sole: '#e8402a', skin: '#5ad23a', hair: '#5ad23a', coatLen: 0, cuff: '#f4b52c' });
  for (const c of H.head.children) c.visible = false;
  const skinM = new THREE.MeshStandardMaterial({ color: 0x5ad23a, roughness: 0.55 });
  const F = new THREE.Group(); H.head.add(F);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 32), skinM); sk.geometry.scale(1.55, 0.95, 1.12); sk.position.y = 0.27; F.add(sk);
  const fg = new THREE.SphereGeometry(0.3 * 1.006, 64, 32, Math.PI, Math.PI, 0, Math.PI); fg.scale(1.55, 0.95, 1.12);
  const faceMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.7, alphaTest: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const face = new THREE.Mesh(fg, faceMat); face.rotation.y = Math.PI; face.position.y = 0.27; face.renderOrder = 2; F.add(face);
  const whiteM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), blackM = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.2 });
  const eyes = [], pupils = [], brows = [];
  for (const s of [-1, 1]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 32, 20), skinM); dome.position.set(s * 0.215, 0.49, 0.02); F.add(dome);
    const eg = new THREE.Group(); eg.position.set(s * 0.215, 0.515, 0.085); F.add(eg); eyes.push(eg);
    const wh = new THREE.Mesh(new THREE.SphereGeometry(0.122, 32, 20), whiteM); wh.scale.z = 0.85; eg.add(wh);
    const pg = new THREE.Group(); pg.position.set(-s * 0.012, -0.005, 0.085); eg.add(pg); pupils.push(pg);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 16), blackM); pu.scale.z = 0.55; pg.add(pu);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), whiteM); hl.position.set(-0.022, 0.026, 0.036); pg.add(hl);
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.11, 4, 8), new THREE.MeshStandardMaterial({ color: 0x2a5a1a })); br.rotation.z = Math.PI / 2; br.position.set(s * 0.215, 0.69, 0.1); br.visible = false; F.add(br); brows.push(br);
  }
  // hoodie: hood roll, drawstrings, kangaroo pocket, hem
  const hoodM = H.M.coat; const hood = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.075, 16, 32), hoodM); hood.rotation.x = Math.PI / 2 - 0.15; hood.position.set(0, 0.66, -0.01); hood.scale.set(1.12, 1, 1); H.spine.add(hood);
  const hb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), hoodM); hb.position.set(0, 0.6, -0.16); hb.rotation.x = -1.9; H.spine.add(hb);
  const strM = sm(0xf4f0e8);
  for (const s of [-1, 1]) { const st = cyl(H.spine, 0.008, 0.008, 0.13, strM, s * 0.05, 0.52, 0.165, 6); st.rotation.x = 0.1; const ag = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), strM); ag.position.set(s * 0.05, 0.455, 0.172); H.spine.add(ag); }
  const pk = box(H.spine, 0.3, 0.15, 0.03, hoodM, 0, 0.12, 0.158, 0.012); pk.scale.z = 1;
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.035, 10, 32), hoodM); hem.rotation.x = Math.PI / 2; hem.position.y = -0.04; hem.scale.set(1, 0.74, 1); H.hips.add(hem);
  // accessories (hidden by default)
  const goggles = new THREE.Group(); { const gm = new THREE.MeshStandardMaterial({ color: 0x8ad8ff, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.55 }); const fr = sm(0x333333); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 20), fr); r.position.set(s * 0.215, 0.515, 0.2); goggles.add(r); const l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), gm); l.position.set(s * 0.215, 0.515, 0.205); goggles.add(l); } const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.02, 6, 40), fr); band.rotation.x = Math.PI / 2; band.position.y = 0.5; band.scale.set(1.0, 0.82, 1); goggles.add(band); }
  goggles.visible = false; F.add(goggles);
  const shades = new THREE.Group(); { const bm = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.15 }); for (const s of [-1, 1]) { const l = box(shades, 0.24, 0.13, 0.03, bm, s * 0.215, 0.5, 0.215, 0.03); } box(shades, 0.2, 0.03, 0.03, bm, 0, 0.54, 0.215); }
  shades.visible = false; F.add(shades);
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 32), metal(0xf2c230, 0.25)); chain.rotation.x = Math.PI / 2 - 0.5; chain.position.set(0, 0.55, 0.05); chain.visible = false; H.spine.add(chain);
  const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), metal(0xf2c230, 0.25)); medal.rotation.x = Math.PI / 2; medal.position.set(0, 0.42, 0.19); medal.visible = false; H.spine.add(medal);
  shadowAll(F); face.castShadow = false;
  H.faceMesh = face; H.faceMat = faceMat; H.frog = { eyes, pupils, brows, goggles, shades, chain, medal };
  const texCache = {};
  H.face = { eyes: 'open', mouth: 'smile', brow: null };
  H.setFace = function (f) {
    Object.assign(this.face, f); const e = this.face.eyes;
    const ey = e === 'closed' ? 0.12 : e === 'happy' ? 0.3 : e === 'half' ? 0.55 : e === 'squeeze' ? 0.18 : 1; const ps = e === 'wide' ? 1.3 : e === 'small' ? 0.6 : 1;
    for (let i = 0; i < 2; i++) { eyes[i].scale.set(e === 'wide' ? 1.1 : 1, ey * (e === 'wide' ? 1.1 : 1), 1); pupils[i].scale.setScalar(ps); pupils[i].visible = e !== 'closed';
      if (e === 'dizzy') { const a = performance.now() * 0; pupils[i].position.x = 0; } }
    const b = this.face.brow; for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; brows[i].visible = !!b; brows[i].rotation.z = Math.PI / 2 + (b === 'angry' ? -s * 0.45 : b === 'worried' ? s * 0.4 : 0); brows[i].position.y = b === 'up' ? 0.72 : 0.69; }
    const m = this.face.mouth; if (!texCache[m]) texCache[m] = frogFaceTex(m); if (faceMat.map !== texCache[m]) { faceMat.map = texCache[m]; faceMat.needsUpdate = true; }
  };
  H.look = (x, y) => { for (const p of pupils) { p.position.x = x * 0.03 + (p === pupils[0] ? 0.012 : -0.012); p.position.y = y * 0.03; } };
  H.setFace({});
  return H;
}

// ================= textures =================
const stencil = (str, bg, fg, w = 512, h = 256, size = 64) => canvasTex(w, h, (g, W, Hh) => { g.fillStyle = bg; g.fillRect(0, 0, W, Hh); const r = rng(str.length * 7); for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(r() * W, r() * Hh, 3 + r() * 14, 2 + r() * 5); }
  g.fillStyle = fg; g.font = `800 ${size}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; const lines = str.split('\n'); lines.forEach((l, i) => g.fillText(l, W / 2, Hh / 2 + (i - (lines.length - 1) / 2) * size * 1.1)); }, [1, 1]);
export const flowTex = (col = '#141014', bg = '#8a9096') => { const t = canvasTex(256, 64, (g, W, Hh) => { g.fillStyle = bg; g.fillRect(0, 0, W, Hh); g.fillStyle = col; for (let i = 0; i < 2; i++) { const x = i * 128 + 20; g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 70, 32); g.lineTo(x, 58); g.lineTo(x + 26, 32); g.closePath(); g.fill(); } }, [1, 1]); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

// ================= PIPES (on the section plane) =================
// polyline pipe that can "grow" (setDrawRange) and show flowing chevrons (map offset)
export function makePipe(pts, r = 0.11, opts = {}) {
  const path = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  let len = 0; for (let i = 0; i < pts.length - 1; i++) len += pts[i].distanceTo(pts[i + 1]);
  const segs = Math.max(8, Math.round(len * 10)); const geo = new THREE.TubeGeometry(path, segs, r, 14, false);
  const tex = flowTex(opts.flowCol ?? '#141014', opts.bg ?? '#9aa0a6'); tex.repeat.set(len / 0.6, 1);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.2 });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m);
  // joints (elbows) as spheres
  const jm = new THREE.MeshStandardMaterial({ color: opts.joint ?? 0x7a8086, roughness: 0.4, metalness: 0.3 }); const joints = [];
  for (let i = 1; i < pts.length - 1; i++) { const j = new THREE.Mesh(new THREE.SphereGeometry(r * 1.25, 14, 10), jm); j.position.copy(pts[i]); g.add(j); joints.push(j); }
  const idxN = geo.index.count; let acc = 0; const jd = []; for (let i = 1; i < pts.length - 1; i++) { acc += pts[i - 1].distanceTo(pts[i]); jd.push(acc / len); }
  g.userData = { len, tex, set(k, t, speed = 1.2) { k = clamp(k); g.visible = k > 0.001; geo.setDrawRange(0, Math.floor(idxN * k / 6) * 6); joints.forEach((j, i) => (j.visible = jd[i] <= k + 0.001)); tex.offset.x = -t * speed * len / 0.6 / len * 1.0; } };
  // flow direction: chevrons point +u (along the path)
  return g;
}

// ================= GREENHOUSE =================
export function makeGreenhouse(W = 2.6, D = 2.0, h = 1.9) {
  const g = new THREE.Group(); const fr = sm(0xf6f6f2, { roughness: 0.5 }); const t = 0.06;
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfefff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const rh = 0.75; // ridge height above walls
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) for (const z of [-D / 2, D / 2]) box(g, t, h, t, fr, x, h / 2, z);
  for (const z of [-D / 2, 0, D / 2]) for (const x of [-W / 2, W / 2]) box(g, t, h, t, fr, x, h / 2, z);
  for (const y of [0.03, h]) { box(g, W + t, t, t, fr, 0, y, -D / 2); box(g, W + t, t, t, fr, 0, y, D / 2); box(g, t, t, D + t, fr, -W / 2, y, 0); box(g, t, t, D + t, fr, W / 2, y, 0); }
  box(g, W + t, t, t, fr, 0, h + rh, 0); // ridge
  const sl = Math.hypot(D / 2, rh); const ang = Math.atan2(rh, D / 2);
  for (const s of [-1, 1]) { for (const x of [-W / 2, -W / 6, W / 6, W / 2]) { const r = box(g, t, t, sl, fr, x, h + rh / 2, s * D / 4); r.rotation.x = s * ang; }
    const p = new THREE.Mesh(new THREE.PlaneGeometry(W, sl), glass); p.position.set(0, h + rh / 2, s * D / 4); p.rotation.x = s > 0 ? -(Math.PI / 2 - ang) : (Math.PI / 2 - ang); g.add(p); }
  // walls
  for (const z of [-D / 2, D / 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(W, h), glass); p.position.set(0, h / 2, z); g.add(p); }
  for (const x of [-W / 2, W / 2]) { const sh = new THREE.Shape(); sh.moveTo(-D / 2, 0); sh.lineTo(D / 2, 0); sh.lineTo(D / 2, h); sh.lineTo(0, h + rh); sh.lineTo(-D / 2, h); sh.closePath(); const p = new THREE.Mesh(new THREE.ShapeGeometry(sh), glass); p.rotation.y = Math.PI / 2; p.position.x = x; g.add(p); }
  shadowAll(g); g.traverse((o) => { if (o.isMesh && o.material === glass) o.castShadow = false; });
  return g;
}
export function makeTomato(seed = 1, h = 1.0) {
  const g = new THREE.Group(); const r = rng(seed); cyl(g, 0.012, 0.012, h + 0.2, sm(0xc8a46a), 0, (h + 0.2) / 2, -0.05, 6);
  const lm = sm(0x3a9a2a, { roughness: 0.7 }); const rm = sm(0xe8302a, { roughness: 0.35 });
  for (let k = 0; k < 6; k++) { const s = 0.13 + r() * 0.07; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), lm); b.position.set((r() - 0.5) * 0.3, 0.2 + k * h / 6, (r() - 0.5) * 0.22); g.add(b); }
  for (let k = 0; k < 6; k++) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), rm); t.position.set((r() - 0.5) * 0.36, 0.3 + r() * h * 0.75, 0.08 + r() * 0.08); g.add(t); }
  box(g, 0.5, 0.18, 0.4, sm(0x6a4a2a, { roughness: 1 }), 0, 0.09, 0, 0.02);
  shadowAll(g); return g;
}
// cast-iron hand pump; userData.lever rotates around z (pivot at the top)
export function makePump() {
  const g = new THREE.Group(); const iron = sm(0x2f6a5a, { roughness: 0.45, metalness: 0.3 }); const dk = sm(0x24302c, { roughness: 0.5 });
  cyl(g, 0.22, 0.25, 0.08, dk, 0, 0.04, 0, 20); cyl(g, 0.09, 0.11, 0.85, iron, 0, 0.5, 0, 18); cyl(g, 0.12, 0.12, 0.08, dk, 0, 0.93, 0, 18); cyl(g, 0.1, 0.07, 0.08, iron, 0, 1.0, 0, 18);
  const sp = cyl(g, 0.045, 0.035, 0.34, iron, 0.2, 0.72, 0, 12); sp.rotation.z = Math.PI / 2 + 0.35; // spout to +x
  const lever = new THREE.Group(); lever.position.set(-0.08, 1.0, 0); g.add(lever);
  const arm = cyl(lever, 0.025, 0.02, 0.75, dk, 0, 0, 0, 8); arm.rotation.z = Math.PI / 2; arm.position.x = -0.36; const kn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), sm(0x1a1a1a)); kn.position.x = -0.74; lever.add(kn);
  shadowAll(g); g.userData = { lever, tip: V3(0.32, 0.64, 0) }; return g;
}
// steel oil drum (~0.9 m); label text stencilled on the front (+z)
export function makeDrum(col = 0x2a5ab8, label = null, labelCol = '#ffffff') {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.3 });
  cyl(g, 0.3, 0.3, 0.88, m, 0, 0.44, 0, 24); for (const y of [0.03, 0.3, 0.58, 0.86]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.302, 0.018, 6, 28), m); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  cyl(g, 0.04, 0.04, 0.03, sm(0x222222), 0.15, 0.885, 0.05, 10);
  if (label) { const t = stencil(label, '#' + new THREE.Color(col).getHexString(), labelCol, 512, 256, label.length > 6 ? 62 : 90); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.304, 0.304, 0.4, 24, 1, true, -Math.PI / 2.6, Math.PI / 1.3), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); l.position.y = 0.44; l.rotation.y = 0; g.add(l); }
  shadowAll(g); return g;
}
// jerrycan; fill level shown by userData.setFill
export function makeCanister(col = 0xe8302a, label = 'АИ-95') {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.15 });
  box(g, 0.34, 0.46, 0.16, m, 0, 0.23, 0, 0.03); const hd = box(g, 0.16, 0.05, 0.05, m, -0.04, 0.5, 0, 0.015); box(g, 0.04, 0.06, 0.04, m, -0.11, 0.47, 0); box(g, 0.04, 0.06, 0.04, m, 0.03, 0.47, 0);
  cyl(g, 0.035, 0.035, 0.08, sm(0x222222), 0.12, 0.5, 0, 10);
  let lab = null; if (label) { const t = stencil(label, '#ffd21f', '#111', 256, 128, 64); lab = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); lab.position.set(0, 0.24, 0.081); g.add(lab); }
  shadowAll(g); g.userData.label = lab; return g;
}
// still: burner, copper pot with dome, swan-neck pipe → cooler barrel with coil → tap. parts animate in.
export function makeStill() {
  const g = new THREE.Group(); const cu = new THREE.MeshStandardMaterial({ color: 0xd8823a, roughness: 0.3, metalness: 0.65 }); const steel = metal(0x9aa0a8, 0.35); const dk = sm(0x2a2a2a);
  const burner = new THREE.Group(); g.add(burner); cyl(burner, 0.3, 0.32, 0.2, dk, 0, 0.1, 0, 20); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; box(burner, 0.04, 0.12, 0.04, dk, Math.cos(a) * 0.26, 0.26, Math.sin(a) * 0.26); }
  const flame = new THREE.Group(); flame.position.y = 0.22; burner.add(flame); const fm = new THREE.MeshStandardMaterial({ color: 0x3a8aff, emissive: 0x2a6aff, emissiveIntensity: 1.2, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 8), fm); c.position.set(Math.cos(a) * 0.16, 0.05, Math.sin(a) * 0.16); flame.add(c); }
  const pot = new THREE.Group(); pot.position.y = 0.3; g.add(pot); cyl(pot, 0.34, 0.34, 0.55, cu, 0, 0.275, 0, 28); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), cu); dome.position.y = 0.55; dome.scale.y = 0.55; pot.add(dome);
  for (const y of [0.06, 0.5]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.02, 6, 28), cu); r.rotation.x = Math.PI / 2; r.position.y = y; pot.add(r); }
  cyl(pot, 0.06, 0.08, 0.18, cu, 0, 0.8, 0, 14); const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 18), sm(0xf4f4f4)); gauge.rotation.x = Math.PI / 2; gauge.position.set(0.12, 0.35, 0.33); pot.add(gauge);
  const needle = box(pot, 0.008, 0.055, 0.01, sm(0xe8302a), 0.12, 0.37, 0.35); pot.userData.needle = needle;
  // swan neck
  const neck = new THREE.Group(); g.add(neck); { const curve = new THREE.CatmullRomCurve3([V3(0, 1.18, 0), V3(0, 1.45, 0), V3(-0.4, 1.55, 0), V3(-0.95, 1.35, 0), V3(-1.2, 1.05, 0)]); const tg = new THREE.TubeGeometry(curve, 40, 0.035, 10, false); const tm = new THREE.Mesh(tg, cu); neck.add(tm); neck.userData.geo = tg; }
  // cooler barrel with coil
  const cooler = new THREE.Group(); cooler.position.set(-1.2, 0, 0); g.add(cooler); const cb = cyl(cooler, 0.3, 0.3, 0.95, new THREE.MeshStandardMaterial({ color: 0x3a7ad8, roughness: 0.4, metalness: 0.2 }), 0, 0.475, 0, 24);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshStandardMaterial({ color: 0x8ad8ff, roughness: 0.1 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.9; cooler.add(water);
  { const pts = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2 * 4.5; pts.push(V3(Math.cos(a) * 0.2, 1.05 - i / 120 * 0.3, Math.sin(a) * 0.2)); } const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.022, 8, false), cu); cooler.add(coil); }
  const tap = new THREE.Group(); tap.position.set(0.22, 0.2, 0.2); cooler.add(tap); { const tp = cyl(tap, 0.025, 0.025, 0.16, cu, 0.0, 0, 0, 10); tp.rotation.z = Math.PI / 2; const sp = cyl(tap, 0.022, 0.018, 0.08, cu, 0.08, -0.04, 0, 10); box(tap, 0.03, 0.05, 0.03, sm(0xe8302a), 0.02, 0.04, 0); }
  const drip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd84a, roughness: 0.1, emissive: 0x8a6a10, emissiveIntensity: 0.4 })); drip.scale.y = 1.4; cooler.add(drip);
  shadowAll(g); flame.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  g.userData = { burner, flame, pot, neck, cooler, tap, drip, dripFrom: V3(-1.2 + 0.3, 0.14, 0.2) };
  return g;
}
// mangal (BBQ) with coals and skewers; top of grill at y = 0.78
export function makeMangal() {
  const g = new THREE.Group(); const st = sm(0x3a3a3e, { roughness: 0.6, metalness: 0.4 });
  box(g, 1.0, 0.24, 0.38, st, 0, 0.66, 0, 0.01); for (const x of [-0.44, 0.44]) for (const z of [-0.15, 0.15]) { const l = box(g, 0.035, 0.6, 0.035, st, x, 0.27, z); }
  const coalM = new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff3a0a, emissiveIntensity: 0.9, roughness: 0.8 }); const r = rng(3);
  for (let i = 0; i < 22; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04 + r() * 0.03, 0), i % 3 ? sm(0x2a2220, { roughness: 1 }) : coalM); c.position.set((r() - 0.5) * 0.88, 0.75, (r() - 0.5) * 0.28); g.add(c); }
  const skewers = new THREE.Group(); g.add(skewers); const meat = sm(0x9a4a2a, { roughness: 0.7 }), onion = sm(0xf4ece0), sk = metal(0xc8ccd0, 0.3);
  for (let i = 0; i < 4; i++) { const s = new THREE.Group(); s.position.set(-0.33 + i * 0.22, 0.84, 0); skewers.add(s); const rod = cyl(s, 0.008, 0.008, 0.62, sk, 0, 0, 0, 6); rod.rotation.x = Math.PI / 2; const hd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 12), sk); hd.position.z = 0.33; s.add(hd);
    for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(k % 2 ? new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12) : new THREE.IcosahedronGeometry(0.055, 1), k % 2 ? onion : meat); p.position.z = -0.2 + k * 0.1; if (k % 2) p.rotation.x = Math.PI / 2; s.add(p); } }
  shadowAll(g); g.userData = { skewers }; return g;
}
export function makeFanBoard() { const g = new THREE.Group(); box(g, 0.28, 0.22, 0.012, sm(0xc8a06a), 0, -0.16, 0); box(g, 0.03, 0.12, 0.02, sm(0x8a6a3a), 0, -0.02, 0); shadowAll(g); return g; }
export function makeWateringCan() {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0x3ab0e8, roughness: 0.35, metalness: 0.2 });
  const b = cyl(g, 0.11, 0.12, 0.24, m, 0, -0.16, 0.05, 18); const sp = cyl(g, 0.018, 0.03, 0.36, m, 0, -0.1, 0.27, 10); sp.rotation.x = Math.PI / 2 - 0.6; const rose = cyl(g, 0.05, 0.025, 0.04, m, 0, 0.03, 0.42, 12); rose.rotation.x = Math.PI / 2 - 0.6;
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 16, Math.PI), m); h.position.set(0, -0.04, 0.0); h.rotation.y = Math.PI / 2; g.add(h);
  shadowAll(g); return g;
}
// fuel nozzle (pistol); grip at origin, spout forward (+z) and down
export function makeNozzle() {
  const g = new THREE.Group(); const body = sm(0x2a2a2a, { roughness: 0.5 }); const acc = sm(0xf2c21f, { roughness: 0.4 }); const st = metal(0xc8ccd0, 0.3);
  box(g, 0.05, 0.14, 0.06, body, 0, -0.03, 0, 0.015); box(g, 0.06, 0.08, 0.2, acc, 0, 0.06, 0.06, 0.02); const sp = cyl(g, 0.016, 0.014, 0.22, st, 0, 0.03, 0.24, 10); sp.rotation.x = Math.PI / 2 + 0.35;
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 14, Math.PI), body); guard.position.set(0, -0.02, 0.07); guard.rotation.y = Math.PI / 2; guard.rotation.z = Math.PI; g.add(guard);
  shadowAll(g); return g;
}
// thick old tree with a hollow facing +z at height hy
export function makeHollowTree(h = 4.6, hy = 1.35) {
  const g = new THREE.Group(); const bark = canvasTex(256, 256, (c, w, hh) => { c.fillStyle = '#7a5434'; c.fillRect(0, 0, w, hh); const r = rng(9); for (let i = 0; i < 70; i++) { const x = r() * w; c.strokeStyle = r() > 0.5 ? 'rgba(40,25,12,0.6)' : 'rgba(150,110,80,0.4)'; c.lineWidth = 2 + r() * 5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 20, hh); c.stroke(); } }, [2, 2]);
  const bm = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.9 });
  cyl(g, 0.34, 0.5, h * 0.62, bm, 0, h * 0.31, 0, 18); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; const rt = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 8), bm); rt.position.set(Math.cos(a) * 0.45, 0.12, Math.sin(a) * 0.45); rt.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(rt); }
  const lm = new THREE.MeshStandardMaterial({ color: 0x3f9a34, roughness: 0.75 }); const r = rng(4);
  for (let k = 0; k < 7; k++) { const s = h * (0.17 + r() * 0.08); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 3), lm); const a = k / 7 * 6.283; b.position.set(Math.cos(a) * h * 0.2, h * (0.72 + r() * 0.18), Math.sin(a) * h * 0.16 - 0.2); g.add(b); }
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(h * 0.25, 3), lm); top.position.set(0, h * 0.9, -0.2); g.add(top);
  // hollow: dark ellipse + lip
  const hol = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshBasicMaterial({ color: 0x140a04 })); hol.scale.set(0.85, 1.25, 1); hol.position.set(0, hy, 0.405); g.add(hol);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 24), new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.9 })); lip.scale.set(0.85, 1.25, 0.7); lip.position.set(0, hy, 0.41); g.add(lip);
  shadowAll(g); g.userData = { hollow: V3(0, hy, 0.4) }; return g;
}
export function makeAZSSign() {
  const g = new THREE.Group(); const p = sm(0xd8dcdf, { roughness: 0.4, metalness: 0.4 }); cyl(g, 0.05, 0.05, 2.6, p, 0, 1.3, 0, 10);
  const t = canvasTex(512, 384, (c, W, H) => { c.fillStyle = '#e8302a'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff'; c.fillRect(14, 14, W - 28, H - 28); c.fillStyle = '#e8302a'; c.fillRect(24, 24, W - 48, H - 48); c.fillStyle = '#fff'; c.font = '800 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('АЗС', W / 2, H * 0.4); c.fillStyle = '#ffd21f'; c.font = '800 70px Mont'; c.fillText('АИ-95 · 24/7', W / 2, H * 0.78); }, [1, 1]);
  const b = box(g, 1.15, 0.86, 0.1, sm(0xe8302a), 0, 2.85, 0, 0.03); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.2 })); f.position.set(0, 2.85, 0.052); g.add(f);
  shadowAll(g); return g;
}
export function makeOfficialCar() {
  const c = makeCar(0x1c1e24, 5); const bar = new THREE.Group(); bar.position.set(-0.15, 1.52, 0); c.add(bar);
  const blue = new THREE.MeshStandardMaterial({ color: 0x2a6aff, emissive: 0x2a6aff, emissiveIntensity: 0.2 }), red = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff2a2a, emissiveIntensity: 0.2 });
  box(bar, 0.25, 0.1, 0.55, sm(0x222222), 0, 0, 0, 0.02); const lb = box(bar, 0.22, 0.12, 0.24, blue, 0, 0.06, -0.14, 0.03), lr = box(bar, 0.22, 0.12, 0.24, red, 0, 0.06, 0.14, 0.03);
  c.userData.lights = [blue, red]; shadowAll(c); return c;
}
export function makeBinoculars() { const g = new THREE.Group(); const m = sm(0x1a1a1a, { roughness: 0.5 }); for (const s of [-1, 1]) { const b = cyl(g, 0.035, 0.04, 0.14, m, s * 0.045, 0, 0, 12); b.rotation.x = Math.PI / 2; } box(g, 0.05, 0.03, 0.05, m, 0, 0, 0); shadowAll(g); return g; }
export function makeFolder() { const g = new THREE.Group(); box(g, 0.24, 0.32, 0.02, sm(0xc83a2a), 0, -0.1, 0.0, 0.006); const t = stencil('ИЗЪЯТЬ', '#c83a2a', '#ffffff', 256, 128, 50); const l = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshStandardMaterial({ map: t })); l.position.set(0, -0.06, 0.012); g.add(l); shadowAll(g); return g; }
