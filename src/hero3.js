// «Стиль 3»: базовый герой («вы») — условный мультяшный парень поверх Char3D (гладкий режим, без пластилина):
// бирюзовое худи с капюшоном и карманом, синие джинсы, белые кроссовки с красной полосой, красная кепка.
// Это НЕ манекен конкурента: живое лицо-текстура (эмоции через setFace), волосы, одежда.
// Возвращает Char3D с теми же pose()/setFace(); доп. поля: cap (кепка), hood.
import * as THREE from 'three';
import { Char3D } from './char3d.js';

export function makeHero3(o = {}) {
  const c = { hoodie: '#18a39b', hoodie2: '#12857e', jeans: '#2f4f86', cap: '#e8402a', skin: '#f1c29a', hair: '#3a2418', ...o };
  const h = new Char3D({ smooth: true, skin: c.skin, hair: c.hair, coat: c.hoodie, cuff: c.hoodie2, pants: c.jeans, shoes: '#f4f4f2', sole: '#d9d6d0', shoeStripe: '#e8402a', coatLen: 0 });
  const M = (col, r = 0.75) => new THREE.MeshStandardMaterial({ color: col, roughness: r });
  const add = (geo, mat, parent, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  // hood (rolled behind the neck) + pocket + drawstrings
  const hood = add(new THREE.TorusGeometry(0.16, 0.075, 12, 28, Math.PI * 1.3), M(c.hoodie), h.spine, 0, 0.66, -0.04); hood.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 1.15 + Math.PI); hood.scale.set(1.15, 1, 1);
  const pocket = add(new THREE.BoxGeometry(0.3, 0.13, 0.03), M(c.hoodie2), h.spine, 0, 0.15, 0.155); pocket.rotation.x = -0.05;
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), M('#f2f2f2', 0.5), h.spine, s * 0.05, 0.55, 0.16);
  // baseball cap
  const cap = new THREE.Group(); cap.position.set(0, 0.33, 0); h.head.add(cap);
  const dome = add(new THREE.SphereGeometry(0.335, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), M(c.cap, 0.6), cap, 0, 0.02, -0.01); dome.scale.set(1.02, 1.0, 1.05); dome.rotation.x = -0.12;
  const bill = add(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 24, 1, false, -Math.PI / 2, Math.PI), M(c.cap, 0.6), cap, 0, 0.1, 0.22); bill.scale.set(1.05, 1, 1.1); bill.rotation.x = 0.18;
  add(new THREE.SphereGeometry(0.035, 12, 8), M(c.cap, 0.6), cap, 0, 0.3, -0.04);
  const logo = add(new THREE.CircleGeometry(0.07, 20), M('#ffffff', 0.5), cap, 0, 0.2, 0.3); logo.rotation.x = -0.55;
  h.hair.scale.set(1.0, 0.72, 1.0); h.hair.children.forEach((m, i) => { if (m.position.y > 0.12 && m.position.z < 0.15) m.visible = false; });
  h.cap = cap; h.hood = hood;
  return h;
}
