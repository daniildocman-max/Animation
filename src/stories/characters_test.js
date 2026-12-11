// Превью готовых 3D-персонажей (src/characters.js): ?ids=a,b,c (по умолчанию — 10 «городских» людей), ?anim=Walk
// 0–3 c Idle, 3–7 c Walk, 7–9 c Run, 9–11 c Victory/Punch/PickUp (по очереди)
import * as THREE from 'three';
import { realEnv, realReady } from '../real.js';
import { loadCharacter, charactersReady } from '../characters.js';
export const DURATION = 11;
const QS = new URLSearchParams(location.search);
const DEF = ['Casual_Male', 'Casual_Female', 'Casual2_Male', 'Casual3_Female', 'Suit_Male', 'Doctor_Female_Young', 'Worker_Male', 'OldClassy_Female', 'OldClassy_Male', 'Casual_Bald'];
const SK = ['fair', 'light', 'medium', 'fair', 'tan', 'light', 'brown', 'fair', 'light', 'dark'];
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); await realEnv(renderer, scene, { intensity: 0.9 }); scene.background = new THREE.Color(0x9aa6b4);
  scene.fog = new THREE.Fog(0x9aa6b4, 18, 45);
  const sun = new THREE.DirectionalLight(0xfff2e0, 2.4); sun.position.set(4, 8, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6 }); sun.shadow.bias = -0.0004; scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x6a5f50, 0.7));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x8c8f86, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const ids = QS.get('ids') ? QS.get('ids').split(',') : DEF;
  const n = ids.length, per = +(QS.get('per') || (n > 10 ? Math.ceil(n / 2) : n));
  const chars = await Promise.all(ids.map((id, i) => loadCharacter(id, { height: 1.62 + ((i * 37) % 7) * 0.035, skin: SK[i % SK.length] })));
  chars.forEach((c, i) => { const row = Math.floor(i / per), col = i % per; c.position.set((col - (per - 1) / 2) * 0.95 + row * 0.45, 0, row * -2.2); scene.add(c); });
  await charactersReady(); await realReady();
  const c = (QS.get('cam') || '0,1.6,8.6,0,0.85,0,34').split(',').map(Number); const cam = new THREE.PerspectiveCamera(c[6], W / H, 0.1, 200); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]);
  const acts = ['Victory', 'Punch', 'PickUp', 'Victory', 'RecieveHit'];
  return { render(t) {
    chars.forEach((ch, i) => { const ph = i * 0.37;
      if (QS.get('anim')) ch.anim(QS.get('anim'), t + ph);
      else if (t < 3) ch.anim('Idle', t + ph);
      else if (t < 7) ch.anim('Walk', t + ph, { mix: 'Idle', k: Math.max(0, 1 - (t - 3) / 0.3) });
      else if (t < 9) ch.anim('Run', t + ph, { mix: 'Walk', mixT: t + ph, k: Math.max(0, 1 - (t - 7) / 0.3) });
      else ch.anim(acts[i % acts.length], t - 9, { loop: false, mix: 'Run', mixT: t + ph, k: Math.max(0, 1 - (t - 9) / 0.25) });
      ch.rotation.y = t < 3 ? Math.sin(t * 1.2 + i) * 0.25 : 0; });
    renderer.render(scene, cam); } };
}
