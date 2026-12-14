// Проверка наряда стиля 4: бирюзовая футболка с коротким рукавом, синие штаны, серые ботинки, тёмные волосы.
import * as THREE from 'three';
import { BlockyChar, STYLE4 } from '../blocky.js';
export const DURATION = 1;
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(STYLE4.skyHor);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(3, 6, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.2));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x6fae3e })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const o = { skin: '#f2c49b', hair: '#6a3a1a', coat: '#16a3a6', cuff: '#f2c49b', pants: '#3d4fc0', shoes: '#4a4a50', sole: '#2a2a2e', top: 'tee', shortNeck: true, fabric: true, faceDetail: 'smirk', hairStyle: 'cap' };
  const P = [new BlockyChar(o), new BlockyChar(o)];
  P[0].group.position.x = -0.75; P[0].group.rotation.y = 0.15; P[1].group.position.x = 0.75; P[1].group.rotation.y = -0.7;
  P[1].pose({ armR: [0.5, 0.1, 0], armL: [-0.4, 0.1, 0], legR: [-0.3, 0], legL: [0.35, 0], kneeL: 0.2, head: [0, -0.3, 0] });
  P.forEach((p) => { p.group.traverse((m) => { if (m.isMesh) m.castShadow = true; }); scene.add(p.group); });
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100); cam.position.set(0, 1.5, 6.2); cam.lookAt(0, 1.15, 0);
  return { render() { renderer.render(scene, cam); } };
}
