// Проверка мимики (src/face5.js): ?ids=businessman,man — строки; &em=calm,joy,... — столбцы; &yaw=0.5; &z=1 крупность; &anim=Idle
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { castMember } from '../cast.js';
import { addFace, EMOTIONS } from '../face5.js';
export const DURATION = 6;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7f8a96); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xfff0dd, 2.4); key.position.set(3, 4, 5); scene.add(key); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const ids = (QS.get('ids') || 'businessman').split(','), em = (QS.get('em') || Object.keys(EMOTIONS).join()).split(','), ppl = [];
  for (const id of ids) { const c = await castMember(id, { outfit: false, shadows: false }); scene.add(c); c.face = addFace(c); c.visible = false; ppl.push(c); }
  const cam = new THREE.PerspectiveCamera(16, 1, 0.05, 50), yaw = +(QS.get('yaw') || 0), z = +(QS.get('z') || 1); renderer.setScissorTest(true);
  return { render(t) { const w = W / em.length, h = H / ids.length; cam.aspect = w / h; cam.updateProjectionMatrix();
    ppl.forEach((p, i) => { p.visible = true; p.anim(QS.get('anim') || 'Idle', 0); p.updateMatrixWorld(true); const hd = p.getObjectByName('mixamorigHead'), A = p.face && p.face.A, M = A ? new THREE.Matrix4().multiplyMatrices(hd.matrixWorld, A.toHead) : hd.matrixWorld, c = new THREE.Vector3(0, A ? -0.55 : 0, 0).applyMatrix4(M), f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(M), up = new THREE.Vector3(0, 1, 0).transformDirection(M);
      em.forEach((e, j) => { if (p.face) QS.get('play') ? p.face.play(t, [[0, e]], {}) : p.face.set(EMOTIONS[e] || Object.fromEntries(e.split('_').map((q) => { const [k, v = 1] = q.split(':'); return [k, +v]; }))); cam.up.copy(up); cam.position.copy(c).addScaledVector(f, 1.05 / z); cam.lookAt(c); const x = j * w, y = H - (i + 1) * h; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, cam); }); p.visible = false; }); } };
}
