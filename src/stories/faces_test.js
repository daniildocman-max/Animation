// Портреты блочных персонажей стиля 4: одно выражение (уверенная улыбка), 10 стилей лица. ?fs=0…9
import * as THREE from 'three';
import { BlockyChar, STYLE4, makeBlockyCap } from '../blocky.js';
export const DURATION = 1;
const PEOPLE = [
  { skin: '#f2c49b', hair: '#6a3a1a', coat: '#16a3a6', pants: '#3d4fc0', top: 'tee', hairStyle: 'cap' },
  { skin: '#f5d0b0', hair: '#e8c060', coat: '#e8503a', pants: '#2a2a40', top: 'hoodie', hairStyle: 'cap' },
  { skin: '#e8b890', hair: '#2a1a12', coat: '#2f6ad0', pants: '#5a6a3a', top: 'jacket', cap: '#e8302a' },
  { skin: '#f2c8a8', hair: '#c8582a', coat: '#7ad04a', pants: '#2f4f8f', top: 'tee', hairStyle: 'cap' },
  { skin: '#f5d6be', hair: '#3a2416', coat: '#c85aa8', pants: '#3a3a5a', top: 'tee', hairStyle: 'long', eyeColor: '#3a8fd0' },
  { skin: '#e8c0a0', hair: '#5a5a5a', coat: '#6a6a7a', pants: '#2a2a2e', top: 'shirt', hairStyle: 'cap' },
  { skin: '#d8a07a', hair: '#3a2416', coat: '#8a4a2a', pants: '#3a4a6a', top: 'jacket', hairStyle: 'cap' },
  { skin: '#f8d8c0', hair: '#d0702a', coat: '#f2c230', pants: '#3d4fc0', top: 'hoodie', hairStyle: 'cap' },
  { skin: '#f2c49b', hair: '#1a1a1a', coat: '#1a1a1a', pants: '#c83a3a', top: 'jacket', cap: '#2a2a2a' },
  { skin: '#f5d0b0', hair: '#8a5ad8', coat: '#4ad0c0', pants: '#5a3a8a', top: 'tee', hairStyle: 'long', eyeColor: '#3abf6a' },
];
// ?bv=0…9 — варианты лица «усы и щетина» (faceStyle 6) на том же персонаже
const BV = [
  { must: 'chevron', beard: 'stubble', brow: 'thick', eyes: 'oval' },
  { must: 'handlebar', beard: 'none', brow: 'thin', eyes: 'oval' },
  { must: 'chevron', beard: 'full', brow: 'bushy', eyes: 'dot' },
  { must: 'pencil', beard: 'chin', brow: 'angry', eyes: 'lid' },
  { must: 'walrus', beard: 'none', brow: 'bushy', eyes: 'squint', extra: 'wrinkles', color: '#9a9a9a' },
  { must: 'none', beard: 'goatee', brow: 'thick', eyes: 'oval', extra: 'scar' },
  { must: 'chevron', beard: 'anchor', brow: 'angry', eyes: 'dot', color: '#c8582a' },
  { must: 'none', beard: 'stubble', brow: 'uni', eyes: 'oval', extra: 'bags' },
  { must: 'handlebar', beard: 'goatee', brow: 'thick', eyes: 'lid', color: '#1a1a1a' },
  { must: 'walrus', beard: 'full', brow: 'thin', eyes: 'oval', color: '#e8c060' },
];
// ?px=0…3 — пиксельное лицо (faceStyle 10) на том же персонаже
const PX = [{}, { pupil: '#2f7a3a', smile: 'open' }, { pupil: '#3a5fb0', cheek: '#e8a080', smile: 'small' }, { eye: '#ffffff', pupil: '#5a3a8a', brow: '#1a1a1a', smile: 'wide', cheek: '#e8a080' }];
export async function init(renderer, W, H) {
  const Q = new URLSearchParams(location.search); const fs = +Q.get('fs') || 0; const o = Q.get('same') ? PEOPLE[0] : PEOPLE[fs]; // same=1 — один и тот же человек
  const scene = new THREE.Scene(); const top = new THREE.Color(STYLE4.skyTop), hor = new THREE.Color(STYLE4.skyHor);
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#' + top.getHexString()); gr.addColorStop(1, '#' + hor.getHexString()); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const bt = new THREE.CanvasTexture(c); bt.colorSpace = THREE.SRGBColorSpace; scene.background = bt;
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(2, 5, 6); scene.add(sun); scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.3));
  const bv = Q.get('bv'), pxv = Q.get('px'); const ch = new BlockyChar({ ...(pxv != null ? { faceStyle: 10, pixel: PX[+pxv] } : {}), ...o, ...(bv != null && BV[+bv].color ? { hair: BV[+bv].color } : {}), fabric: true, shortNeck: true, faceDetail: 'smirk', faceStyle: pxv != null ? 10 : bv != null ? 6 : fs, faceVar: bv != null ? BV[+bv] : undefined, pixel: pxv != null ? PX[+pxv] : undefined });
  if (o.cap) { ch.head.add(makeBlockyCap(o.cap)); ch.setHatMode(true); }
  ch.pose({ head: [0, -0.12, 0.04], armR: [0, 0.08, 0], armL: [0, 0.08, 0] }); ch.group.rotation.y = 0.18; scene.add(ch.group);
  const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 100); cam.position.set(0.12, 2.0, 2.5); cam.lookAt(0, 1.86, 0);
  return { render() { renderer.render(scene, cam); } };
}
