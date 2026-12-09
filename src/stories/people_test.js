// Превью набора людей (src/people.js): все пресеты в ряд; ?t — время (0..4 поворот), ?walk=1 — походка
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makePerson, PEOPLE } from '../people.js';
import { walkPose } from '../char3d.js';
export const DURATION = 7;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7a7f86);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(2, 5, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -8, right: 8, top: 5, bottom: -5 }); scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, 0.8); back.position.set(-3, 3, -5); scene.add(back); scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.9));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.25 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const keys = (QS.get('ids') || Object.keys(PEOPLE).join(',')).split(','); const ppl = keys.map((k, i) => { const p = makePerson(k); const n = keys.length; const per = n > 6 ? Math.ceil(n / 2) : n, row = Math.floor(i / per), col = i % per;
    p.group.position.set((col - (per - 1) / 2) * 1.0 + row * 0.5, 0, row * -2.6); scene.add(p.group); return p; });
  const c = (QS.get('cam') || '0,2.6,9.5,0,0.7,-1.1,34').split(',').map(Number); const cam = new THREE.PerspectiveCamera(c[6], W / H, 0.1, 100); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]);
  return { render(t) { ppl.forEach((p, i) => { const walk = QS.get('walk') || t >= 4; if (walk) p.pose(walkPose(t * Math.PI * 1.8 + i, 0.5)); else p.pose({ armR: [0, 0.2, 0], armL: [0, 0.2, 0] }); p.group.rotation.y = walk ? 0 : Math.min(1, t / 3.8) * Math.PI * 2; p.setFace({ mouth: i % 3 === 0 ? 'smile' : 'flat' }); });
      renderer.render(scene, cam); } };
}
