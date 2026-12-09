// test bench for style 3 (not a story): ?pose=0..3
import * as THREE from 'three';
import { realEnv, loadRealHero, realReady, makeRealTree, pbr, makeRealCap } from '../real.js';
import { walkPose } from '../char3d.js';
import { makeIceCream, makeCap } from './tornado_models.js';
export const DURATION = 1;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); await realEnv(renderer, scene); scene.background = new THREE.Color(0x9ab0c8);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2); sun.position.set(-3, 6, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; scene.add(sun);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), pbr('rectangular_paving', [10, 10])); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const heroes = [];
  const poses = [
    { armR: [0.75, 0.25, 0.2], elbowR: 2.05, armL: [0.1, 0.1, 0], head: [0.06, 0.15, 0.1] },
    { armR: [0.9, 0.9, 0], elbowR: 1.9, armL: [0.9, 0.9, 0], elbowL: 1.9, spine: [-0.1, 0, 0], head: [-0.12, 0, 0], kneeR: 0.15, kneeL: 0.15, hipY: -0.03 },
    { ...walkPose(0.8, 0.8, 1), head: [-0.2, -0.9, 0] },
    { armR: [2.3, 0.5, 0], elbowR: 1.2, armL: [2.0, 0.5, 0], elbowL: 1.6, spine: [-0.1, 0, 0.06], head: [-0.15, 0.2, 0], legL: [0.3, 0.2], legR: [-0.3, 0.1], kneeL: 0.3, kneeR: 0.3 },
  ];
  const faces = [{ eyes: 'happy', mouth: 'open' }, { eyes: 'wide', mouth: 'scream', brow: 'up' }, { mouth: 'scream' }, { mouth: 'wavy' }];
  for (let i = 0; i < 4; i++) { const h = await loadRealHero(); h.group.position.x = (i - 1.5) * 1.1; h.group.rotation.y = i === 2 ? 0.6 : 0; scene.add(h.group); h.pose(poses[i]); h.setFace(faces[i]); heroes.push(h);
    if (i === 0) { const ice = makeIceCream(); h.hands[0].add(ice); ice.rotation.set(Math.PI, 0, 0); ice.position.set(0, -0.06, 0.02); ice.scale.setScalar(0.8); const cap = makeRealCap(); cap.position.set(0, 0.33, -0.01); cap.rotation.x = -0.14; h.hairCap.visible = false; h.head.add(cap); } }
  const t = makeRealTree(4.8, 3); t.position.set(2.5, 0, -4); scene.add(t);
  await realReady();
  const c = (QS.get('cam') || '0,1.2,5.5,0,0.95,0,35').split(',').map(Number);
  const cam = new THREE.PerspectiveCamera(c[6], W / H, 0.05, 100); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]);
  return { render() { renderer.render(scene, cam); } };
}
