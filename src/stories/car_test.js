// Стенд автомобиля стиля 3 (src/car.js): node render.js stills --story stories/car_test --times 0,1,2,3,4,5
// t (целая часть) — ракурс: 0 перед ¾, 1 зад ¾, 2 бок, 3 двери открыты (салон), 4 ночь — фары, 5 салон через дверь, 6–9 колёса крупно; ?color=#hex
import * as THREE from 'three';
import { realEnv, pbr, realReady, RealGrade } from '../real.js';
import { makeRealCar } from '../car.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
export const DURATION = 10;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr' });
  const sun = new THREE.DirectionalLight(0xffe9cc, 2.8); sun.position.set(-6, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(sun);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), pbr('asphalt_02', [40, 40])); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const car = makeRealCar({ color: QS.get('color') || '#8a1c1c' }); scene.add(car);
  await realReady();
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 2000);
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.2, 0.5, 0.88); composer.addPass(bloom); composer.addPass(new OutputPass());
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); grade.uniforms.sat.value = 1.15; composer.addPass(grade);
  const V = [[[6.2, 1.6, 4.2], [0, 0.6, 0], 40], [[-6.2, 1.7, -4.4], [0, 0.6, 0], 40], [[0, 1.0, 8.5], [0, 0.65, 0], 36], [[2.6, 3.4, -4.2], [-0.1, 0.6, 0], 42], [[7.5, 1.3, 2.5], [0, 0.6, 0], 40], [[0.0, 1.25, -2.4], [0.0, 0.8, 0], 55], [[3.3, 0.45, 2.6], [1.35, 0.33, 0.8], 30], [[0.2, 0.35, 2.2], [1.35, 0.33, 0.8], 30], [[1.35, 0.5, 3.4], [1.35, 0.33, 0.8], 28], [[-3.6, 0.6, 3.2], [-1.35, 0.33, 0.8], 30]];
  return { render(t) { const i = Math.min(9, Math.floor(t)); const [p, tg, f] = V[i]; cam.position.set(...p); cam.lookAt(...tg); cam.fov = f; cam.updateProjectionMatrix();
    const night = i === 4; for (const d of ['FL', 'FR', 'RL', 'RR']) car.setDoor(d, i === 3 || i === 5 ? 1 : 0);
    car.setLights(night ? 1 : 0); sun.intensity = night ? 0 : 2.8; scene.environmentIntensity = night ? 0.06 : 1; scene.backgroundIntensity = night ? 0.03 : 1; bloom.strength = night ? 0.4 : 0.2;
    composer.render(); } };
}
