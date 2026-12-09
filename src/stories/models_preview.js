// Каталог-превью библиотеки моделей: ?page=N (по 12 моделей), ?ids=a,b,c
import * as THREE from 'three';
import { realEnv } from '../real.js';
import { loadModel, modelCatalog } from '../models.js';
export const DURATION = 1;
const QS = new URLSearchParams(location.search);
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); await realEnv(renderer, scene); scene.background = new THREE.Color(0x8a8f96);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 6, 5); scene.add(sun);
  const cat = await modelCatalog(); const all = Object.keys(cat); const per = 12; const pg = +(QS.get('page') || 0);
  const ids = QS.get('ids') ? QS.get('ids').split(',') : all.slice(pg * per, pg * per + per);
  // each model in its own viewport (3x4 grid), auto-framed
  const cells = []; for (const id of ids) { const m = await loadModel(id); const s = new THREE.Scene(); s.environment = scene.environment; s.background = scene.background; s.add(m, sun.clone(), new THREE.HemisphereLight(0xffffff, 0x666666, 0.6));
    const sz = m.userData.size; const r = Math.max(sz.x, sz.y, sz.z) * 0.62; const cam = new THREE.PerspectiveCamera(30, (W / 3) / (H / 4), r * 0.05, r * 40); const d = r / Math.tan(THREE.MathUtils.degToRad(15)) * 1.05;
    cam.position.set(d * 0.55, sz.y * 0.5 + d * 0.35, d * 0.75); cam.lookAt(0, sz.y * 0.5, 0); cells.push({ s, cam, id, sz }); }
  const lab = document.createElement('canvas'); lab.width = W; lab.height = H; const hud = new THREE.Scene(); const tx = new THREE.CanvasTexture(lab); tx.colorSpace = THREE.SRGBColorSpace; hud.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, toneMapped: false }))); const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return { render() { renderer.setScissorTest(true); const cw = W / 3, ch = H / 4; const g = lab.getContext('2d'); g.clearRect(0, 0, W, H); g.font = `700 ${Math.round(W / 40)}px sans-serif`; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3;
      cells.forEach((c, i) => { const x = (i % 3) * cw, y = H - (Math.floor(i / 3) + 1) * ch; renderer.setViewport(x, y, cw, ch); renderer.setScissor(x, y, cw, ch); renderer.render(c.s, c.cam);
        const t = `${c.id} (${c.sz.x.toFixed(2)}×${c.sz.y.toFixed(2)}×${c.sz.z.toFixed(2)} м)`; g.strokeText(t, x + 8, H - y - ch + 26); g.fillText(t, x + 8, H - y - ch + 26); });
      renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setScissorTest(false); tx.needsUpdate = true; const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(hud, oc); renderer.autoClear = ac; } };
}
