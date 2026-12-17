// Тест общих деталей стиля 1 (src/style1.js): Char3D в пилотке и фуражке (putHat) + мягкое сжатие светов.
// t 0–4: поворот на 360° — шапки со всех сторон. Белый лист справа — проверка засвета. ?cam=x,y,z,tx,ty,tz,fov  ?nosoft=1 — без сжатия
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Char3D } from '../char3d.js';
import { putHat, makeSoftHighlights } from '../style1.js';
import { seg, smooth } from '../lib.js';
export const DURATION = 4;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x3a7a4a);
  const sun = new THREE.DirectionalLight(0xfff2dd, 3.0); sun.position.set(2, 5, 5); sun.castShadow = true; scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5a40, 1.3));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x8a6a40 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshStandardMaterial({ color: 0xf4ead0, roughness: 0.9 })); paper.position.set(0, 2.75, -0.6); scene.add(paper);
  const P = [new Char3D({ smooth: true, coat: '#8a8a5a', pants: '#6a6a48', hair: '#c89848' }), new Char3D({ smooth: true, coat: '#6a6a48', pants: '#4a4a38', hair: '#2a2420', mustache: '#2a2018' })];
  putHat(P[0], 'pilotka', { color: '#8a8a5a' }); putHat(P[1], 'furazhka', { color: '#6a6a48' });
  P.forEach((p, i) => { p.group.position.set((i - 0.5) * 0.85, 0, 0); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(p.group); });
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam)); composer.addPass(new OutputPass());
  const soft = makeSoftHighlights(); if (!QS.get('nosoft')) composer.addPass(soft);
  const DBG = QS.get('cam')?.split(',').map(Number);
  return { render(t) {
    P.forEach((p) => { p.group.rotation.y = smooth(seg(t, 0, 4)) * Math.PI * 2; p.setFace?.({ eyes: 'open', mouth: 'smile' }); });
    if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6]; } else { cam.position.set(0, 1.9, 5.6); cam.lookAt(0, 1.75, 0); }
    cam.updateProjectionMatrix(); composer.render(); } };
}
