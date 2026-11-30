import * as THREE from 'three';
import { Char, propShovel, propSledge } from './char.js';
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc9daf2);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100); cam.position.set(0, 1.3, 9); cam.lookAt(0, 1.0, 0);
  const defs = [
    { shirt: 0x1fa085, style: 'shirt', hat: 'cap', lid: 0.45, seed: 1 },
    { shirt: 0x2353c9, style: 'hoodie', hat: 'hair', eyes: 'happy', mouth: 'smile', blush: 1, seed: 2 },
    { shirt: 0xf2b12a, style: 'shirt', hat: 'ranger', brow: 0.45, mouth: 'teeth', seed: 3 },
    { shirt: 0x1fa085, style: 'shirt', hat: 'cap', ghost: true, seed: 4 },
  ];
  const chars = defs.map((d, i) => { const c = new Char(d); c.group.position.set((i - 1.5) * 1.25, i < 2 ? 1.5 : -0.4, 0); scene.add(c.group); return c; });
  chars[0].hands[1].add(propSledge());
  return { render(t) { chars.forEach((c, i) => c.apply(t, { hands: [[-0.55, 0.9], [0.55, 0.9]] }, {})); renderer.render(scene, cam); } };
}
