// Разметка лица новой модели для src/face5.js: ?ids=роль// Лаборатория мимики: головы моделей в исходной позе, вид спереди, сетка координат. ?ids=businessman,man &wire=1 &side=1 &zoom=grid=1 — вид спереди, высота кадра = 2,4 расстояния между глазами, центр кадра — y = −0,55. Без grid — просто голова; &wire=1 — сетка.
import * as THREE from 'three';
import { castMember } from '../cast.js';
export const DURATION = 4;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8a8f96); scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 2.2)); const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 5); scene.add(key);
  const ids = (QS.get('ids') || 'businessman').split(','), ppl = []; window.FACE = {};
  for (const id of ids) { const c = await castMember(id, { outfit: false, height: 1.8 }); const out = {}; const g = new THREE.Group();
    c.traverse((m) => { if (!m.isSkinnedMesh) return; const hb = m.skeleton.bones.map((b, i) => (/Head(Top_End)?(_\d+)?$|Eye/.test(b.name) ? i : -1)).filter((i) => i >= 0);
      const hi = m.skeleton.bones.findIndex((b) => /Head(_\d+)?$/.test(b.name)); const bone = hi >= 0 ? [0, 0, 0] : null; if (hi < 0) return;
      const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight, U = m.geometry.attributes.uv, p = [], w = [], uv = [], v = new THREE.Vector3(); let n = 0;
      
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[Math.max(0, hi)]); p.push(v.x, v.y, v.z); let s = 0; for (let k = 0; k < 4; k++) if (hb.includes(SI.getComponent(i, k))) s += SW.getComponent(i, k); w.push(s); if (s > 0.5) n++; uv.push(U.getX(i), U.getY(i)); }
      if (!n) return; out[m.name] = { p, w, uv, idx: [...(m.geometry.index?.array || [])], bone, mat: [].concat(m.material).map((x) => x.name), groups: m.geometry.groups };
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', U); if (m.geometry.attributes.color) geo.setAttribute('color', m.geometry.attributes.color); geo.setIndex(m.geometry.index); geo.groups = m.geometry.groups; geo.computeVertexNormals();
      const me = new THREE.Mesh(geo, m.material); g.add(me); me.visible = m.visible; if (QS.get('wire') && !/hair|lash/i.test(m.name)) { const wm = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0030ff, wireframe: true, transparent: true, opacity: 0.5 })); g.add(wm); } });
    if (QS.get('grid')) { const ey = []; for (const k in out) { const o = out[k], ix = o.idx, n = o.w.length; if (!ix.length || /hair|lash|helmet/i.test(k)) continue; const key = new Map(), rep = new Array(n); for (let i = 0; i < n; i++) { const q = [0, 1, 2].map((c) => Math.round(o.p[i * 3 + c] * 500)).join(); if (!key.has(q)) key.set(q, i); rep[i] = key.get(q); }
        const par = rep.map((_, i) => i), fd = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; for (let i = 0; i < ix.length; i += 3) { const a = fd(rep[ix[i]]); par[fd(rep[ix[i + 1]])] = a; par[fd(rep[ix[i + 2]])] = a; }
        const cs = new Map(); for (let i = 0; i < n; i++) { if (o.w[i] < 0.9) continue; const r = fd(rep[i]); if (!cs.has(r)) cs.set(r, []); cs.get(r).push([o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]]); }
        for (const c of cs.values()) { if (c.length < 100 || c.length > 450) continue; const mn = [0, 1, 2].map((a) => Math.min(...c.map((q) => q[a]))), mx = [0, 1, 2].map((a) => Math.max(...c.map((q) => q[a]))), d = mx.map((q, a) => q - mn[a]); if (d[0] / d[1] > 0.75 && d[0] / d[1] < 1.35 && Math.abs(mn[0] + mx[0]) > d[0] * 1.2) ey.push(mn.map((q, a) => (q + mx[a]) / 2)); } }
      ey.sort((a, b) => a[0] - b[0]); console.log(id, JSON.stringify(ey)); g.userData.ey = ey; }
    window.FACE[id] = out; ppl.push(g); g.visible = false; scene.add(g);
    // рамка головы
    let y1 = -1e9, zmax = -1e9, bx = null; for (const k in out) { const o = out[k]; if (/hair|hat|helmet|lash/i.test(k)) continue; for (let i = 0; i < o.w.length; i++) if (o.w[i] > 0.9) { y1 = Math.max(y1, o.p[i * 3 + 1]); zmax = Math.max(zmax, o.p[i * 3 + 2]); } bx = bx || o.bone; }
    g.userData = { ...g.userData, y1, by: bx[1], bx: bx[0], bz: bx[2], zmax, H: y1 - bx[1] }; out._f = g.userData; }
  const cam = new THREE.OrthographicCamera(); renderer.setScissorTest(true);
  const cv = document.createElement('div');
  return { render() { const n = ppl.length; ppl.forEach((g, i) => { ppl.forEach((q) => q.visible = q === g); const f = g.userData, s = f.H, w = W / n, cy = f.by + s * +(QS.get('cy') ?? 0.42), hh = s * 0.5 / +(QS.get('zoom') || 1);
      Object.assign(cam, { left: -hh * w / H, right: hh * w / H, top: hh, bottom: -hh, near: -s * 5, far: s * 5 }); if (f.ey && f.ey.length === 2) { const D = Math.hypot(...f.ey[0].map((q, c) => q - f.ey[1][c])), h2 = 1.2 * D; Object.assign(cam, { left: -h2 * w / H, right: h2 * w / H, top: h2, bottom: -h2 }); cam.updateProjectionMatrix(); const mx = (f.ey[0][0] + f.ey[1][0]) / 2, my = (f.ey[0][1] + f.ey[1][1]) / 2 - 0.55 * D; cam.position.set(mx, my, s * 2); cam.lookAt(mx, my, 0); renderer.setViewport(i * w, 0, w, H); renderer.setScissor(i * w, 0, w, H); renderer.render(scene, cam); return; } cam.updateProjectionMatrix(); const a = +(QS.get('yaw') || 0); cam.position.set(f.bx + Math.sin(a) * s, cy, f.bz + s * 0.5 * (a ? 1 : 0) + Math.cos(a) * s * 0.01); cam.lookAt(f.bx, cy, f.bz + s * 0.5 * (a ? 1 : 0) + (a ? 0 : -1));
      renderer.setViewport(i * w, 0, w, H); renderer.setScissor(i * w, 0, w, H); renderer.render(scene, cam); }); } };
}
