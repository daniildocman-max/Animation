// Models for «Укус Змеи»: a plasticine viper (deformable tube body along a spine + head rig: jaw, fangs, slit-pupil eyes,
// angry brow ridges, forked tongue, zigzag back pattern), forest props (pine without snow, birch, boletus, fern, fallen log
// with a carved «ПОДПИШИСЬ»), ambulance van, jewelry (watch, bracelet, rings), tourniquet, splint + sling, backpack.
import * as THREE from 'three';
import { clamp, lerp, hash, rng, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ================= SNAKE =================
export const SNAKE = { L: 1.5, R: 0.05, N: 110, RAD: 16 };
function snakeSkin() {
  // u (x) along the body (tail -> head), v (y) around; v = 0.5 is the back (top), 0 / 1 the belly
  return canvasTex(2048, 256, (c, w, h) => {
    c.fillStyle = '#9a8a5a'; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#efe2b8'); gr.addColorStop(0.2, '#b8a670'); gr.addColorStop(0.38, '#8a7a4a'); gr.addColorStop(0.5, '#857446'); gr.addColorStop(0.62, '#8a7a4a'); gr.addColorStop(0.8, '#b8a670'); gr.addColorStop(1, '#efe2b8');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    // zigzag along the back
    c.fillStyle = '#2a2116'; c.beginPath(); const n = 34, A = h * 0.13, y0 = h * 0.5, th = h * 0.075;
    c.moveTo(0, y0 - th); for (let i = 0; i <= n; i++) { const x = (i / n) * w; c.lineTo(x, y0 - th + (i % 2 ? A : -A)); }
    for (let i = n; i >= 0; i--) { const x = (i / n) * w; c.lineTo(x, y0 + th + (i % 2 ? A : -A)); } c.closePath(); c.fill();
    // side spots
    for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * w; for (const yy of [0.24, 0.76]) { c.beginPath(); c.ellipse(x, h * yy, 14, 9, 0, 0, 7); c.fillStyle = 'rgba(42,33,22,0.75)'; c.fill(); } }
    // scale hints
    c.strokeStyle = 'rgba(40,30,15,0.18)'; c.lineWidth = 2; for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { c.beginPath(); c.arc(x + ((y / 16) % 2) * 8, y, 7, 0.2, Math.PI - 0.2); c.stroke(); }
    // belly plates
    c.strokeStyle = 'rgba(120,100,60,0.5)'; c.lineWidth = 3; for (let x = 0; x < w; x += 12) { for (const [a, b] of [[0, 0.12], [0.88, 1]]) { c.beginPath(); c.moveTo(x, h * a); c.lineTo(x, h * b); c.stroke(); } }
  }, [1, 1]);
}
// radius profile along s in [0,1] (0 tail tip, 1 head)
const snakeR = (s) => { const tail = Math.pow(clamp(s / 0.35), 0.7); const neck = 1 - 0.28 * Math.exp(-(((s - 0.95) / 0.04) ** 2)); return SNAKE.R * (0.06 + 0.94 * tail) * neck * (1 - 0.15 * clamp((s - 0.97) / 0.03)); };

export function makeSnake() {
  const { N, RAD } = SNAKE; const group = new THREE.Group();
  // ---- body: tube with N rings, positions rewritten each frame ----
  const pos = new Float32Array((N + 1) * (RAD + 1) * 3), uv = new Float32Array((N + 1) * (RAD + 1) * 2), idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= RAD; j++) { const k = i * (RAD + 1) + j; uv[k * 2] = i / N; uv[k * 2 + 1] = j / RAD; }
  for (let i = 0; i < N; i++) for (let j = 0; j < RAD; j++) { const a = i * (RAD + 1) + j, b = a + RAD + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  const skin = snakeSkin(); const bodyM = new THREE.MeshStandardMaterial({ map: skin, roughness: 0.5 });
  const body = new THREE.Mesh(geo, bodyM); body.castShadow = true; body.receiveShadow = true; body.frustumCulled = false; group.add(body);
  // ---- head: local frame x forward, y up, z right. origin = back of the skull (joins the neck) ----
  const head = new THREE.Group(); group.add(head);
  const headM = new THREE.MeshStandardMaterial({ color: 0x8a7a4a, roughness: 0.5 }); const bellyM = new THREE.MeshStandardMaterial({ color: 0xe6d8aa, roughness: 0.55 });
  const darkM = sm(0x2a2116, { roughness: 0.6 }); const mouthM = sm(0xd8607a, { roughness: 0.45 }); const fangM = sm(0xffffff, { roughness: 0.35, emissive: 0x77746a });
  // viper skull: a sphere stretched forward, wide at the back (triangular from above)
  const skullG = new THREE.SphereGeometry(1, 32, 20); { const p = skullG.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = (x + 1) / 2; // 0 back, 1 snout
      z *= lerp(1.15, 0.55, Math.pow(f, 0.9)); y *= lerp(0.85, 0.55, f); if (y < 0) y *= 0.35; p.setXYZ(i, x * 0.12 + 0.1, y * 0.075 + 0.01, z * 0.075); } skullG.computeVertexNormals(); }
  const upper = new THREE.Group(); head.add(upper);
  const skull = new THREE.Mesh(skullG, headM); upper.add(skull);
  // dark stripe through the eye + crown mark
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.07, 4, 8), darkM); st.rotation.set(s * 0.25, 0, Math.PI / 2 - 0.35); st.position.set(0.06, 0.03, s * 0.062); upper.add(st); }
  // upper mouth roof (pink) visible when open
  { const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mouthM); roof.scale.set(0.105, 0.03, 0.06); roof.position.set(0.11, 0.012, 0); upper.add(roof); }
  // fangs (hinged, fold back when the mouth is closed)
  const fangs = [];
  // curved, tapered fangs that hinge back flat under the mouth roof when closed (like a real viper)
  const fangG = (() => { const h = 0.048; const g = new THREE.ConeGeometry(0.0068, h, 14, 10); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const u = (h / 2 - y) / h; p.setX(i, p.getX(i) - 0.016 * u * u); } g.translate(0, -h / 2, 0); g.computeVertexNormals(); return g; })();
  for (const s of [-1, 1]) { const f = new THREE.Group(); f.position.set(0.178, 0.004, s * 0.026); upper.add(f); const c = new THREE.Mesh(fangG, fangM); f.add(c); fangs.push(f); }
  // eyes: yellow with a vertical slit + angry brow ridge
  const eyes = [];
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(0.12, 0.045, s * 0.052); upper.add(e);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 14), sm(0xf2c21a, { roughness: 0.25, emissive: 0x3a2a00 })); e.add(ball);
    const slit = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), sm(0x0a0a0a, { roughness: 0.2 })); slit.scale.set(0.004, 0.019, 0.004); slit.position.set(0.006, 0, s * 0.021); e.add(slit);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(0.012, 0.01, s * 0.02); e.add(hl);
    const brow = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), sm(0x6a5a32, { roughness: 0.6 })); brow.scale.set(0.03, 0.008, 0.013); brow.position.set(0.002, 0.024, -s * 0.004); brow.rotation.set(s * 0.35, 0, -0.38); e.add(brow);
    eyes.push(e); }
  // nostrils
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), darkM); n.position.set(0.212, 0.03, s * 0.022); upper.add(n); }
  // lower jaw
  const jaw = new THREE.Group(); jaw.position.set(0.02, 0.0, 0); head.add(jaw);
  { const jg = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); const p = jg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = (x + 1) / 2; p.setXYZ(i, x * 0.105 + 0.085, y * 0.032, z * 0.065 * lerp(1.05, 0.6, f)); } jg.computeVertexNormals();
    jaw.add(new THREE.Mesh(jg, headM)); const inner = new THREE.Mesh(new THREE.CircleGeometry(1, 24), mouthM); inner.rotation.x = -Math.PI / 2; inner.scale.set(0.095, 0.055, 1); inner.position.set(0.09, 0.002, 0); jaw.add(inner); }
  // forked tongue
  const tongue = new THREE.Group(); tongue.position.set(0.17, 0.004, 0); jaw.add(tongue); const tM = sm(0xc8102e, { roughness: 0.4 });
  { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.07, 8), tM); a.rotation.z = -Math.PI / 2; a.position.x = 0.035; tongue.add(a);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0035, 0.035, 6), tM); b.rotation.set(0, s * 0.45, -Math.PI / 2); b.position.set(0.084, 0, s * 0.007); tongue.add(b); } }
  shadowAll(head);
  // venom drops on the fangs (shown during the hook)
  const dropM = new THREE.MeshStandardMaterial({ color: 0xc8f070, emissive: 0x2a4a00, emissiveIntensity: 0.3, roughness: 0.1 });
  const drops = fangs.map((f) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 10, 8), dropM); d.scale.y = 1.5; d.position.set(-0.016, -0.05, 0); f.add(d); return d; });

  // ---- update from a spine: array of THREE.Vector3 tail -> head (any count >= 2); keeps the body length constant ----
  const _P = []; for (let i = 0; i <= N; i++) _P.push(new THREE.Vector3());
  const curveFrom = (pts) => new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  function update(pts, o = {}) {
    const { jaw: jo = 0, tongue: to = 0, fang = 0, drip = 0, look = null } = o;
    const curve = curveFrom(pts); const Lc = curve.getLength(); const L = SNAKE.L * (o.scale || 1);
    const tail0 = curve.getPointAt(0), tdir = curve.getTangentAt(0);
    for (let i = 0; i <= N; i++) { const s = Lc - (1 - i / N) * L; if (s >= 0) _P[i].copy(curve.getPointAt(clamp(s / Lc))); else _P[i].copy(tail0).addScaledVector(tdir, s); }
    // rotation-minimizing frames, starting with "up"
    let T = _P[1].clone().sub(_P[0]).normalize(); let Nn = V3(0, 1, 0); Nn.sub(T.clone().multiplyScalar(Nn.dot(T))); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0); Nn.normalize();
    const p = geo.attributes.position.array; const v = new THREE.Vector3(); let Bn = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const Ti = (i < N ? _P[i + 1].clone().sub(_P[i]) : _P[i].clone().sub(_P[i - 1])).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(T, Ti); Nn.applyQuaternion(q).normalize(); T = Ti;
      // keep the back facing up: blend the transported normal toward world-up projected on the ring plane
      { const up = V3(0, 1, 0); const pu = up.sub(T.clone().multiplyScalar(T.dot(up))); if (pu.lengthSq() > 0.02) { pu.normalize(); Nn.lerp(pu, 0.6).normalize(); Nn.sub(T.clone().multiplyScalar(T.dot(Nn))).normalize(); } }
      Bn.crossVectors(T, Nn).normalize();
      const r = snakeR(i / N) * (o.scale || 1);
      for (let j = 0; j <= RAD; j++) { const a = (j / RAD) * Math.PI * 2; // v=0.5 (a = PI) on the back (+N)
        const ca = -Math.cos(a), sa = Math.sin(a); const flat = ca < 0 ? 0.75 : 1; // flatter belly
        v.copy(_P[i]).addScaledVector(Nn, ca * r * flat).addScaledVector(Bn, sa * r * 1.1);
        const k = (i * (RAD + 1) + j) * 3; p[k] = v.x; p[k + 1] = v.y; p[k + 2] = v.z; }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
    // head frame from the last ring
    const S = (o.scale || 1); head.scale.setScalar(S);
    const X = T.clone(), Y = Nn.clone(), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
    head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); head.position.copy(_P[N]).addScaledVector(X, -0.035 * S).addScaledVector(Y, -0.006 * S);
    if (look) { /* yaw the head toward a point (small) */ }
    jaw.rotation.z = -jo * 0.62; upper.rotation.z = jo * 0.25;
    for (const f of fangs) { f.rotation.z = lerp(-1.5, 0.12, fang); f.scale.setScalar(lerp(0.55, 1, fang)); f.visible = fang > 0.03; }
    tongue.visible = to > 0.01; tongue.scale.set(Math.max(0.01, to), 1, 1); tongue.rotation.z = jo * 0.6;
    drops.forEach((d, i) => { d.visible = drip > 0 && fang > 0.5; d.scale.setScalar(0.6 + 0.6 * drip); });
    group.userData.spine = _P;
  }
  return { group, body, head, upper, jaw, tongue, fangs, eyes, update, headWorld: (x = 0.15, y = 0.03, z = 0) => head.localToWorld(V3(x, y, z)) };
}
// spine helpers
export function coilSpine(c, rot = 0, rise = 1, headP = null, headDir = null, turns = 1.6) {
  // ground spiral around c, then a neck that rises to headP
  const pts = []; const n = 14; const hd0 = (headDir || V3(1, 0, 0)).clone().normalize();
  if (rot === null) rot = Math.atan2(-hd0.z, -hd0.x) - turns * Math.PI * 2;
  for (let i = 0; i <= n; i++) { const u = i / n; const a = rot + u * turns * Math.PI * 2; const r = lerp(0.24, 0.12, u); pts.push(V3(c.x + Math.cos(a) * r, 0.045 + u * 0.03, c.z + Math.sin(a) * r)); }
  const last = pts[pts.length - 1];
  const hp = headP || V3(c.x, 0.28 * rise + 0.06, c.z);
  const hd = (headDir || V3(1, 0, 0)).clone().normalize();
  const mid = last.clone().lerp(hp, 0.5); mid.y = lerp(last.y, hp.y, 0.75); mid.addScaledVector(hd, -0.12);
  pts.push(mid, hp.clone().addScaledVector(hd, -0.07), hp.clone());
  return pts;
}
export function slitherSpine(headP, dir, t, amp = 0.09, wl = 0.55, lift = 0.0) {
  const pts = []; const d = dir.clone().normalize(); const side = V3(-d.z, 0, d.x); const n = 17; const len = SNAKE.L * 1.05;
  for (let i = n; i >= 0; i--) { const s = (i / n) * len; const w = Math.sin((s / wl) * Math.PI * 2 + t * 7) * amp * clamp(s / 0.3); const p = headP.clone().addScaledVector(d, -s).addScaledVector(side, w); p.y = 0.045 + (i === 0 ? lift : i === 1 ? lift * 0.5 : 0); pts.push(p); }
  return pts;
}

// ================= FOREST =================
export function makeForestPine(h, seed) {
  const g = new THREE.Group(); const r = rng(seed); const green = sm(new THREE.Color(0x2f6a3a).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.08).getHex(), { roughness: 0.85, flatShading: true });
  cyl(g, 0.07 * h / 4, 0.13 * h / 4, h * 0.3, sm(0x5a3a22, { roughness: 0.9 }), 0, h * 0.15, 0, 8);
  for (let i = 0; i < 4; i++) { const y = h * (0.18 + i * 0.18), rr = h * (0.27 - i * 0.05), hh = h * 0.33; const c = new THREE.Mesh(new THREE.ConeGeometry(rr, hh, 9), green); c.position.y = y + hh / 2; c.rotation.y = r() * 3; g.add(c); }
  shadowAll(g); return g;
}
export function makeBirch(h, seed) {
  const g = new THREE.Group(); const r = rng(seed);
  const bark = canvasTex(64, 256, (c, w, hh) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, w, hh); for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(30,30,30,0.85)'; c.fillRect(r() * w * 0.6, r() * hh, 6 + r() * 26, 3 + r() * 4); } }, [2, 2]);
  const tr = cyl(g, 0.06 * h / 4, 0.1 * h / 4, h * 0.75, new THREE.MeshStandardMaterial({ map: bark, roughness: 0.8 }), 0, h * 0.37, 0, 10);
  const lm = sm(new THREE.Color(0x6aa83a).offsetHSL(0, 0, (r() - 0.5) * 0.08).getHex(), { flatShading: true, roughness: 0.8 });
  for (let k = 0; k < 6; k++) { const s = h * (0.13 + r() * 0.08); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), lm); b.position.set((r() - 0.5) * h * 0.3, h * (0.62 + r() * 0.3), (r() - 0.5) * h * 0.3); b.scale.y = 1.2; g.add(b); }
  shadowAll(g); return g;
}
export function makeBoletus(s = 1) { // origin at the ground
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.12, 16), sm(0xf2ead6, { roughness: 0.7 })); stem.position.y = 0.06; g.add(stem);
  const capG = new THREE.SphereGeometry(0.09, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); capG.scale(1, 0.62, 1);
  const cap = new THREE.Mesh(capG, sm(0x8a4a22, { roughness: 0.45 })); cap.position.y = 0.11; g.add(cap);
  const under = new THREE.Mesh(new THREE.CircleGeometry(0.088, 24), sm(0xe8d6a0)); under.rotation.x = Math.PI / 2; under.position.y = 0.111; g.add(under);
  g.scale.setScalar(s); shadowAll(g); return g;
}
export function makeFern(seed, s = 1) {
  const g = new THREE.Group(); const r = rng(seed); const m = sm(0x4f8a2e, { roughness: 0.8, side: THREE.DoubleSide });
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(0.07, 0.25, 0, 0.55); leaf.quadraticCurveTo(-0.07, 0.25, 0, 0); const lg = new THREE.ShapeGeometry(leaf, 6);
  for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(lg, m); l.rotation.set(-0.9 - r() * 0.3, (i / 7) * Math.PI * 2 + r() * 0.3, 0, 'YXZ'); l.scale.setScalar(s * (0.8 + r() * 0.4)); g.add(l); }
  return g;
}
// fallen log along x; top of the log at y = LOG.top
export const LOG = { r: 0.245, len: 2.6, top: 0.45 };
export function makeLog() {
  const g = new THREE.Group();
  const bark = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#6a4a2e'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(${30 + r() * 30},${20 + r() * 20},10,0.6)`; c.lineWidth = 2 + r() * 4; c.beginPath(); const y = r() * h; c.moveTo(r() * w, y); c.lineTo(r() * w, y + (r() - 0.5) * 10); c.stroke(); } for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(90,140,60,0.5)'; c.beginPath(); c.arc(r() * w, r() * h * 0.4, 6 + r() * 12, 0, 7); c.fill(); } }, [2, 1]);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(LOG.r, LOG.r * 1.08, LOG.len, 24), new THREE.MeshStandardMaterial({ map: bark, roughness: 0.85 })); trunk.rotation.z = Math.PI / 2; trunk.position.y = LOG.r - 0.04; g.add(trunk);
  const ringT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d8b27a'; c.fillRect(0, 0, w, h); for (let k = 1; k < 12; k++) { c.strokeStyle = 'rgba(120,80,40,0.55)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2 + 4, h / 2, k * 10, 0, 7); c.stroke(); } c.strokeStyle = '#5a3a1e'; c.lineWidth = 14; c.beginPath(); c.arc(w / 2, h / 2, 122, 0, 7); c.stroke(); });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(LOG.r * (s > 0 ? 1.08 : 1.0) - 0.002, 24), new THREE.MeshStandardMaterial({ map: ringT, roughness: 0.8 })); e.position.set(s * (LOG.len / 2 + 0.002), LOG.r - 0.04, 0); e.rotation.y = s * Math.PI / 2; g.add(e); }
  // carved «ПОДПИШИСЬ» on the front of the log (easter egg)
  const carve = canvasTex(1024, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '800 96px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(w, h); c.scale(-1, -1); c.fillStyle = 'rgba(232,200,140,0.95)'; c.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 6); c.strokeStyle = 'rgba(60,35,15,0.9)'; c.lineWidth = 5; c.strokeText('ПОДПИШИСЬ', w / 2, h / 2 + 6); });
  { const pl = new THREE.Mesh(new THREE.CylinderGeometry(LOG.r * (1 + 0.08 * (0.85 / 2.6)) + 0.004, LOG.r * (1 + 0.08 * (0.85 / 2.6)) + 0.004, 0.9, 24, 1, true, -0.55, 1.1), new THREE.MeshStandardMaterial({ map: carve, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    carve.wrapS = THREE.ClampToEdgeWrapping; pl.rotation.z = Math.PI / 2; pl.rotation.x = 0; pl.position.set(-0.75, LOG.r - 0.04, 0); g.add(pl); pl.material.map.center.set(0.5, 0.5); pl.material.map.rotation = Math.PI / 2; pl.material.map.repeat.set(1, 1); g.userData.carve = pl; }
  // branch stubs
  for (const [x, a] of [[0.9, 0.6], [-1.1, -0.8]]) { const b = cyl(g, 0.035, 0.05, 0.3, sm(0x5a3a22), x, LOG.r + 0.12, -0.05, 8); b.rotation.set(-0.4, 0, a); }
  shadowAll(g); return g;
}

// ================= AMBULANCE (x forward, length ~5) =================
export function makeAmbulance() {
  const g = new THREE.Group(); const white = new THREE.MeshPhysicalMaterial({ color: 0xf6f6f2, roughness: 0.35, clearcoat: 0.6 }); const red = sm(0xe02a2a, { roughness: 0.45 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1a2a3a, roughness: 0.1, metalness: 0.2, clearcoat: 1 }); const dark = sm(0x1a1a1e, { roughness: 0.8 });
  box(g, 3.4, 1.5, 2.0, white, -0.8, 1.7, 0, 0.12); // box body (bottom at 0.95, above the tyres)
  box(g, 1.6, 0.85, 1.9, white, 1.6, 1.33, 0, 0.14); // cabin (bottom at 0.905)
  box(g, 0.7, 0.3, 1.86, white, 2.25, 1.07, 0, 0.1); // hood
  box(g, 4.9, 0.42, 1.3, sm(0x2a2a2e, { roughness: 0.8 }), -0.05, 0.7, 0, 0.04); // chassis between the wheels
  const ws = box(g, 0.05, 0.6, 1.66, glass, 2.24, 1.42, 0); ws.rotation.z = -0.45;
  for (const s of [-1, 1]) { box(g, 0.9, 0.5, 0.03, glass, 1.55, 1.42, s * 0.955); box(g, 3.4, 0.22, 0.03, red, -0.8, 1.15, s * 1.012); box(g, 1.6, 0.16, 0.03, red, 1.6, 1.02, s * 0.962); box(g, 0.9, 0.34, 0.03, glass, -1.7, 2.17, s * 1.012); }
  // text + cross on the sides
  const sideT = canvasTex(1024, 320, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#e02a2a'; c.font = '800 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('СКОРАЯ', w * 0.6, h * 0.5);
    c.fillRect(30, h / 2 - 32, 200, 64); c.fillRect(98, h / 2 - 100, 64, 200); });
  for (const s of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.81), new THREE.MeshStandardMaterial({ map: sideT, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); pl.position.set(-0.75, 1.62, s * 1.004); if (s < 0) { pl.rotation.y = Math.PI; } g.add(pl); }
  { const crossT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e02a2a'; c.fillRect(w * 0.38, h * 0.12, w * 0.24, h * 0.76); c.fillRect(w * 0.12, h * 0.38, w * 0.76, h * 0.24); });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshStandardMaterial({ map: crossT, roughness: 0.5 })); top.rotation.x = -Math.PI / 2; top.position.set(-1.1, 2.46, 0); g.add(top); }
  // light bar
  const beacons = [];
  box(g, 0.32, 0.12, 1.5, dark, 1.4, 1.81, 0, 0.04);
  for (const s of [-1, 1]) { const m = new THREE.MeshStandardMaterial({ color: 0x2a6aff, emissive: 0x2a6aff, emissiveIntensity: 0.4, roughness: 0.3 }); const b = box(g, 0.3, 0.16, 0.6, m, 1.4, 1.93, s * 0.42, 0.05); beacons.push(b); }
  for (const s of [-1, 1]) { const m = new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff2020, emissiveIntensity: 0.3 }); const b = box(g, 0.08, 0.12, 0.3, m, -2.54, 2.3, s * 0.7, 0.03); beacons.push(b); }
  // headlights, grille, bumper
  for (const s of [-1, 1]) { const h = cyl(g, 0.11, 0.11, 0.05, sm(0xfff8e0, { emissive: 0xfff0c0, emissiveIntensity: 0.4 }), 2.61, 1.07, s * 0.68, 16); h.rotation.z = Math.PI / 2; }
  box(g, 0.1, 0.25, 1.95, dark, 2.66, 0.78, 0, 0.04); box(g, 0.1, 0.22, 2.0, dark, -2.56, 0.78, 0, 0.04);
  // wheels
  const wheels = []; const tyre = new THREE.TorusGeometry(0.3, 0.13, 12, 24);
  for (const x of [1.75, -1.65]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(x, 0.43, s * 0.86); g.add(w); w.add(new THREE.Mesh(tyre, sm(0x18181a, { roughness: 0.9 }))); const hub = cyl(w, 0.2, 0.2, 0.2, metal(0xc8ccd0, 0.3), 0, 0, 0, 16); hub.rotation.x = Math.PI / 2; wheels.push(w); }
  // rear doors
  for (const s of [-1, 1]) box(g, 0.04, 1.3, 0.94, sm(0xe8e8e4, { roughness: 0.4 }), -2.525, 1.7, s * 0.49, 0.02);
  shadowAll(g); g.userData = { beacons, wheels }; return g;
}

// ================= JEWELRY + FIRST AID =================
export function makeWatch() { // around a forearm (cylinder axis y), r ~ 0.075
  const g = new THREE.Group(); const strap = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.013, 8, 32), sm(0x2a2a2e, { roughness: 0.5 })); strap.rotation.x = Math.PI / 2; strap.scale.set(1, 0.78, 1); g.add(strap);
  const caseM = metal(0xd8dce0, 0.25); const c = cyl(g, 0.034, 0.034, 0.02, caseM, 0, 0, 0.068, 24); c.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#f8f8f4'; x.fillRect(0, 0, w, h); x.strokeStyle = '#111'; x.lineWidth = 8; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 26); x.moveTo(64, 64); x.lineTo(92, 70); x.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; x.fillStyle = '#111'; x.fillRect(64 + Math.cos(a) * 52 - 3, 64 + Math.sin(a) * 52 - 3, 6, 6); } }), roughness: 0.3 }));
  face.position.z = 0.0785; g.add(face); shadowAll(g); return g;
}
export function makeBracelet() {
  const g = new THREE.Group(); const cols = [0xe8302a, 0xffd21f, 0x2f8ae8, 0x3ac86a, 0xff7ad8];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), sm(cols[i % 5], { roughness: 0.3 })); b.position.set(Math.cos(a) * 0.083, 0, Math.sin(a) * 0.083 * 0.8); g.add(b); }
  shadowAll(g); return g;
}
export function makeRing(gem = 0xe8302a) {
  const g = new THREE.Group(); const band = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0065, 8, 20), metal(0xf2c230, 0.2)); g.add(band);
  const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), new THREE.MeshPhysicalMaterial({ color: gem, roughness: 0.05, metalness: 0.1, clearcoat: 1 })); st.position.y = 0.027; g.add(st); shadowAll(g); return g;
}
export function makeTourniquet() { const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 28), sm(0xd82a2a, { roughness: 0.5 })); t.rotation.x = Math.PI / 2; g.add(t);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), sm(0xd82a2a, { roughness: 0.5 })); knot.position.set(0, 0, 0.1); g.add(knot);
  for (const s of [-1, 1]) { const e = cyl(g, 0.014, 0.012, 0.12, sm(0xd82a2a), s * 0.03, -0.05, 0.11, 8); e.rotation.z = s * 0.4; } shadowAll(g); return g; }
export function makeSplint() { // stick along the forearm (local -y) + two bandage wraps
  const g = new THREE.Group(); const st = cyl(g, 0.016, 0.014, 0.17, sm(0x9a6a3a, { roughness: 0.9 }), 0, -0.085, -0.09, 8);
  const wraps = []; for (const y of [-0.03, -0.14]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.045, 20), sm(0xf4f2ea, { roughness: 0.85 })); w.position.set(0, y, -0.022); w.scale.z = 1.1; g.add(w); wraps.push(w); }
  shadowAll(g); g.userData = { stick: st, wraps }; return g;
}
export function makeSling() { // triangular bandana sling: cradle (open half-cylinder) + strap; added to the spine by the story
  const g = new THREE.Group(); const m = sm(0x2a7ae8, { roughness: 0.7, side: THREE.DoubleSide });
  const cradle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 20, 1, true, Math.PI * 0.5, Math.PI), m); g.add(cradle);
  shadowAll(g); g.userData = { cradle, m }; return g;
}
export function makeBackpack(col = 0x3a6a3a) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.75 }); box(g, 0.36, 0.44, 0.2, m, 0, 0, 0, 0.06); box(g, 0.28, 0.18, 0.06, sm(new THREE.Color(col).offsetHSL(0, 0, -0.06).getHex(), { roughness: 0.75 }), 0, -0.08, -0.12, 0.03);
  box(g, 0.32, 0.1, 0.18, sm(0xd8a04a, { roughness: 0.8 }), 0, 0.27, 0.0, 0.04); // rolled mat
  shadowAll(g); return g;
}
