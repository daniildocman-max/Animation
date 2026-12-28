// ТОЛПА СТИЛЯ 5 — сотня зомби из 6–8 актёров: каждый актёр рисуется сразу в N местах (инстансинг поверх скелета).
//   const crowd = makeCrowd(zombies, 14);            // до 14 копий каждого актёра
//   в render(t): поза, play5 и sync у каждого актёра (group — в начале координат, поворот 0) → crowd.set([{ x, z, ry, s, y }, …])
// Копии раздаются актёрам по кругу: место i → актёр i % zombies.length. Пример — src/stories/zombie_tree.js.
import * as THREE from 'three';
export function makeCrowd(zs, per) {
  const L = zs.map((z) => { const ms = []; z.group.updateMatrixWorld(true); z.model.traverse((m) => { if (!m.isMesh) return; m.isInstancedMesh = true; m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(per * 16), 16); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = null; m.morphTexture = null; m.count = 0; m.frustumCulled = false; ms.push(m); }); return ms; });
  const T = new THREE.Matrix4(), I = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return { size: zs.length * per, meshes: L, set(list) { zs.forEach((z, a) => { const mine = list.filter((_, i) => i % zs.length === a).filter((o) => o && !o.hide).slice(0, per); z.group.visible = mine.length > 0; if (!mine.length) return; z.group.updateMatrixWorld(true);
    for (const m of L[a]) { m.count = mine.length; I.copy(m.matrixWorld).invert(); mine.forEach((o, i) => { T.compose(p.set(o.x, o.y || 0, o.z), q.setFromAxisAngle(up, o.ry || 0), s.setScalar(o.s || 1)); M.multiplyMatrices(I, T).multiply(m.matrixWorld).toArray(m.instanceMatrix.array, i * 16); }); m.instanceMatrix.needsUpdate = true; } }); } };
}
