// Крупные планы плеч и шеи всех реалистичных персонажей: ?anim=Idle|Walk|bind (bind — исходная поза модели без анимации),
// ?side=1 — вид сбоку, ?full=1 — в полный рост, ?rt=0 — без ретаргетинга (для сравнения). Сетка 7×2, каждый персонаж в своём «окне» (scissor).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { castMember } from '../cast.js';
export const DURATION = 4;
const QS = new URLSearchParams(location.search);
export const ROLES = ['hero', 'man', 'blonde', 'hoodie', 'businesswoman', 'builder', 'woman', 'woman2', 'guy', 'prisoner', 'businessman', 'swat', 'teen', 'soldier2'];
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7a7f86);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(2, 5, 6); scene.add(key);
  const anim = QS.get('anim') || 'Idle', side = !!QS.get('side'), ids = (QS.get('ids') || ROLES.join(',')).split(',');
  const ppl = []; for (const [i, r] of ids.entries()) { const p = await castMember(r, { height: 1.75, outfit: false, shadows: false, retarget: QS.get('rt') !== '0' }); p.position.x = i * 3; scene.add(p); ppl.push(p); }
  const cols = Math.min(7, ids.length), rows = Math.ceil(ids.length / cols), cam = new THREE.PerspectiveCamera(24, (W / cols) / (H / rows), 0.1, 50);
  renderer.setScissorTest(true);
  return { render(t) {
    ppl.forEach((p, i) => {
      if (anim === 'bind') { p.userData.mixer.stopAllAction(); p.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.pose(); }); } else p.anim(anim, t);
      p.updateMatrixWorld(true); const head = p.getObjectByName('mixamorigHead') || p.getObjectByName('mixamorigNeck'); const hp = head.getWorldPosition(new THREE.Vector3());
      const full = !!QS.get('full'), tgt = new THREE.Vector3(p.position.x, full ? 0.9 : hp.y - 0.12, full ? 0 : hp.z), dist = full ? 5.2 : 1.6;
      cam.position.copy(tgt).add(side ? new THREE.Vector3(dist, 0.05, 0) : new THREE.Vector3(0, 0.05, dist)); cam.lookAt(tgt);
      const c = i % cols, r = Math.floor(i / cols), w = W / cols, h = H / rows, x = c * w, y = H - (r + 1) * h;
      renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, cam); });
  } };
}
