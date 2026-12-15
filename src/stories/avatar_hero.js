// Аватарка канала: главный герой «Бункера» (стиль 4) крупным планом, квадрат, центр — под круглую обрезку YouTube.
// node render.js stills --story stories/avatar_hero --times 0 --w 1600 --h 1600 --out renders/avatar   (--extra "pose=game|thumb")
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BlockyChar } from '../blocky.js';
import { canvasTex } from '../lib.js';
import { makeGamepad } from './bunker_models.js';

export const DURATION = 1;
const QS = new URLSearchParams(location.search);
const POSE = QS.get('pose') || 'game';

export async function init(renderer, W, H) {
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  // фон: солнечные лучи + мягкий градиент (бирюза → жёлтый)
  scene.background = canvasTex(1024, 1024, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h * 0.46, 40, w / 2, h / 2, w * 0.72); g.addColorStop(0, '#ffe27a'); g.addColorStop(0.45, '#ffb83a'); g.addColorStop(1, '#ff7a2a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h * 0.46); for (let i = 0; i < 18; i++) { c.rotate(Math.PI * 2 / 18); c.fillStyle = i % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.0)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, -w * 0.18); c.lineTo(w, w * 0.18); c.fill(); } c.restore();
  });
  scene.background.colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a7a5a, 1.1));
  const key = new THREE.DirectionalLight(0xfff2e0, 1.9); key.position.set(-2.5, 4, 5); key.castShadow = QS.get('shadow') !== '0'; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfe8ff, 1.6); rim.position.set(3, 2.5, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.7); fill.position.set(2, 0.5, 4); scene.add(fill);

  const hero = new BlockyChar({ eyeStyle: 'square', top: 'tee', neck: 0.015, coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#4a4f58', sole: '#2a2c30', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#f2c49b' });
  scene.add(hero.group); hero.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  hero.group.rotation.y = 0.32;
  let p;
  if (POSE === 'game') p = { armR: [0.6, -0.3, 0.2], elbowR: 1.3, armL: [0.6, -0.3, 0.2], elbowL: 1.3, head: [0.05, -0.15, 0.06] };
  else p = { armR: [1.35, 0.15, -0.3], elbowR: 1.75, armL: [0.25, 0.15, 0], head: [-0.04, -0.15, 0.07], spine: [-0.03, 0, 0] }; // палец вверх у груди
  hero.pose(p);
  // выражение лица: --extra "face=open,grin,up" (глаза, рот, брови)
  const [fe, fm, fb] = (QS.get('face') || 'open,grin,up').split(','); hero.setFace({ eyes: fe, mouth: fm, brow: fb === 'none' ? null : fb });
  if (POSE === 'game') { hero.group.updateMatrixWorld(true); const gp = makeGamepad(); const a = new THREE.Vector3(), b = new THREE.Vector3(); hero.hands[0].getWorldPosition(a); hero.hands[1].getWorldPosition(b); gp.position.copy(a).add(b).multiplyScalar(0.5); gp.rotation.set(0, hero.group.rotation.y + Math.PI, 0); gp.rotateX(0.55); gp.scale.setScalar(1.9); scene.add(gp); }
  // большой палец вверх (блок на кулаке правой руки)
  if (POSE === 'thumb') { const th = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.07), new THREE.MeshStandardMaterial({ color: '#f2c49b', roughness: 0.6 })); th.position.set(0, 0.03, 0.07); hero.hands[0].add(th); th.castShadow = true; }

  const cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 100);
  hero.group.updateMatrixWorld(true); const hp = new THREE.Vector3(); hero.head.getWorldPosition(hp);
  cam.position.set(hp.x + 0.3, hp.y + 0.35, hp.z + 2.9); cam.lookAt(hp.x + 0.03, hp.y + 0.02, hp.z);
  if (QS.get('center') === '1') { const fc = new THREE.Vector3(); hero.faceMesh.getWorldPosition(fc); cam.position.y = fc.y + 0.08; cam.lookAt(fc); } // лицо — точно в центре кадра
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 8 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(new OutputPass());
  return { render() { composer.render(); } };
}
