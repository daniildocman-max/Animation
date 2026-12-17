// Крупные планы лиц всех реалистичных персонажей (проверка глаз, ресниц, волос у лица): ?ids=…, ?side=1 — 3/4, ?d=0.32 — дистанция
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { castMember } from '../cast.js';
export const DURATION = 4;
const QS = new URLSearchParams(location.search);
const ROLES = ['hero', 'man', 'blonde', 'hoodie', 'businesswoman', 'builder', 'woman', 'woman2', 'guy', 'prisoner', 'businessman', 'swat', 'teen', 'soldier2'];
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7a7f86);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(2, 5, 6); scene.add(key);
  const ids = (QS.get('ids') || ROLES.join(',')).split(','), ppl = [];
  for (const [i, r] of ids.entries()) { const p = await castMember(r, { outfit: false, shadows: false }); p.position.x = i * 3; scene.add(p); ppl.push(p); }
  const cols = Math.min(4, ids.length), rows = Math.ceil(ids.length / cols), cam = new THREE.PerspectiveCamera(24, (W / cols) / (H / rows), 0.02, 50);
  renderer.setScissorTest(true); const d = +(QS.get('d') || 0.42), side = !!QS.get('side');
  return { render(t) { ppl.forEach((p, i) => { p.anim('Idle', t); p.updateMatrixWorld(true);
    const hp = p.getObjectByName('mixamorigHead').getWorldPosition(new THREE.Vector3()), tgt = hp.clone().add(new THREE.Vector3(0, 0.07, 0.08));
    cam.position.copy(tgt).add(new THREE.Vector3(side ? 0.6 : 0, 0.02, 1).normalize().multiplyScalar(d)); cam.lookAt(tgt);
    const c = i % cols, r = Math.floor(i / cols), w = W / cols, h = H / rows, x = c * w, y = H - (r + 1) * h;
    renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, cam); }); } };
}
