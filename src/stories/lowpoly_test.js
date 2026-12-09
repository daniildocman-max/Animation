// Тест низкополигонального персонажа (src/lowpoly_man.js): 0–4 с поворот на 360° в А-позе, 4–7 с ходьба, 7–9 с машет рукой.
// ?cam=x,y,z,tx,ty,tz,fov ; ?t0 — фиксированное время для отладки
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LowPolyMan } from '../lowpoly_man.js';
import { walkPose, mixPose } from '../char3d.js';
import { seg, smooth, smoother, lerp } from '../lib.js';
export const DURATION = 9;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7a7a7a);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(1.5, 4, 4); const back = new THREE.DirectionalLight(0xffffff, 0.9); back.position.set(-2, 3, -4); scene.add(back); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.9));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.25 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const man = new LowPolyMan(); scene.add(man.group);
  window.exportGLB = async () => { const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'); man.pose({ armR: [0, 0.75, 0], armL: [0, 0.75, 0] }); man.group.rotation.y = 0;
    const buf = await new GLTFExporter().parseAsync(man.group, { binary: true }); let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
  const APOSE = { armR: [0, 0.75, 0], armL: [0, 0.75, 0], elbowR: 0.08, elbowL: 0.08 };
  return { render(t) { if (QS.get('t0')) t = +QS.get('t0');
      let p, ry = 0, face = { mouth: 'flat', eyes: 'open' };
      if (t < 4) { p = APOSE; ry = smoother(seg(t, 0.2, 3.8)) * Math.PI * 2; }
      else if (t < 7) { const k = smooth(seg(t, 4, 4.4)) * (1 - smooth(seg(t, 6.6, 7))); p = mixPose(mixPose(APOSE, {}, smooth(seg(t, 4, 4.3))), walkPose((t - 4) * Math.PI * 1.8, 0.5, 0), k); p.hipY = (p.hipY || 0); man.group.position.z = 0; }
      else { const w = Math.sin((t - 7) * 9) * 0.22; const k = smooth(seg(t, 7, 7.35)); p = mixPose({}, { armR: [0.15, 2.55 + w, 0.4], elbowR: 0.55 + w * 1.2, armL: [0.05, 0.12, 0], head: [0, -0.12, 0.06], spine: [0, -0.08, 0.04] }, k); face = { mouth: 'smile', eyes: 'open' }; }
      man.pose(p); man.setFace(face); man.group.rotation.y = ry;
      const c = (QS.get('cam') || '0,1.0,6.2,0,0.92,0,30').split(',').map(Number); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]); cam.fov = c[6]; cam.updateProjectionMatrix();
      renderer.render(scene, cam); } };
}
