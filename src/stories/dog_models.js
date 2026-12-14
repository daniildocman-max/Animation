// Models for «Спасение от собаки»: bicycle (rotating wheels, cranks, pedals, steering), a plasticine mutt with a full rig
// (jaw, ears, brows, eyes, 4 two-segment legs, tail, collar with a «ПОДПИШИСЬ» tag), doghouse, ball, rock, bike helmet.
import * as THREE from 'three';
import { clamp, lerp, hash, rng, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// cylinder between two points
export function tube(parent, a, b, r, mat, seg = 14) {
  const d = b.clone().sub(a); const L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); parent.add(m); return m;
}

// ================= BICYCLE: local frame x forward, y up, z across (+z = right side when looking forward... camera side) =================
export const BIKE = { R: 0.34, rear: -0.52, front: 0.53, bb: V3(-0.05, 0.3, 0), crank: 0.15, seat: V3(-0.27, 0.84, 0), grip: V3(0.31, 1.0, 0.27), head: V3(0.42, 0.86, 0) };
export function makeBike(col = 0x14b8a6) {
  const B = BIKE; const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const chrome = metal(0xd0d4d8, 0.22), dark = sm(0x1c1c20, { roughness: 0.6 }), rubber = sm(0x18181a, { roughness: 0.9 }), tan = sm(0x6a3e22, { roughness: 0.6 });
  // frame
  const P = { bb: B.bb.clone(), st: V3(-0.235, 0.76, 0), ht: V3(0.425, 0.82, 0), hb: V3(0.455, 0.66, 0), ra: V3(B.rear, B.R, 0) };
  tube(g, P.bb, P.st.clone().add(V3(-0.02, 0.05, 0)), 0.023, paint); // seat tube
  tube(g, P.st, P.ht, 0.022, paint); tube(g, P.bb, P.hb, 0.027, paint); // top + down tube
  tube(g, V3(0.41, 0.9, 0), V3(0.465, 0.62, 0), 0.03, paint); // head tube
  for (const s of [-1, 1]) { tube(g, P.bb.clone().setZ(s * 0.035), P.ra.clone().setZ(s * 0.06), 0.012, paint); tube(g, P.st.clone().setZ(s * 0.02), P.ra.clone().setZ(s * 0.06), 0.011, paint); }
  // decal on the down tube: easter egg
  { const t = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#' + new THREE.Color(col).getHexString(); c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = '800 46px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 2); });
    for (const s of [-1, 1]) { const d = P.hb.clone().sub(P.bb); const pl = new THREE.Mesh(new THREE.PlaneGeometry(d.length() * 0.62, 0.042), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 })); pl.position.copy(P.bb).lerp(P.hb, 0.5).add(V3(0, 0, s * 0.0285)); pl.rotation.set(0, s < 0 ? Math.PI : 0, Math.atan2(d.y, d.x) * s); g.add(pl); } }
  // seat post + saddle
  tube(g, V3(-0.245, 0.75, 0), V3(-0.262, 0.83, 0), 0.014, chrome);
  { const sh = new THREE.Shape(); sh.moveTo(-0.13, -0.075); sh.quadraticCurveTo(-0.15, 0, -0.13, 0.075); sh.quadraticCurveTo(0.0, 0.08, 0.06, 0.03); sh.lineTo(0.14, 0.02); sh.quadraticCurveTo(0.16, 0, 0.14, -0.02); sh.lineTo(0.06, -0.03); sh.quadraticCurveTo(0, -0.08, -0.13, -0.075);
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 4, curveSegments: 16 }); sg.rotateX(Math.PI / 2); const sd = new THREE.Mesh(sg, dark); sd.position.set(B.seat.x, B.seat.y + 0.005, 0); g.add(sd); }
  // steering assembly (rotates around the head tube axis)
  const steer = new THREE.Group(); steer.position.copy(V3(0.44, 0.76, 0)); g.add(steer); const axis = V3(-0.055, 0.28, 0).normalize(); steer.userData.axis = axis;
  const sp = (v) => v.clone().sub(steer.position);
  for (const s of [-1, 1]) tube(steer, sp(V3(0.462, 0.64, s * 0.05)), sp(V3(B.front, B.R, s * 0.05)), 0.014, paint);
  tube(steer, sp(V3(0.45, 0.66, -0.055)), sp(V3(0.45, 0.66, 0.055)), 0.018, paint);
  tube(steer, sp(V3(0.41, 0.9, 0)), sp(V3(0.395, 0.98, 0)), 0.016, chrome); tube(steer, sp(V3(0.395, 0.98, 0)), sp(V3(0.37, 1.0, 0)), 0.016, chrome);
  { const c = new THREE.CatmullRomCurve3([V3(B.grip.x - 0.03, B.grip.y, -B.grip.z), V3(0.36, 1.0, -0.16), V3(0.37, 1.0, 0), V3(0.36, 1.0, 0.16), V3(B.grip.x - 0.03, B.grip.y, B.grip.z)].map(sp)); steer.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.013, 10), chrome)); }
  for (const s of [-1, 1]) { const gp = tube(steer, sp(V3(B.grip.x + 0.035, B.grip.y, s * B.grip.z)), sp(V3(B.grip.x - 0.075, B.grip.y, s * B.grip.z)), 0.02, rubber); gp.geometry = new THREE.CapsuleGeometry(0.02, 0.09, 4, 10); }
  // bell
  { const bl = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal(0xe8c040, 0.25)); bl.position.copy(sp(V3(0.345, 1.02, 0.13))); steer.add(bl); }
  // front light
  { const fl = cyl(steer, 0.03, 0.025, 0.05, dark, ...sp(V3(0.47, 0.82, 0)).toArray(), 14); fl.rotation.z = Math.PI / 2; const lens = cyl(steer, 0.024, 0.024, 0.01, new THREE.MeshStandardMaterial({ color: 0xfffbe0, emissive: 0xfff0c0, emissiveIntensity: 0.6 }), ...sp(V3(0.497, 0.82, 0)).toArray(), 14); lens.rotation.z = Math.PI / 2; }
  // wheels
  const mkWheel = () => { const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(B.R - 0.025, 0.026, 12, 56), rubber); w.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(B.R - 0.052, 0.009, 8, 56), chrome); w.add(rim);
    const hub = cyl(w, 0.022, 0.022, 0.1, chrome, 0, 0, 0, 12); hub.rotation.x = Math.PI / 2;
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; const s = i % 2 ? 1 : -1; tube(w, V3(0, 0, s * 0.035), V3(Math.cos(a) * (B.R - 0.06), Math.sin(a) * (B.R - 0.06), s * 0.006), 0.0028, chrome, 4); }
    // tread blocks so the rotation reads
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.05), rubber); b.position.set(Math.cos(a) * (B.R - 0.001), Math.sin(a) * (B.R - 0.001), 0); b.rotation.z = a; w.add(b); }
    // reflector
    { const rf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.01), sm(0xff8a1a, { emissive: 0x803000, emissiveIntensity: 0.4 })); rf.position.set(0, B.R - 0.12, 0.012); w.add(rf); }
    return w; };
  const rearW = mkWheel(); rearW.position.set(B.rear, B.R, 0); g.add(rearW);
  const frontW = mkWheel(); frontW.position.copy(sp(V3(B.front, B.R, 0))); steer.add(frontW);
  // fenders
  { const fm = sm(0xe8e4dc, { roughness: 0.4 }); for (const [w, par, a0] of [[rearW, g, 0.15], [frontW, steer, 0.35]]) { const f = new THREE.Mesh(new THREE.TorusGeometry(B.R + 0.012, 0.022, 6, 30, Math.PI * 0.62), fm); f.scale.z = 1.6; f.position.copy(w.position); f.rotation.z = a0; par.add(f); } }
  // cranks, chainring, chain, pedals
  const crank = new THREE.Group(); crank.position.copy(B.bb); g.add(crank);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.008, 6, 40), chrome); ring.position.z = 0.06; crank.add(ring);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; tube(crank, V3(0, 0, 0.06), V3(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.06), 0.006, chrome, 6); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; const t = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.006), chrome); t.position.set(Math.cos(a) * 0.096, Math.sin(a) * 0.096, 0.06); t.rotation.z = a; ring.parent.add(t); }
  cyl(crank, 0.02, 0.02, 0.16, chrome, 0, 0, 0, 12).rotation.x = Math.PI / 2;
  const pedals = [];
  for (const s of [1, -1]) { const arm = new THREE.Group(); arm.position.z = s * 0.075; crank.add(arm); arm.rotation.z = s > 0 ? 0 : Math.PI;
    const a = box(arm, 0.03, B.crank + 0.02, 0.016, chrome, 0, -B.crank / 2, 0, 0.007);
    const pd = new THREE.Group(); pd.position.set(0, -B.crank, s * 0.055); arm.add(pd); box(pd, 0.1, 0.022, 0.085, dark, 0, 0, 0, 0.008); for (const z of [-0.045, 0.045]) box(pd, 0.1, 0.03, 0.008, chrome, 0, 0, z);
    pedals.push({ arm, pd, s }); }
  { const ch = sm(0x4a4a50, { roughness: 0.4, metalness: 0.6 }); const top = tube(g, V3(B.bb.x, B.bb.y + 0.096, 0.06), V3(B.rear, B.R + 0.04, 0.06), 0.006, ch, 6); const bot = tube(g, V3(B.bb.x, B.bb.y - 0.096, 0.06), V3(B.rear, B.R - 0.04, 0.06), 0.006, ch, 6); const cog = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 20), chrome); cog.position.set(B.rear, B.R, 0.06); g.add(cog); }
  // kickstand (folded)
  const stand = new THREE.Group(); stand.position.set(-0.12, 0.28, -0.05); g.add(stand); tube(stand, V3(0, 0, 0), V3(-0.27, -0.05, -0.02), 0.009, dark, 6);
  shadowAll(g);
  // pedal angle a: 0 = right pedal (+z) forward-horizontal ... set crank rotation, pedals stay horizontal
  g.userData = { rearW, frontW, steer, crank, pedals, paint,
    setCrank(a) { crank.rotation.z = -a; for (const p of pedals) p.pd.rotation.z = a - (p.arm.rotation.z); },
    setSteer(a) { steer.quaternion.setFromAxisAngle(axis, a); },
    // world position of a pedal centre (s = +1 / -1) at crank angle a (in bike local)
    pedalLocal(a, s) { const ang = -a + (s > 0 ? 0 : Math.PI); return V3(B.bb.x + Math.sin(ang) * B.crank, B.bb.y - Math.cos(ang) * B.crank, s * 0.13); },
  };
  return g;
}

// ================= HELMET (bike helmet, sits on a Char3D head) =================
export function makeHelmet(col = 0xff5a3a) {
  const g = new THREE.Group(); const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.6 }); const dk = sm(0x24242a);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.36, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), m); shell.scale.set(1.0, 0.78, 1.12); g.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.025, 10, 48), dk); rim.rotation.x = Math.PI / 2; rim.scale.set(1.0, 1.12, 1); g.add(rim);
  for (const x of [-0.13, 0, 0.13]) { const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.32, 4, 10), dk); v.position.set(x, 0.275 - Math.abs(x) * 0.25, 0.0); v.rotation.x = Math.PI / 2; v.scale.set(1, 1, 0.5); g.add(v); }
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.37, 24, 8, -0.7, 1.4, Math.PI * 0.42, Math.PI * 0.1), dk); visor.rotation.y = 0; visor.scale.set(1, 1, 1.16); g.add(visor);
  shadowAll(g); return g;
}

// ================= DOG (faces +z, ground y = 0, shoulder ~0.5 m) =================
export function makeDog(o = {}) {
  o = { fur: '#d4893a', cream: '#f4e2c0', dark: '#5a3418', collar: '#e8302a', ...o };
  const fur = sm(o.fur, { roughness: 0.6 }), cream = sm(o.cream, { roughness: 0.6 }), darkM = sm(o.dark, { roughness: 0.6 }), nose = sm(0x1a1414, { roughness: 0.3 });
  const white = sm(0xffffff, { roughness: 0.3 }), black = sm(0x141010, { roughness: 0.25 }), pink = sm(0xe85a6a, { roughness: 0.45 }), mouthM = sm(0x5a1418, { roughness: 0.7 });
  const g = new THREE.Group(); const mesh = (geo, mat, par, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
  const S = (r, ws = 24, hs = 16) => new THREE.SphereGeometry(r, ws, hs);
  // root -> pivot (hip) -> body
  const pivot = new THREE.Group(); pivot.position.set(0, 0.45, -0.2); g.add(pivot);
  const body = new THREE.Group(); pivot.add(body); // body frame origin = rear hip, body extends to +z
  const torso = mesh(new THREE.CapsuleGeometry(0.15, 0.36, 8, 24), fur, body, 0, 0.02, 0.22); torso.rotation.x = Math.PI / 2; torso.scale.set(1, 1, 1.02);
  mesh(S(0.165), fur, body, 0, 0.04, 0.4).scale.set(1, 1.05, 1.0); // chest
  mesh(S(0.13), cream, body, 0, -0.02, 0.47).scale.set(0.9, 1.05, 0.7); // chest patch
  mesh(S(0.15), fur, body, 0, 0.02, 0.0).scale.set(1, 1, 1); // rump
  mesh(S(0.1), cream, body, 0, -0.08, 0.22).scale.set(1.0, 0.6, 2.2); // belly
  // neck + head
  const neck = new THREE.Group(); neck.position.set(0, 0.1, 0.46); body.add(neck);
  mesh(new THREE.CapsuleGeometry(0.095, 0.16, 6, 18), fur, neck, 0, 0.09, 0.04).rotation.x = 0.55;
  const collar = mesh(new THREE.TorusGeometry(0.1, 0.022, 10, 30), sm(o.collar, { roughness: 0.4 }), neck, 0, 0.1, 0.05); collar.rotation.x = Math.PI / 2 + 0.55;
  const tag = new THREE.Group(); tag.position.set(0, 0.02, 0.15); neck.add(tag); // tag hangs under the chin, facing forward
  { const ring = mesh(new THREE.TorusGeometry(0.012, 0.004, 6, 12), metal(0xd8b04a, 0.3), tag, 0, 0.012, 0);
    const tt = canvasTex(512, 220, (c, w, h) => { c.fillStyle = '#f2c94a'; c.beginPath(); c.roundRect(0, 0, w, h, 100); c.fill(); c.strokeStyle = '#a8801a'; c.lineWidth = 14; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 92); c.stroke(); c.fillStyle = '#3a2a10'; c.font = '800 62px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 4); });
    const sh = new THREE.Shape(); const W2 = 0.065, H2 = 0.028; sh.moveTo(-W2 + H2, -H2); sh.lineTo(W2 - H2, -H2); sh.absarc(W2 - H2, 0, H2, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(-W2 + H2, H2); sh.absarc(-W2 + H2, 0, H2, Math.PI / 2, Math.PI * 1.5, false);
    const tg = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }); const uv = tg.attributes.uv, p = tg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W2) / (2 * W2), (p.getY(i) + H2) / (2 * H2));
    const plate = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: tt, roughness: 0.3, metalness: 0.35 })); plate.position.set(0, -0.03, 0); tag.add(plate); }
  const head = new THREE.Group(); head.position.set(0, 0.2, 0.1); neck.add(head);
  mesh(S(0.13, 32, 20), fur, head, 0, 0.03, 0).scale.set(1.05, 0.95, 1.0); // skull
  for (const s of [-1, 1]) mesh(S(0.07), fur, head, s * 0.075, -0.01, 0.05).scale.set(1, 0.9, 1); // cheeks
  const snout = mesh(new THREE.CapsuleGeometry(0.062, 0.08, 6, 18), cream, head, 0, -0.025, 0.14); snout.rotation.x = Math.PI / 2; snout.scale.set(1.15, 1, 0.8);
  mesh(S(0.034), nose, head, 0, 0.0, 0.215).scale.set(1.3, 0.9, 0.9);
  mesh(S(0.012), white, head, -0.012, 0.016, 0.238); // nose shine
  // mouth: dark inside, upper teeth, lower jaw with tongue + teeth
  const mouth = mesh(new THREE.CapsuleGeometry(0.045, 0.07, 4, 12), mouthM, head, 0, -0.06, 0.12); mouth.rotation.x = Math.PI / 2; mouth.scale.set(1.05, 0.5, 0.9);
  const teethU = new THREE.Group(); teethU.position.set(0, -0.068, 0.12); head.add(teethU);
  for (const [x, z, l] of [[-0.05, 0.035, 0.035], [0.05, 0.035, 0.035], [-0.03, 0.065, 0.02], [0, 0.07, 0.02], [0.03, 0.065, 0.02], [-0.055, -0.01, 0.018], [0.055, -0.01, 0.018]]) { const tth = mesh(new THREE.ConeGeometry(0.009, l, 8), white, teethU, x, -l / 2, z); tth.rotation.x = Math.PI; }
  const jaw = new THREE.Group(); jaw.position.set(0, -0.06, 0.06); head.add(jaw);
  { const lj = mesh(new THREE.CapsuleGeometry(0.048, 0.08, 6, 16), cream, jaw, 0, -0.02, 0.075); lj.rotation.x = Math.PI / 2; lj.scale.set(1.05, 0.62, 0.85);
    const tongue = mesh(new THREE.CapsuleGeometry(0.03, 0.06, 4, 12), pink, jaw, 0, 0.008, 0.08); tongue.rotation.x = Math.PI / 2; tongue.scale.set(1.15, 0.35, 1);
    for (const [x, z, l] of [[-0.045, 0.1, 0.03], [0.045, 0.1, 0.03], [-0.02, 0.125, 0.016], [0.02, 0.125, 0.016]]) mesh(new THREE.ConeGeometry(0.008, l, 8), white, jaw, x, 0.012 + l / 2, z); }
  const tongueOut = mesh(new THREE.CapsuleGeometry(0.028, 0.07, 4, 12), pink, jaw, 0.025, -0.045, 0.15); tongueOut.rotation.x = Math.PI / 2 + 0.9; tongueOut.scale.set(1.2, 0.35, 1); tongueOut.visible = false;
  // eyes
  const eyes = [], pupils = [], lids = [];
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.06, 0.055, 0.105); head.add(e); mesh(S(0.034, 20, 14), white, e).scale.set(1, 1.1, 0.75);
    const pu = mesh(S(0.02, 16, 12), black, e, 0, -0.002, 0.02); pu.scale.set(1, 1.1, 0.6); mesh(S(0.007, 8, 6), white, pu, -0.006, 0.008, 0.015);
    const lid = mesh(new THREE.SphereGeometry(0.037, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), fur, e); lid.scale.set(1, 1.1, 0.8); lid.rotation.x = -1.4;
    eyes.push(e); pupils.push(pu); lids.push(lid); }
  const brows = []; for (const s of [-1, 1]) { const b = new THREE.Group(); b.position.set(s * 0.06, 0.105, 0.105); head.add(b); const bm = mesh(new THREE.CapsuleGeometry(0.011, 0.045, 4, 8), darkM, b); bm.rotation.z = Math.PI / 2; brows.push(b); }
  // ears (floppy, hinged at the top of the skull)
  const ears = []; for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.1, 0.12, -0.01); head.add(e);
    const eg = new THREE.SphereGeometry(0.07, 18, 12); eg.scale(0.35, 1.0, 0.75); eg.translate(0, -0.05, 0); const em = mesh(eg, darkM, e); em.rotation.z = s * 0.15; ears.push(e); }
  // legs
  const legs = []; // order: FL, FR, RL, RR  (front at z = 0.42, rear at z = 0)
  for (const [x, z, front] of [[0.085, 0.42, 1], [-0.085, 0.42, 1], [0.085, 0.0, 0], [-0.085, 0.0, 0]]) {
    const up = new THREE.Group(); up.position.set(x, -0.03, z); body.add(up);
    const ug = new THREE.CapsuleGeometry(front ? 0.048 : 0.062, 0.16, 6, 16); ug.translate(0, -0.1, 0); mesh(ug, fur, up);
    const low = new THREE.Group(); low.position.y = -0.2; up.add(low);
    const lg = new THREE.CapsuleGeometry(0.038, 0.13, 6, 14); lg.translate(0, -0.085, 0); mesh(lg, front ? cream : fur, low);
    const paw = mesh(S(0.048, 18, 12), cream, low, 0, -0.18, 0.025); paw.scale.set(1, 0.55, 1.35);
    legs.push({ up, low, paw, front });
  }
  // tail: 4 segments
  const tail = []; { let par = body; let pos = V3(0, 0.08, -0.13); for (let i = 0; i < 4; i++) { const s = new THREE.Group(); s.position.copy(pos); par.add(s); const tg = new THREE.CapsuleGeometry(0.034 - i * 0.005, 0.07, 4, 10); tg.translate(0, 0.05, 0); mesh(tg, i === 3 ? cream : fur, s); tail.push(s); par = s; pos = V3(0, 0.1, 0); } }
  shadowAll(g);
  const D = { group: g, pivot, body, neck, head, jaw, ears, eyes, pupils, lids, brows, legs, tail, teethU, tongueOut, tag, mats: [fur, cream, darkM] };
  // pose: { gait: phase, amp, run (0 trot .. 1 gallop), sit, lie, crouch, bodyPitch, head: [pitch, yaw, tilt], jaw, ears (-1 down .. 1 up), brow ('angry'|'worried'|'up'|null), tailWag, tailUp, blink, look: [x, y] }
  D.pose = (p = {}) => {
    const d = { gait: 0, amp: 0, run: 0, sit: 0, lie: 0, crouch: 0, bodyPitch: 0, head: [0, 0, 0], jaw: 0, ears: 0, brow: null, tailWag: 0, tailUp: 0.4, blink: 0, look: [0, 0], tongue: false, ...p };
    const ph = d.gait, A = d.amp;
    // body height + pitch
    const bob = A * (0.02 + d.run * 0.03) * Math.sin(ph * 2);
    const pitchRun = A * d.run * 0.12 * Math.sin(ph);
    const sitP = d.sit * -0.75, lieP = 0;
    pivot.position.y = lerp(lerp(0.45 - d.crouch * 0.1 + bob, 0.2, d.sit), 0.17, d.lie);
    body.rotation.x = d.bodyPitch + pitchRun + sitP * (1 - d.lie) + d.crouch * 0.12;
    // legs
    legs.forEach((L, i) => {
      const front = L.front; const side = i % 2; const off = (front ? 0 : Math.PI * (0.6 + d.run * 0.35)) + (side ? (d.run > 0.5 ? 0.35 : Math.PI) : 0);
      const s = Math.sin(ph + off), c = Math.cos(ph + off);
      let ua = s * A * (front ? 0.55 : 0.5) * (1 + d.run * 0.4), la = front ? -Math.max(0, c) * A * 0.9 : Math.max(0, -c) * A * 0.8;
      // keep standing legs vertical against body pitch
      ua += body.rotation.x;
      if (front) { ua += d.crouch * 0.4; la += -d.crouch * 0.6; }
      else { ua += d.crouch * 0.2; la += d.crouch * 0.5; }
      // sit: rear legs fold under the body, front legs straight & vertical
      if (!front) { ua = lerp(ua, -1.15 - body.rotation.x * 0 + 0.0, d.sit); la = lerp(la, 2.0, d.sit); }
      // lie: everything tucked / forward
      if (front) { ua = lerp(ua, 1.45, d.lie); la = lerp(la, 0.05, d.lie); } else { ua = lerp(ua, -1.2, d.lie); la = lerp(la, 2.1, d.lie); }
      L.up.rotation.set(-ua, 0, 0); L.low.rotation.set(-la, 0, 0);
      L.paw.rotation.x = ua + la + 0; // keep paw roughly flat
    });
    // head / neck
    neck.rotation.set(-body.rotation.x * 0.7 + d.head[0] * 0.4, 0, 0);
    head.rotation.set(d.head[0] * 0.6, d.head[1], d.head[2], 'YXZ');
    jaw.rotation.x = d.jaw * 0.75; tongueOut.visible = !!d.tongue;
    ears.forEach((e, i) => { const s = i === 0 ? -1 : 1; e.rotation.set(-0.2 - d.ears * 0.25, 0, s * (0.35 + d.ears * -0.45) + Math.sin(ph * 2) * A * 0.15 * s); });
    // eyes / brows
    pupils.forEach((pu) => { pu.position.x = d.look[0] * 0.01; pu.position.y = -0.002 + d.look[1] * 0.01; });
    lids.forEach((l) => { l.rotation.x = lerp(-1.4, -0.15, d.blink); l.visible = d.blink > 0.02; });
    brows.forEach((b, i) => { const s = i === 0 ? -1 : 1; b.position.y = 0.105; b.rotation.z = 0;
      if (d.brow === 'angry') { b.rotation.z = s * -0.5; b.position.y = 0.095; } else if (d.brow === 'worried') { b.rotation.z = s * 0.45; b.position.y = 0.11; } else if (d.brow === 'up') { b.position.y = 0.125; } });
    // tail
    tail.forEach((s, i) => { s.rotation.set(i === 0 ? -(d.tailUp * 1.2) - 0.6 + body.rotation.x * -0.2 : -0.18 * (d.tailUp - 0.3), Math.sin(d.tailWag + i * 0.7) * (d.tailWag ? 0.35 : 0) * (i ? 1 : 0.5), 0); });
  };
  D.pose({});
  return D;
}

// ================= DOGHOUSE =================
export function makeDoghouse() {
  const g = new THREE.Group(); const W = 1.0, D = 1.1, H = 0.85;
  const wallT = canvasTex(512, 512, (c, w, h) => { const r = rng(5); c.fillStyle = '#c87a3a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 64) { c.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; c.fillRect(0, y, w, 64); c.fillStyle = 'rgba(60,30,10,0.45)'; c.fillRect(0, y + 60, w, 5); } for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(90,45,15,0.3)'; c.lineWidth = 2; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + 30 + r() * 60, y + (r() - 0.5) * 4); c.stroke(); } });
  const wm = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.8 }); const roofM = sm(0x9a2f24, { roughness: 0.7 }); const dark = sm(0x1a120c, { roughness: 1 });
  // front wall with an arched hole (shape)
  const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H); sh.lineTo(0, H + 0.42); sh.lineTo(-W / 2, H); sh.closePath();
  const hole = new THREE.Path(); hole.moveTo(-0.25, 0.04); hole.lineTo(0.25, 0.04); hole.lineTo(0.25, 0.45); hole.absarc(0, 0.45, 0.25, 0, Math.PI, false); hole.lineTo(-0.25, 0.04); sh.holes.push(hole);
  const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }); const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.0, uv.getY(i) / 1.0);
  const front = new THREE.Mesh(fg, wm); front.position.z = D / 2 - 0.05; g.add(front);
  const back = new THREE.Mesh(new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(0, H + 0.42); s.lineTo(-W / 2, H); s.closePath(); return s; })(), { depth: 0.05, bevelEnabled: false }), wm); back.position.z = -D / 2; g.add(back);
  for (const s of [-1, 1]) box(g, 0.05, H, D, wm, s * (W / 2 - 0.025), H / 2, 0);
  box(g, W - 0.1, 0.04, D - 0.1, dark, 0, 0.03, 0); box(g, W - 0.12, H, 0.02, dark, 0, H / 2, -D / 2 + 0.06);
  // roof
  const rl = Math.hypot(W / 2 + 0.12, 0.48);
  for (const s of [-1, 1]) { const r = box(g, rl, 0.06, D + 0.2, roofM, s * (W / 4 + 0.02), H + 0.22, 0, 0.02); r.rotation.z = -s * Math.atan2(0.48, W / 2 + 0.12); }
  // name plate
  const pT = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#f4ead0'; c.beginPath(); c.roundRect(0, 0, w, h, 18); c.fill(); c.fillStyle = '#3a2410'; c.font = '800 60px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ШАРИК', w / 2, h / 2 + 3); });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), new THREE.MeshStandardMaterial({ map: pT, roughness: 0.7 })); pl.position.set(0, H + 0.1, D / 2 + 0.006); g.add(pl);
  // bowl
  const bowl = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.07, 24, 1, true), sm(0x2f6ad0, { side: THREE.DoubleSide })); b.position.y = 0.035; bowl.add(b); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 24), sm(0x8a5a2a)); f.position.y = 0.045; bowl.add(f); }
  bowl.position.set(0.7, 0, D / 2 + 0.15); g.add(bowl);
  shadowAll(g); return g;
}

export function makeBall(r = 0.11) {
  const t = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#e8302a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(0, h * 0.42, w, h * 0.16); c.fillStyle = '#ffd21f'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(i * 64 + 32, h * 0.2, 12, 0, 7); c.fill(); c.beginPath(); c.arc(i * 64, h * 0.8, 12, 0, 7); c.fill(); } });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 })); m.castShadow = true; return m;
}
export function makeRock(seed = 3, s = 1) {
  const geo = new THREE.IcosahedronGeometry(0.16 * s, 2); const p = geo.attributes.position; const r = rng(seed);
  for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const k = 1 + (hash(Math.floor(v.x * 40) + Math.floor(v.y * 40) * 7 + Math.floor(v.z * 40) * 13 + seed) - 0.5) * 0.28; v.multiplyScalar(k); v.y *= 0.7; p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, sm(0x8a8478, { roughness: 0.9 })); m.castShadow = true; m.receiveShadow = true; return m;
}
