// Руки Char3D не проходят сквозь голову. guardArms(ch) — один раз после создания: каждая pose() сама выталкивает кулаки и предплечья наружу.
// armTo(ch, side, H, pole) — аналитический IK: центр кулака в точку H (координаты ch.spine, без масштаба), pole — куда смотрит локоть. side: 0 правая, 1 левая.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const L1 = 0.33, L2 = 0.37, SK = 0.322, FIST = 0.095, ARM = 0.088;
const shoulder = (s) => V(s * 0.25, 0.58, 0);
const headC = (ch) => V(0, 0.3, 0).applyQuaternion(ch.head.quaternion).add(ch.head.position);
const segD = (a, b, c) => { const ab = b.clone().sub(a); const k = THREE.MathUtils.clamp(c.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1); return a.clone().addScaledVector(ab, k).distanceTo(c); };
function skullR(ch, dir) { const l = dir.clone().applyQuaternion(ch.head.quaternion.clone().invert()); const extra = ch.guardTop || 0; return SK + extra * THREE.MathUtils.smoothstep(l.y - l.z * 0.5, -0.05, 0.35); }
function elbowAt(S, H, pole) { const ax = H.clone().sub(S); const d = Math.min(ax.length(), L1 + L2 - 1e-3); ax.normalize(); const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)); const p = pole.clone().addScaledVector(ax, -pole.dot(ax)); if (p.lengthSq() < 1e-8) p.set(0, -1, 0).addScaledVector(ax, ax.y); p.normalize(); return S.clone().addScaledVector(ax, a).addScaledVector(p, h); }
export function armTo(ch, side, H0, pole, tries = 4) {
  const s = side ? 1 : -1, S = shoulder(s), C = headC(ch), H = H0.clone(); const lim = L1 + L2 - 0.012;
  for (let k = 0; k < 6; k++) { const v = H.clone().sub(S); if (v.length() > lim) H.copy(S).addScaledVector(v.normalize(), lim); const w = H.clone().sub(C); const q = w.length() || 1e-3; w.divideScalar(q); const R = skullR(ch, w) + FIST; if (q < R) H.copy(C).addScaledVector(w, R); }
  const ax = H.clone().sub(S).normalize(); const E0 = elbowAt(S, H, pole); const p0 = E0.clone().sub(S); const at = (f) => elbowAt(S, H, p0.clone().applyAxisAngle(ax, f));
  const need = (E) => { const c = E.clone().add(H).multiplyScalar(0.5).sub(C).normalize(); return skullR(ch, c) + ARM - segD(E, H, C); };
  let E = E0; if (need(E0) > 0) { // turn the elbow around the shoulder–hand line, outwards first, by the smallest angle that frees the forearm
    const sg = Math.sign(at(0.2).x * s - at(-0.2).x * s) || 1; let best = null, low = [need(E0), 0];
    for (const g of [sg, -sg]) for (let i = 1; i <= 40; i++) { const f = g * i * 0.07, n = need(at(f)); if (n < low[0]) low = [n, f]; if (n <= 0) { let a = f - g * 0.07, b = f; for (let j = 0; j < 9; j++) { const m = (a + b) / 2; if (need(at(m)) > 0) a = m; else b = m; } if (best === null || Math.abs(b) < Math.abs(best) - 0.35) best = b; break; } }
    if (best === null && tries) return armTo(ch, side, H.clone().addScaledVector(H.clone().sub(C).normalize(), low[0] * 1.6 + 0.004), pole, tries - 1);
    E = at(best === null ? low[1] : best); }
  const y = S.clone().sub(E).normalize(), f = H.clone().sub(E).normalize(); const z = f.clone().addScaledVector(y, -f.dot(y)); if (z.lengthSq() < 1e-7) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize();
  ch.arms[side].quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)); ch.elbows[side].rotation.set(-Math.acos(THREE.MathUtils.clamp(-f.dot(y), -1, 1)), 0, 0);
}
export function guardArms(ch, top = 0) {
  ch.guardTop = top; const pose = ch.pose.bind(ch);
  ch.pose = (p) => { pose(p); const C = headC(ch);
    for (const side of [0, 1]) { const s = side ? 1 : -1, S = shoulder(s), q = ch.arms[side].quaternion; const E = V(0, -L1, 0).applyQuaternion(q).add(S); const H = V(0, -L2, 0).applyQuaternion(ch.elbows[side].quaternion).applyQuaternion(q).add(E);
      const w = H.clone().sub(C); const near = 1 - THREE.MathUtils.smoothstep(w.length(), 0.4, 0.52); const bad = w.length() < skullR(ch, w.clone().normalize()) + FIST || segD(E, H, C) < SK + top + ARM; if (!bad && !(near > 0 && s * H.x < 0.09)) continue;
      if (s * H.x < 0.09) H.x = THREE.MathUtils.lerp(H.x, s * 0.09, near); // fists side by side, not in each other
      armTo(ch, side, H, E.sub(S)); } };
  return ch;
}
