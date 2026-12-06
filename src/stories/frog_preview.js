// Preview of an original plasticine frog hero («Квакс»): three poses on a studio backdrop. Still only.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { rng, canvasTex } from '../lib.js';
import { Char3D } from '../char3d.js';

export const DURATION = 1;
const sm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
const add = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };

// frog head: wide ellipsoid, big round eyes on top, thin smile, blush, spots
const HA = 0.43, HB = 0.29, HC = 0.36, HY = 0.27;
const onHead = (x, y, lift = 0) => { const k = 1 - (x / HA) ** 2 - ((y - HY) / HB) ** 2; return new THREE.Vector3(x, y, HC * Math.sqrt(Math.max(k, 0)) + lift); };
export function makeFrog(o = {}) {
  o = { skin: '#6cc24a', spot: '#3f8f2e', hoodie: '#f2b632', pants: '#1f8a8a', shoes: '#f4f1ea', sole: '#d23a2a', ...o };
  const ch = new Char3D({ smooth: true, skin: o.skin, coat: o.hoodie, pants: o.pants, shoes: o.shoes, sole: o.sole, shoeStripe: o.sole, coatLen: 0, cuff: o.hoodie });
  ch.skull.visible = false; ch.faceMesh.visible = false; ch.hair.visible = false;
  ch.head.children.forEach((c) => { if (c.isMesh && c !== ch.skull && c !== ch.faceMesh && c.geometry.type === 'IcosahedronGeometry') c.visible = false; }); // ears
  const H = ch.head, skin = ch.M.skin;
  const hg = new THREE.SphereGeometry(1, 48, 32); hg.scale(HA, HB, HC); add(H, hg, skin, 0, HY, 0);
  const white = sm(0xfbfaf4, { roughness: 0.35 }), black = sm(0x15120f, { roughness: 0.2 }), dark = sm(0x2a1a14);
  ch.eyes = [];
  for (const s of [-1, 1]) {
    add(H, new THREE.SphereGeometry(0.135, 32, 20), skin, s * 0.17, 0.5, 0.1); // eye bump
    const eb = add(H, new THREE.SphereGeometry(0.112, 32, 20), white, s * 0.17, 0.52, 0.17);
    const pu = add(eb, new THREE.SphereGeometry(0.066, 24, 16), black, 0, -0.012, 0.098); pu.scale.z = 0.45;
    add(pu, new THREE.SphereGeometry(0.02, 12, 8), white, -0.022, 0.024, 0.06);
    ch.eyes.push(eb);
    const ck = add(H, new THREE.SphereGeometry(0.06, 20, 12), sm(0xf08a8a), 0, 0, 0); ck.position.copy(onHead(s * 0.27, 0.19, -0.012)); ck.scale.set(1.2, 0.7, 0.35); ck.lookAt(ck.position.clone().multiplyScalar(2));
    const n = add(H, new THREE.SphereGeometry(0.012, 10, 8), dark, 0, 0, 0); n.position.copy(onHead(s * 0.045, 0.3, 0.002));
  }
  const pts = []; for (let i = 0; i <= 24; i++) { const x = -0.2 + (i / 24) * 0.4; pts.push(onHead(x, 0.19 + 0.06 * (x / 0.2) ** 2 + (Math.abs(x) > 0.17 ? 0.012 : 0), 0.004)); }
  add(H, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.013, 8), dark, 0, 0, 0);
  const spotM = sm(o.spot); const r = rng(3);
  for (const [x, y] of [[-0.1, 0.44], [0.05, 0.47], [0.24, 0.4], [-0.28, 0.37], [0.0, 0.53]]) { const p = onHead(x, y, -0.008); const sp = add(H, new THREE.SphereGeometry(0.03 + r() * 0.02, 14, 10), spotM, p.x, p.y, p.z * 0.6); sp.scale.set(1, 0.5, 1); }
  // hoodie: hood roll, pocket, drawstrings
  const hm = ch.M.coat;
  const hood = add(ch.spine, new THREE.TorusGeometry(0.2, 0.075, 14, 32), hm, 0, 0.66, -0.04); hood.rotation.x = Math.PI / 2 + 0.35; hood.scale.set(1.05, 1.1, 1);
    for (const s of [-1, 1]) { add(ch.spine, new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8), white, s * 0.05, 0.56, 0.17); add(ch.spine, new THREE.SphereGeometry(0.016, 10, 8), white, s * 0.05, 0.475, 0.17); }
  return ch;
}

export async function init(renderer, W, Hh) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf6d9b8);
  const cam = new THREE.PerspectiveCamera(30, W / Hh, 0.1, 100);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  scene.add(new THREE.HemisphereLight(0xfff4e8, 0xd8b090, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2e0, 2.6); sun.position.set(-4, 8, 7); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 30 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffe0c0, 1.0); rim.position.set(5, 4, -6); scene.add(rim);
  // cyclorama backdrop
  { const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), sm(0xf2c79a, { roughness: 0.95 })); wall.position.set(0, 10, -3); wall.receiveShadow = true; scene.add(wall); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), sm(0xf2c79a, { roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.position.z = 0; floor.receiveShadow = true; scene.add(floor);

  const frogs = [makeFrog(), makeFrog(), makeFrog()];
  const pos = [[-1.15, 0.35, 0.5], [0, 0, 0], [1.15, -0.45, 0.4]];
  frogs.forEach((f, i) => { f.group.position.set(pos[i][0], 0, pos[i][2]); f.group.rotation.y = pos[i][1]; scene.add(f.group); });
  frogs[0].pose({ armL: [0.2, 0.25, 0], elbowL: 1.9, armR: [0.15, 0.15, 0], elbowR: 1.9, head: [0.05, 0.15, 0.08] }); // hands on belly, smug
  frogs[1].pose({ armL: [0.3, 2.5, 0], elbowL: 0.6, armR: [0, 0.12, 0], head: [-0.05, 0, -0.1], spine: [0, 0, 0.04] }); // wave
  frogs[2].pose({ armR: [1.3, 0.1, 0], elbowR: 0.2, armL: [-0.3, 0.1, 0], legR: [0.35, 0.03], legL: [-0.3, 0.03], kneeL: 0.4, spine: [0.08, 0, 0] }); // pointing, walking
  // plasticine material (same recipe as the films)
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const done = new Set(); for (const f of frogs) f.group.traverse((o) => { if (!o.isMesh || o === f.faceMesh) return; o.castShadow = true; const m = o.material; if (done.has(m) || m.roughness < 0.3) return; done.add(m); m.bumpMap = clayBump; m.bumpScale = 5; m.roughness = 0.5; m.needsUpdate = true; });

  // title overlay
  const hud = document.createElement('canvas'); hud.width = W; hud.height = Hh; const g = hud.getContext('2d');
  const tex = new THREE.CanvasTexture(hud); tex.colorSpace = THREE.SRGBColorSpace;
  const hs = new THREE.Scene(), hc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); hs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })));
  const s = W / 1080; g.textAlign = 'center'; g.lineJoin = 'round'; g.font = `800 ${110 * s}px Mont`; g.lineWidth = 18 * s; g.strokeStyle = '#2a1a10'; g.strokeText('КВАКС', W / 2, 150 * s); g.fillStyle = '#ffd21f'; g.fillText('КВАКС', W / 2, 150 * s);
  g.font = `800 ${40 * s}px Mont`; g.lineWidth = 10 * s; g.strokeText('новый главный герой', W / 2, 215 * s); g.fillStyle = '#ffffff'; g.fillText('новый главный герой', W / 2, 215 * s); tex.needsUpdate = true;

  cam.position.set(0, 1.35, 8.4); cam.lookAt(0, 1.18, 0);
  return { render() { renderer.autoClear = true; renderer.render(scene, cam); renderer.autoClear = false; renderer.render(hs, hc); renderer.autoClear = true; } };
}
