// Библиотека готовых 3D-моделей (src/assets/models/*.glb, Poly Haven, CC0 — можно использовать где угодно, без указания автора).
// Реальный масштаб в метрах. Список, размеры и категории — src/assets/models/catalog.json (и раздел в docs/style3.md).
//   import { loadModel, modelReady } from '../models.js';
//   const chair = await loadModel('WoodenChair_01');                 // клон, тени включены, стоит на y = 0
//   const tree = await loadModel('pine_tree_01', { height: 7 });     // подогнать по высоте (или width / depth / scale)
//   scene.add(chair);
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const DIR = './assets/models/';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map(); let catalogP = null;
export const modelCatalog = () => (catalogP ||= fetch(DIR + 'catalog.json').then((r) => r.json()));

// opts: height | width | depth | scale (uniform), ground (default true: bottom at y=0), center (default true: x/z centred), shadows (default true)
export async function loadModel(id, o = {}) {
  if (!cache.has(id)) cache.set(id, loader.loadAsync(DIR + id + '.glb'));
  const gltf = await cache.get(id);
  const inner = SkeletonUtils.clone(gltf.scene);
  const shadows = o.shadows ?? true;
  inner.traverse((m) => { if (m.isMesh) { m.castShadow = shadows; m.receiveShadow = true; if (m.material) { m.material = m.material.clone(); } } });
  const box = new THREE.Box3().setFromObject(inner); const size = box.getSize(new THREE.Vector3());
  let k = o.scale ?? 1;
  if (o.height) k = o.height / size.y; else if (o.width) k = o.width / size.x; else if (o.depth) k = o.depth / size.z;
  inner.scale.multiplyScalar(k);
  const c = box.getCenter(new THREE.Vector3()).multiplyScalar(k);
  if (o.center ?? true) { inner.position.x -= c.x; inner.position.z -= c.z; }
  if (o.ground ?? true) inner.position.y -= box.min.y * k;
  const g = new THREE.Group(); g.name = id; g.add(inner);
  g.userData = { id, size: size.clone().multiplyScalar(k), animations: gltf.animations };
  return g;
}
export const modelReady = () => Promise.all([...cache.values()]);
