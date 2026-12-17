// Проверка маски на лице (src/face_mask.js): ?ids=hero,man,... ?anim=Idle|Walk. Сетка: анфас крупно, 3/4, профиль, в рост.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { castMember } from '../cast.js';
export const DURATION = 4;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7a7f86);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(2, 5, 6); scene.add(key);
  const anim = QS.get('anim') || 'Idle', ids = (QS.get('ids') || 'hero').split(',');
  const HIDE = QS.get('hidemask'); const ppl = []; for (const [i, r] of ids.entries()) { const p = await castMember(r, { outfit: false, shadows: false, faceMask: !QS.get('nomask') }); p.position.x = i * 3; if (HIDE && p.userData.faceMask) p.userData.faceMask.visible = false; scene.add(p); ppl.push(p); }
  const views = [[0, 0.05, 1, 1.0], [0.7, 0.05, 0.75, 1.0], [1, 0.05, 0, 1.0], [0, 0.2, 1, 4.5]]; // направление камеры, дистанция
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 50); renderer.setScissorTest(true);
  return { render(t) {
    const rows = ppl.length, cols = views.length, w = W / cols, h = H / rows; cam.aspect = w / h; cam.updateProjectionMatrix();
    ppl.forEach((p, i) => { p.anim(anim, t); p.updateMatrixWorld(true); const hp = p.getObjectByName('mixamorigHead').getWorldPosition(new THREE.Vector3());
      views.forEach(([dx, dy, dz, d], j) => { const full = d > 3, tgt = full ? new THREE.Vector3(p.position.x, 0.9, p.position.z) : hp.clone().add(new THREE.Vector3(0, 0.06, 0));
        cam.position.copy(tgt).add(new THREE.Vector3(dx, dy, dz).normalize().multiplyScalar(d * (full ? 1 : 0.75))); cam.lookAt(tgt);
        const x = j * w, y = H - (i + 1) * h; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, cam); }); });
  } };
}
