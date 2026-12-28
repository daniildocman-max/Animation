// ЛАЗАНЬЕ СТИЛЯ 5 — кисти и стопы держатся за точки опоры (перекладины, кора), пока тело едет вверх или вниз.
//   climb5(ch, { y, step: 0.6, k: 1, hold: (side, h, hand) => [x, y, z] })   — вызывать ПОСЛЕ ch.sync()
// y — высота ступней тела; hold — точка опоры на высоте h (side: 0 правая, 1 левая). k — вес (0 — клип, 1 — опора). Пример — src/stories/zombie_tree.js.
import * as THREE from 'three';
import { smooth, seg } from './lib.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
function turn(b, from, to) { const d = Q().setFromUnitVectors(from.normalize(), to.normalize()), p = b.parent.getWorldQuaternion(Q()), w = b.getWorldQuaternion(Q()); b.quaternion.copy(p.invert().multiply(d.multiply(w))); b.updateMatrixWorld(true); }
// две кости a → b → c: конец c в точку T, сустав b выгнут в сторону pole; ориентация конца сохраняется (keep)
export function limbIK(a, b, c, T, pole, keep = false) { const A = a.getWorldPosition(V()), B = b.getWorldPosition(V()), C = c.getWorldPosition(V()), la = A.distanceTo(B), lb = B.distanceTo(C), q = keep ? c.getWorldQuaternion(Q()) : null, dir = T.clone().sub(A), d = Math.min(dir.length(), (la + lb) * 0.995); dir.normalize();
  const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x)), n = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), E = A.clone().addScaledVector(dir, x).addScaledVector(n, h), T2 = A.clone().addScaledVector(dir, d);
  turn(a, B.sub(A), E.clone().sub(A)); turn(b, c.getWorldPosition(V()).sub(b.getWorldPosition(V())), T2.sub(b.getWorldPosition(V()))); if (q) { c.quaternion.copy(c.parent.getWorldQuaternion(Q()).invert().multiply(q)); c.updateMatrixWorld(true); } }
// высота опоры конечности: стоит на месте, пока тело проходит 60 % шага, затем переставляется
export const gripH = (y, step, phase) => { const s = y / step + phase, n = Math.floor(s); return (n + smooth(seg(s - n, 0.55, 1)) - phase) * step; };
export function climb5(ch, { y, step = 0.6, k = 1, base = 0, hold, handUp = 1.72, footUp = 0.2 }) { if (k <= 0) return; const B = ch.B, f = new THREE.Vector3(0, 0, 1).applyQuaternion(ch.group.getWorldQuaternion(Q())), side = new THREE.Vector3(1, 0, 0).applyQuaternion(ch.group.getWorldQuaternion(Q()));
  for (const [i, s] of [[0, 'Right'], [1, 'Left']]) { const sd = i ? 1 : -1, ph = i ? 0.5 : 0; const lift = (p) => Math.sin(Math.PI * seg(((y - base) / step + p) - Math.floor((y - base) / step + p), 0.55, 1));
    { const h = base + Math.round(handUp / step * 2) * step / 2 + gripH(y - base, step, ph), T = V().set(...hold(i, h, true)).addScaledVector(f, -0.075 - 0.07 * lift(ph)); T.y -= 0.06; const c = B[s + 'Hand']; T.lerp(c.getWorldPosition(V()), 1 - k); limbIK(B[s + 'Arm'], B[s + 'ForeArm'], c, T, side.clone().multiplyScalar(sd * 0.8).add(new THREE.Vector3(0, -1, 0)).addScaledVector(f, -0.3)); }
    { const p2 = ph + 0.5, h = base + Math.round(footUp / step * 2) * step / 2 + gripH(y - base, step, p2), T = V().set(...hold(i, h, false)).addScaledVector(f, -0.13 - 0.08 * lift(p2)); T.y += 0.085; const c = B[s + 'Foot']; T.lerp(c.getWorldPosition(V()), 1 - k); limbIK(B[s + 'UpLeg'], B[s + 'Leg'], c, T, f.clone().addScaledVector(side, sd * 0.45), true); } } }
