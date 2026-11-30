import * as THREE from 'three';
import { outlined, line2d, ellipseShape, roundRectShape, polyShape, smoothShape, strokeGeom, lerp, clamp, hash, flat } from './lib.js';

const zAt = (o, z) => { o.position.z = z; return o; };
const V = (x, y) => new THREE.Vector2(x, y);
const LW = 0.038;          // outline width
const LIMB = 0.058;        // stick limb width
const UNIT = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const DISC = new THREE.CircleGeometry(0.5, 20);

function ik2(sx, sy, tx, ty, l1, l2, bend) {
  let dx = tx - sx, dy = ty - sy; let d = Math.hypot(dx, dy);
  const maxd = (l1 + l2) * 0.999; if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; }
  d = Math.max(d, Math.abs(l1 - l2) + 1e-3);
  const a = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const ang = a + bend * Math.acos(cosA);
  const jx = sx + Math.cos(ang) * l1, jy = sy + Math.sin(ang) * l1;
  return [jx, jy, sx + dx, sy + dy];
}

class Limb {
  constructor(parent, mat, w, z) {
    this.a = new THREE.Mesh(UNIT, mat); this.b = new THREE.Mesh(UNIT, mat);
    this.j0 = new THREE.Mesh(DISC, mat); this.j1 = new THREE.Mesh(DISC, mat);
    for (const m of [this.a, this.b, this.j0, this.j1]) { m.position.z = z; parent.add(m); }
    this.j0.scale.setScalar(w); this.j1.scale.setScalar(w); this.w = w;
  }
  set(p0, p1, p2) {
    place(this.a, p0, p1, this.w); place(this.b, p1, p2, this.w);
    this.j0.position.x = p0[0]; this.j0.position.y = p0[1];
    this.j1.position.x = p1[0]; this.j1.position.y = p1[1];
  }
  set visible(v) { this.a.visible = this.b.visible = this.j0.visible = this.j1.visible = v; }
}
function place(m, p, q, w) {
  const dx = q[0] - p[0], dy = q[1] - p[1];
  m.position.x = p[0]; m.position.y = p[1];
  m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  m.scale.set(w, Math.hypot(dx, dy) || 1e-4, 1);
}

// color helpers
const C = (c) => new THREE.Color(c);

export const DEFAULT_POSE = () => ({
  root: [0, 0], hip: [0, 0.5], lean: 0, headTilt: 0, look: [0, 0],
  feet: [[-0.13, 0], [0.13, 0]], hands: [[-0.42, 0.62], [0.42, 0.62]],
  handRot: [0, 0], sq: 1, kneeBend: [-1, 1], elbowBend: [-1, 1],
  rot: 0, // whole-body rotation around feet (for falling over)
  footRot: [0, 0],
});

export class Char {
  constructor(def) {
    this.def = def;
    this.group = new THREE.Group();          // world placement
    this.body = new THREE.Group();           // full-body rotation (falls)
    this.group.add(this.body);
    this.mats = {};
    const m = (name, color, ghostColor) => {
      const mat = new THREE.MeshBasicMaterial({ color }); mat.toneMapped = false;
      mat.userData.base = C(color);
      this.mats[name] = mat; return mat;
    };
    const line = m('line', 0x161616);
    const skin = m('skin', 0xfafafa);
    const skinShade = m('skinShade', 0xd9dbe3);
    const shirt = m('shirt', def.shirt);
    const shirtLight = m('shirtLight', new THREE.Color(def.shirt).lerp(C(0xffffff), 0.35).getHex());
    const shirtDark = m('shirtDark', new THREE.Color(def.shirt).lerp(C(0x000000), 0.25).getHex());
    const shoeHi = m('shoeHi', 0x3a3a3a);
    this.lineMat = line;
    const out = (shape, mat, z, parent, lw = LW, res) => { const o = outlined(shape, mat, lw, { lineMat: line, res }); o.position.z = z; parent.add(o); return o; };
    this.out = out;

    // ---- legs + shoes (in body space) ----
    this.legs = [new Limb(this.body, line, LIMB, 0.0), new Limb(this.body, line, LIMB, 0.0)];
    this.shoes = [0, 1].map((i) => {
      const g = new THREE.Group(); this.body.add(g);
      const s = out(ellipseShape(0.15, 0.085), line, 0.01, g, 0.0);
      const hi = new THREE.Mesh(new THREE.ShapeGeometry(ellipseShape(0.06, 0.022)), shoeHi);
      hi.position.set(i ? 0.04 : -0.04, 0.035, 0.012); g.add(hi);
      return g;
    });

    // ---- torso ----
    this.torso = new THREE.Group(); this.body.add(this.torso);
    const tShape = smoothShape([[0, -0.07], [0.19, -0.04], [0.235, 0.12], [0.21, 0.34], [0.17, 0.5], [0, 0.54], [-0.17, 0.5], [-0.21, 0.34], [-0.235, 0.12], [-0.19, -0.04]]);
    out(tShape, shirt, 0.02, this.torso, LW, 90);
    // highlight / shade
    const hl = new THREE.Mesh(new THREE.ShapeGeometry(smoothShape([[-0.15, 0.05], [-0.12, 0.35], [-0.09, 0.4], [-0.1, 0.1]])), shirtLight);
    hl.position.z = 0.021; this.torso.add(hl);
    const sh = new THREE.Mesh(new THREE.ShapeGeometry(smoothShape([[0.2, 0.0], [0.215, 0.2], [0.19, 0.38], [0.15, 0.2], [0.12, -0.03]])), shirtDark);
    sh.position.z = 0.021; this.torso.add(sh);
    if (def.style === 'shirt') {
      // collar
      out(polyShape([[-0.08, 0.53], [0, 0.46], [-0.02, 0.535]]), shirtLight, 0.025, this.torso, 0.022);
      out(polyShape([[0.08, 0.53], [0, 0.46], [0.02, 0.535]]), shirtLight, 0.025, this.torso, 0.022);
      // pocket
      out(roundRectShape(0.1, 0.09, 0.015, 0.09, 0.34), shirt, 0.025, this.torso, 0.022);
      this.torso.add(zAt(line2d([[0.04, 0.37], [0.14, 0.37]], 0.018, line), 0.03));
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(DISC, line); b.scale.setScalar(0.028); b.position.set(-0.01, 0.36 - i * 0.13, 0.03); this.torso.add(b); }
    } else if (def.style === 'hoodie') {
      out(roundRectShape(0.2, 0.12, 0.04, 0, 0.17), shirtDark, 0.025, this.torso, 0.022);
      this.torso.add(zAt(line2d([[-0.05, 0.5], [-0.06, 0.38]], 0.016, line), 0.03));
      this.torso.add(zAt(line2d([[0.05, 0.5], [0.06, 0.38]], 0.016, line), 0.03));
      const belt = new THREE.Mesh(new THREE.ShapeGeometry(roundRectShape(0.46, 0.05, 0.01, 0, 0.04)), line); belt.position.z = 0.03; this.torso.add(belt);
    }
    // sleeves
    this.sleeves = [-1, 1].map((s) => { const g = out(roundRectShape(0.12, 0.11, 0.025), shirt, 0.06, this.torso, 0.03); g.position.set(s * 0.215, 0.44, 0.06); return g; });

    // ---- arms (in body space, drawn over torso, under sleeves) ----
    this.arms = [new Limb(this.body, line, LIMB * 0.92, 0.05), new Limb(this.body, line, LIMB * 0.92, 0.05)];
    this.hands = [0, 1].map(() => { const g = new THREE.Group(); this.body.add(g); g.position.z = 0.065; const d = new THREE.Mesh(DISC, line); d.scale.setScalar(0.14); g.add(d); return g; });

    // ---- head ----
    this.head = new THREE.Group(); this.torso.add(this.head); this.head.position.set(0, 0.8, 0.08);
    const R = 0.335;
    const hb = out(ellipseShape(R, R * 0.97), skinShade, 0, this.head, LW, 90);
    const hw = new THREE.Mesh(new THREE.ShapeGeometry(ellipseShape(R * 0.93, R * 0.9), 40), skin); hw.position.set(-0.025, 0.03, 0.001); this.head.add(hw);
    this.face = new THREE.Group(); this.head.add(this.face); this.face.position.z = 0.01;
    this.buildFace(line, skin);
    this.buildHat(def, out, line);

    // ghost bits
    this.tail = null; this.halo = null;
    if (def.ghost) this.makeGhost();
    this.soot = 0; this.time = 0; this.tint = new THREE.Color(1, 1, 1);
  }

  buildFace(line, skin) {
    const f = this.face; const L = (pts, w = 0.026) => line2d(pts, w, line);
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.position.set(s * 0.105, 0.03, 0); f.add(g);
      const dot = new THREE.Mesh(new THREE.ShapeGeometry(ellipseShape(0.034, 0.048)), line); g.add(dot);
      const shine = new THREE.Mesh(DISC, flat(0xffffff)); shine.scale.setScalar(0.018); shine.position.set(0.01, 0.018, 0.001); g.add(shine);
      // lid cover (skin) + lid line
      const lid = new THREE.Group(); g.add(lid);
      const cover = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.12).translate(0, 0.06, 0), skin); cover.position.z = 0.002; lid.add(cover);
      const ll = L([[-0.05, 0], [0.05, 0]], 0.024); ll.position.z = 0.003; lid.add(ll);
      // happy arc
      const happy = L([[-0.045, -0.01], [-0.025, 0.02], [0, 0.03], [0.025, 0.02], [0.045, -0.01]], 0.026); g.add(happy);
      // wide eye
      const wide = new THREE.Group(); g.add(wide);
      const wo = outlined(ellipseShape(0.06, 0.07), 0xffffff, 0.022, { lineMat: line }); wide.add(wo);
      const wp = new THREE.Mesh(DISC, line); wp.scale.setScalar(0.05); wp.position.z = 0.004; wide.add(wp);
      // X eye
      const xg = new THREE.Group(); xg.add(L([[-0.04, -0.04], [0.04, 0.04]])); xg.add(L([[-0.04, 0.04], [0.04, -0.04]])); g.add(xg);
      // brow
      const brow = L([[-0.05, 0], [0.05, 0]], 0.03); brow.position.set(0, 0.095, 0.004); g.add(brow);
      return { g, dot, shine, lid, cover, ll, happy, wide, wp, xg, brow, s };
    });
    // mouths
    this.mouths = {};
    const M = this.mouths; const mg = new THREE.Group(); mg.position.set(0, -0.14, 0.004); f.add(mg); this.mouthG = mg;
    M.flat = L([[-0.045, 0], [0.045, 0]], 0.024);
    M.smile = L([[-0.07, 0.02], [-0.035, -0.015], [0, -0.025], [0.035, -0.015], [0.07, 0.02]], 0.026);
    M.frown = L([[-0.06, -0.025], [-0.03, 0.005], [0, 0.013], [0.03, 0.005], [0.06, -0.025]], 0.026);
    M.wavy = L([[-0.07, 0], [-0.045, 0.018], [-0.02, 0], [0.005, -0.018], [0.03, 0], [0.055, 0.018], [0.07, 0.005]], 0.022);
    { const g = new THREE.Group(); g.add(outlined(roundRectShape(0.13, 0.065, 0.015), 0xffffff, 0.022, { lineMat: line })); const a = L([[-0.065, 0], [0.065, 0]], 0.014); a.position.z = 0.004; g.add(a); for (const x of [-0.03, 0.02]) { const b = L([[x, -0.03], [x, 0.03]], 0.012); b.position.z = 0.004; g.add(b); } M.teeth = g; }
    { const g = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(-0.08, 0.02); s.lineTo(0.08, 0.02); s.quadraticCurveTo(0.075, -0.09, 0, -0.09); s.quadraticCurveTo(-0.075, -0.09, -0.08, 0.02); g.add(outlined(s, 0x5a1a1a, 0.022, { lineMat: line })); const tt = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.03), flat(0xffffff)); tt.position.set(0, 0.0, 0.003); g.add(tt); const tg = new THREE.Mesh(new THREE.ShapeGeometry(ellipseShape(0.04, 0.022)), flat(0xe0707a)); tg.position.set(0.01, -0.065, 0.003); g.add(tg); M.grin = g; }
    { const g = new THREE.Group(); g.add(outlined(ellipseShape(0.04, 0.055), 0x5a1a1a, 0.022, { lineMat: line })); M.O = g; }
    { const g = new THREE.Group(); g.add(outlined(ellipseShape(0.022, 0.028), 0x5a1a1a, 0.018, { lineMat: line })); M.o = g; }
    for (const k in M) mg.add(M[k]);
    // blush
    this.blush = [-1, 1].map((s) => { const b = new THREE.Mesh(new THREE.ShapeGeometry(ellipseShape(0.05, 0.028)), new THREE.MeshBasicMaterial({ color: 0xff8c9a, transparent: true, opacity: 0 })); b.position.set(s * 0.17, -0.07, 0.001); f.add(b); return b; });
    // sweat drop
    const ds = new THREE.Shape(); ds.moveTo(0, 0.06); ds.quadraticCurveTo(0.035, 0.0, 0.03, -0.02); ds.absarc(0, -0.02, 0.03, 0, Math.PI, true); ds.quadraticCurveTo(-0.035, 0.0, 0, 0.06);
    this.sweat = outlined(ds, 0x8fd3ff, 0.018, { lineMat: line }); this.sweat.position.set(0.25, 0.14, 0.01); this.head.add(this.sweat);
    this.tears = [-1, 1].map((sg) => { const tr = outlined(ds, 0x8fd3ff, 0.016, { lineMat: line }); tr.scale.setScalar(0.7); tr.position.set(sg * 0.12, -0.05, 0.02); this.face.add(tr); tr.userData.s = sg; return tr; });
    // red face tint (strain)
    this.redFace = new THREE.Mesh(new THREE.ShapeGeometry(ellipseShape(0.3, 0.28), 40), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0 }));
    this.redFace.position.set(-0.02, 0.0, 0.0015); this.head.add(this.redFace);
  }

  buildHat(def, out, line) {
    const h = new THREE.Group(); this.head.add(h); h.position.z = 0.05; this.hat = h;
    if (def.hat === 'cap') {
      const red = def.capColor || 0xd8262a;
      // brim (behind dome, sticking left)
      out(smoothShape([[-0.46, 0.17], [-0.3, 0.13], [0, 0.15], [0.3, 0.17], [0.34, 0.21], [0, 0.22], [-0.42, 0.22]]), red, 0.0, h, 0.034);
      const dome = new THREE.Shape(); dome.moveTo(-0.33, 0.19); dome.bezierCurveTo(-0.33, 0.52, 0.33, 0.52, 0.33, 0.19); dome.lineTo(-0.33, 0.19);
      out(dome, red, 0.01, h, LW);
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.08; const yt = 0.19 + 0.24 * Math.sqrt(Math.max(0, 1 - (x / 0.34) ** 2)) - 0.03;
        const s = line2d([[x * 0.95, 0.21], [x * 0.85, yt]], 0.016, flat(0xffffff)); s.position.z = 0.014; h.add(s);
      }
      const btn = out(ellipseShape(0.04, 0.025), red, 0.02, h, 0.022); btn.position.y = 0.43;
    } else if (def.hat === 'ranger') {
      const brown = 0x8b4f2a;
      out(smoothShape([[-0.52, 0.2], [-0.3, 0.16], [0, 0.15], [0.3, 0.16], [0.52, 0.2], [0.35, 0.26], [0, 0.27], [-0.35, 0.26]]), brown, 0.0, h, 0.034);
      out(polyShape([[-0.22, 0.24], [-0.24, 0.5], [-0.12, 0.56], [0, 0.5], [0.12, 0.56], [0.24, 0.5], [0.22, 0.24]]), brown, 0.01, h, LW);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.05), flat(0x5b3018)); band.position.set(0, 0.27, 0.014); h.add(band);
      const badge = out(ellipseShape(0.045, 0.045), 0xf3b51f, 0.02, h, 0.022); badge.position.set(0, 0.38, 0);
    } else if (def.hat === 'hair') {
      const brown = 0x8a4b22;
      out(smoothShape([[-0.36, -0.02], [-0.37, 0.18], [-0.25, 0.37], [0, 0.42], [0.25, 0.37], [0.37, 0.18], [0.36, -0.02], [0.3, 0.1], [0.26, 0.06], [0.2, 0.14], [0.08, 0.12], [0.02, 0.16], [-0.1, 0.11], [-0.2, 0.15], [-0.28, 0.06]]), brown, 0.0, h, LW, 120);
    }
  }

  makeGhost() {
    for (const l of this.legs) l.visible = false;
    for (const s of this.shoes) s.visible = false;
    for (const k in this.mats) if (k !== 'line') this.mats[k].userData.base.lerp(C(0xe8f3ff), 0.62);
    this.mats.line.userData.base.set(0x2c3e5a);
    // tail
    const ts = smoothShape([[-0.2, 0.05], [0.2, 0.05], [0.22, -0.2], [0.14, -0.38], [0.18, -0.55], [0.05, -0.48], [-0.04, -0.62], [-0.1, -0.45], [-0.2, -0.36], [-0.22, -0.15]]);
    this.tail = this.out(ts, this.mats.shirt, 0.015, this.torso, LW, 100);
    // halo
    const hg = new THREE.Group(); hg.position.set(0, 0.62, -0.02); this.head.add(hg);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.215, 48), flat(0xffd34a)); ring.scale.y = 0.32; hg.add(ring);
    const ringL = new THREE.Mesh(new THREE.RingGeometry(0.215, 0.235, 48), this.mats.line); ringL.scale.y = 0.32; hg.add(ringL);
    const ringL2 = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.17, 48), this.mats.line); ringL2.scale.y = 0.32; hg.add(ringL2);
    this.halo = hg;
  }

  setSoot(k) { this.soot = k; }
  setTint(c) { this.tint.copy(c); }
  updateColors() {
    const dark = C(0x2a2522);
    for (const n in this.mats) {
      const m = this.mats[n]; m.color.copy(m.userData.base);
      if (n !== 'line' && this.soot > 0) m.color.lerp(dark, this.soot * (n.startsWith('skin') ? 0.85 : 0.7));
      if (n !== 'line') m.color.multiply(this.tint);
    }
  }

  // pose: see DEFAULT_POSE; face: {eyes, lid, look, brow, browY, mouth, blush, sweat, red, blink}
  apply(t, pose, face = {}) {
    const p = { ...DEFAULT_POSE(), ...pose };
    const ph = hash(this.def.seed || 1) * 10;
    // breathing
    const br = Math.sin((t + ph) * Math.PI * 2 / 3.2);
    const breath = face.breath === undefined ? 1 : face.breath;
    this.group.position.x; // world handled outside
    this.body.position.set(p.root[0], p.root[1], 0);
    this.body.rotation.z = p.rot;
    // torso
    const hip = p.hip; const lean = p.lean;
    this.torso.position.set(hip[0], hip[1] + br * 0.006 * breath, 0.0);
    this.torso.rotation.z = lean;
    const sq = p.sq;
    this.torso.scale.set(1 / Math.sqrt(sq) * (1 + br * 0.008 * breath), sq * (1 + br * 0.012 * breath), 1);
    this.head.rotation.z = p.headTilt + Math.sin((t + ph) * 1.3) * 0.015 * breath;
    this.head.position.y = 0.8 + br * 0.006 * breath;
    // compute torso-local -> body
    this.torso.updateMatrix();
    const tl = (x, y) => { const v = new THREE.Vector3(x, y, 0).applyMatrix4(this.torso.matrix); return [v.x, v.y]; };
    // legs
    for (let i = 0; i < 2; i++) {
      const hp = tl(i ? 0.1 : -0.1, 0.0);
      const f = p.feet[i];
      const [jx, jy, ex, ey] = ik2(hp[0], hp[1], f[0], f[1] + 0.03, 0.25, 0.25, p.kneeBend[i]);
      this.legs[i].set(hp, [jx, jy], [ex, ey]);
      this.shoes[i].position.set(ex + (i ? 0.05 : -0.05), ey + 0.045, 0.012);
      this.shoes[i].rotation.z = p.footRot[i];
    }
    // arms
    for (let i = 0; i < 2; i++) {
      const sp = tl(i ? 0.215 : -0.215, 0.44);
      const h = p.hands[i];
      const [jx, jy, ex, ey] = ik2(sp[0], sp[1], h[0], h[1], 0.27, 0.27, p.elbowBend[i]);
      this.arms[i].set(sp, [jx, jy], [ex, ey]);
      this.hands[i].position.set(ex, ey, this.hands[i].position.z);
      this.hands[i].rotation.z = p.handRot[i];
    }
    // ---- face ----
    const look = face.look || p.look || [0, 0];
    this.face.position.set(look[0] * 0.07, look[1] * 0.05, 0.01);
    const eyesType = face.eyes || this.def.eyes || 'dot';
    // auto blink
    let blink = 0;
    if (face.blink !== false) {
      const per = 2.6 + hash((this.def.seed || 1) * 3) * 1.6;
      const lt = (t + ph) % per;
      if (lt < 0.16) blink = Math.sin(lt / 0.16 * Math.PI);
    }
    const baseLid = face.lid !== undefined ? face.lid : (this.def.lid || 0);
    const lid = clamp(Math.max(baseLid, blink));
    for (const e of this.eyes) {
      const dotLike = eyesType === 'dot';
      e.dot.visible = e.shine.visible = dotLike;
      e.lid.visible = dotLike;
      e.happy.visible = eyesType === 'happy';
      e.wide.visible = eyesType === 'wide';
      e.xg.visible = eyesType === 'x';
      const ps = face.pupil || [0, 0];
      e.dot.position.set(ps[0] * 0.02, ps[1] * 0.02, 0); e.shine.position.set(0.01 + ps[0] * 0.02, 0.018 + ps[1] * 0.02, 0.001);
      e.wp.position.set(ps[0] * 0.025, ps[1] * 0.025, 0.004);
      e.wp.scale.setScalar(face.pupilSize || 0.05);
      // lid: covers from top. lid 0 => line hidden above eye
      const top = 0.06; const yLine = lerp(top, -0.005, lid);
      e.lid.position.y = yLine; e.ll.visible = lid > 0.05; e.cover.visible = lid > 0.02;
      if (eyesType === 'wide') { e.wide.scale.set(1, Math.max(0.12, 1 - blink), 1); }
      // brows
      const ba = face.brow !== undefined ? face.brow : (this.def.brow || 0); // + angry (inner down)
      e.brow.rotation.z = -e.s * ba;
      e.brow.position.y = 0.1 + (face.browY !== undefined ? face.browY : (this.def.browY || 0));
      e.brow.visible = face.noBrow ? false : true;
    }
    const mouth = face.mouth || this.def.mouth || 'flat';
    for (const k in this.mouths) this.mouths[k].visible = k === mouth;
    const ms = face.mouthScale || 1; this.mouthG.scale.set(ms, ms, 1);
    this.mouthG.position.x = face.mouthX || 0;
    const blushV = face.blush !== undefined ? face.blush : (this.def.blush || 0);
    for (const b of this.blush) b.material.opacity = blushV * 0.85;
    this.sweat.visible = !!face.sweat;
    if (face.sweat) { const k = typeof face.sweat === 'number' ? face.sweat : 0; this.sweat.position.y = 0.14 - k * 0.12; this.sweat.position.x = 0.25 + k * 0.03; }
    this.redFace.material.opacity = (face.red || 0) * 0.55;
    for (const tr of this.tears) { tr.visible = !!face.tear; if (tr.visible) { const k = ((t * 0.9 + (tr.userData.s > 0 ? 0.5 : 0)) % 1); tr.position.y = -0.05 - k * 0.22; tr.position.x = tr.userData.s * (0.12 + k * 0.02); tr.scale.setScalar(0.7 * Math.min(1, Math.sin(k * Math.PI) * 2)); } }
    this.updateColors();
    // ghost
    if (this.tail) { const w = Math.sin(t * 5); this.tail.rotation.z = w * 0.06; this.tail.scale.x = 1 + Math.sin(t * 7) * 0.05; }
    if (this.halo) { this.halo.position.y = 0.6 + Math.sin(t * 3) * 0.02; this.halo.rotation.z = Math.sin(t * 2) * 0.05; }
  }
}

// ---------- 2D props for hands ----------
export function propShovel(line) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 1.25).translate(0, 0.0, 0), flat(0xa7743f)); g.add(shaft);
  const sl = outlined(roundRectShape(0.06, 1.27, 0.02), 0xa7743f, 0.03); g.add(sl);
  const blade = outlined(smoothShape([[-0.13, -0.62], [0.13, -0.62], [0.12, -0.85], [0, -0.98], [-0.12, -0.85]]), 0x9aa3ad, 0.032); blade.position.z = 0.01; g.add(blade);
  const grip = outlined(roundRectShape(0.18, 0.06, 0.03, 0, 0.64), 0x5a3a1f, 0.03); grip.position.z = 0.01; g.add(grip);
  return g;
}
export function propSledge() {
  const g = new THREE.Group();
  g.add(outlined(roundRectShape(0.065, 1.15, 0.02, 0, -0.45), 0xc28a4a, 0.03));
  const head = outlined(roundRectShape(0.42, 0.2, 0.03, 0, -1.0), 0x6b737c, 0.036); head.position.z = 0.01; g.add(head);
  const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.035), flat(0x9aa4ae)); hl.position.set(0, -0.94, 0.02); g.add(hl);
  return g;
}
export function propWrench() {
  const g = new THREE.Group();
  g.add(outlined(roundRectShape(0.06, 0.5, 0.02, 0, -0.18), 0x9aa3ad, 0.03));
  const s = new THREE.Shape(); s.absarc(0, -0.45, 0.08, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.moveTo(-0.03, -0.38); hole.lineTo(0.03, -0.38); hole.lineTo(0.03, -0.47); hole.lineTo(-0.03, -0.47); s.holes.push(hole);
  const h = outlined(s, 0x9aa3ad, 0.03); h.position.z = 0.01; g.add(h);
  return g;
}
export function propCup() {
  const g = new THREE.Group();
  g.add(outlined(polyShape([[-0.07, 0.11], [0.07, 0.11], [0.055, -0.06], [-0.055, -0.06]]), 0xffffff, 0.026));
  const band = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.05), flat(0xb5733a)); band.position.set(0, 0.03, 0.005); g.add(band);
  const lidm = outlined(roundRectShape(0.17, 0.035, 0.012, 0, 0.12), 0x3a2a20, 0.022); lidm.position.z = 0.01; g.add(lidm);
  return g;
}
