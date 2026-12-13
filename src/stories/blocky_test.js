// Тест блочных персонажей стиля 4 (src/blocky.js): 4 человека в шапках разных типов + без шапки.
// t 0–4: поворот на 360° (проверка шапок/причёсок со всех сторон); 4–6: ходьба; 6–8: руки вверх/к лицу, приседание.
// ?cam=x,y,z,tx,ty,tz,fov
import * as THREE from 'three';
import { BlockyChar, makeBlockyCap } from '../blocky.js';
import { walkPose, mixPose } from '../char3d.js';
import { seg, smooth } from '../lib.js';
export const DURATION = 8;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9cc8ee);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 6, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.2));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x7ab85a })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const P = [
    new BlockyChar({ coat: '#2f6ad0', pants: '#5a6a3a', shoes: '#2f7a3a', hair: '#6a3a1a', skin: '#f2c49b' }),
    new BlockyChar({ coat: '#2e323c', pants: '#2e323c', coatLen: 0.22, hat: 'peaked', hatColor: '#24306a', buttons: '#d8b040', hair: '#3a2a1e', skin: '#e8b890' }),
    new BlockyChar({ coat: '#7a4a9a', skirt: '#4a3a6a', hat: 'bonnet', hatColor: '#e8c23a', hair: '#d8d8d8', skin: '#f2c8a8', hairStyle: 'long' }),
    new BlockyChar({ coat: '#6a7a5a', pants: '#4a4a4e', hat: 'flatcap', hatColor: '#5a5a5a', hair: '#cfcfcf', skin: '#e8b890', mustache: '#e8e8e8' }),
    new BlockyChar({ coat: '#c83a3a', pants: '#2a2a40', hat: 'tophat', hatColor: '#222222', hair: '#222', skin: '#c88a60' }),
    new BlockyChar({ coat: '#ffb21f', pants: '#2f4f8f', hair: '#6a3a1a', skin: '#f2c49b' }),
  ];
  const cap = makeBlockyCap(0xe8302a); P[5].head.add(cap); P[5].setHatMode(true);
  P.forEach((p, i) => { p.group.position.set((i - 2.5) * 1.05, 0, 0); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(p.group); });
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
  return { render(t) {
    P.forEach((p, i) => {
      let pose = {}; let ry = 0;
      if (t < 4) ry = smooth(seg(t, 0, 4)) * Math.PI * 2;
      else if (t < 6) pose = walkPose((t - 4) * 6 + i, 0.55, 0);
      else { const k = smooth(seg(t, 6, 6.5)); pose = mixPose({}, i % 2 ? { armR: [2.9, 0.3, 0], armL: [2.9, 0.3, 0], elbowR: 0.2, elbowL: 0.2 } : { armR: [1.9, 0.35, -0.2], elbowR: 2.4, armL: [1.9, 0.35, -0.2], elbowL: 2.4, hipY: -0.3, kneeR: 1.2, kneeL: 1.2, legR: [0.6, 0.05], legL: [0.6, 0.05], spine: [0.2, 0, 0] }, k); }
      p.pose(pose); p.group.rotation.y = ry;
    });
    const c = (QS.get('cam') || '0,1.4,9.5,0,1.0,0,30').split(',').map(Number); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]); cam.fov = c[6]; cam.updateProjectionMatrix();
    renderer.render(scene, cam); } };
}
