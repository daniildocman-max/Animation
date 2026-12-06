// Preview of an original plasticine frog hero («Квакс» v2): full body + three facial expressions. Still only.
// makeFrog() is reusable in stories: Char3D with a frog head, amber eyes with lids (setLids), mouth shapes (setMouth), frog hands, striped tee, shorts.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { rng, canvasTex } from '../lib.js';
import { Char3D } from '../char3d.js';

export const DURATION = 1;
const sm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
const add = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
const tube = (pts, r, m, p) => add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 10), m);

// head ellipsoid (head-group space)
const HA = 0.45, HB = 0.265, HC = 0.37, HY = 0.31;
const onHead = (x, y, lift = 0) => { const k = 1 - (x / HA) ** 2 - ((y - HY) / HB) ** 2; return new THREE.Vector3(x, y, HC * Math.sqrt(Math.max(k, 0)) + lift); };

export function makeFrog(o = {}) {
  o = { skin: '#5fbf3c', belly: '#e6e59a', spot: '#3c8a2a', iris: '#e8a21c', tee: ['#23355e', '#f1ead8'], shorts: '#b8945c', shoes: '#e2372b', sole: '#f6f2ea', ...o };
  const ch = new Char3D({ smooth: true, skin: o.skin, coat: o.tee[0], pants: o.shorts, shoes: o.shoes, sole: o.sole, shoeStripe: o.sole, coatLen: 0 });
  const H = ch.head, skin = ch.M.skin;
  for (const c of [...H.children]) if (c.isMesh) c.visible = false; ch.hair.visible = false; ch.faceMesh.visible = false;
  // head: wide flat skull + pale jaw/throat
  const hg = new THREE.SphereGeometry(1, 56, 36); hg.scale(HA, HB, HC); add(H, hg, skin, 0, HY, 0);
  const jg = new THREE.SphereGeometry(1, 48, 28); jg.scale(HA * 0.9, 0.15, HC * 0.9); add(H, jg, sm(o.belly), 0, 0.17, 0.035);
  const dark = sm(0x2b1712, { roughness: 0.4 });
  for (const s of [-1, 1]) add(H, new THREE.SphereGeometry(0.011, 10, 8), dark).position.copy(onHead(s * 0.05, 0.33));
  const spotM = sm(o.spot); const r = rng(5);
  for (const [x, y] of [[-0.12, 0.47], [0.07, 0.5], [0.27, 0.41], [-0.3, 0.38], [0.15, 0.37], [-0.02, 0.44]]) { const p = onHead(x, y, -0.006); const sp = add(H, new THREE.SphereGeometry(0.024 + r() * 0.018, 14, 10), spotM); sp.position.copy(p); sp.lookAt(p.clone().multiplyScalar(2)); sp.scale.set(1, 1, 0.5); }
  // eyes: skin turrets, white ball, amber iris, horizontal pupil, highlight, upper/lower lids
  const white = sm(0xfdfcf6, { roughness: 0.25 }); white.userData.noClay = true;
  const irisM = sm(o.iris, { roughness: 0.2 }); irisM.userData.noClay = true;
  const pupM = sm(0x0d0a08, { roughness: 0.1 }); pupM.userData.noClay = true;
  const hiM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  ch.eyeBalls = []; ch.lids = []; ch.lowLids = [];
  for (const s of [-1, 1]) {
    const E = new THREE.Group(); E.position.set(s * 0.2, 0.53, 0.17); E.rotation.y = s * 0.12; H.add(E);
    add(E, new THREE.SphereGeometry(0.135, 36, 24), skin, 0, -0.03, -0.05);
    const ball = new THREE.Group(); ball.position.set(0, 0.01, 0.04); E.add(ball);
    add(ball, new THREE.SphereGeometry(0.112, 36, 24), white);
    const iris = add(ball, new THREE.SphereGeometry(0.07, 28, 18), irisM, 0, 0, 0.085); iris.scale.z = 0.45;
    const pup = add(iris, new THREE.SphereGeometry(0.045, 20, 12), pupM, 0, 0, 0.075); pup.scale.set(1.25, 0.72, 0.5);
    add(iris, new THREE.SphereGeometry(0.017, 12, 8), hiM, -0.026, 0.026, 0.11);
    ch.eyeBalls.push(ball);
    const lid = add(E, new THREE.SphereGeometry(0.121, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), skin, 0, 0.01, 0.04);
    const lr = add(lid, new THREE.TorusGeometry(0.119, 0.012, 10, 48), skin); lr.rotation.x = Math.PI / 2;
    ch.lids.push(lid);
    const low = add(E, new THREE.SphereGeometry(0.121, 36, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin, 0, 0.01, 0.04);
    const lr2 = add(low, new THREE.TorusGeometry(0.119, 0.01, 10, 48), skin); lr2.rotation.x = Math.PI / 2;
    ch.lowLids.push(low);
  }
  // up: -1.15 open … 0 half … 1.5 closed; low: 1.2 open … 0 half; tilt: inner-corner tilt (angry > 0 / sad < 0); look: [x, y]
  ch.setLids = (up = -1.15, low = 1.25, tilt = 0, look = [0, 0]) => {
    ch.lids.forEach((l, i) => { const s = i ? 1 : -1; l.rotation.set(up, 0, s * tilt, 'ZXY'); });
    ch.lowLids.forEach((l) => l.rotation.set(low, 0, 0));
    ch.eyeBalls.forEach((b) => b.rotation.set(-look[1], look[0], 0));
  };
  ch.setMouth = (shape = 'smile') => {
    if (ch.mouth) H.remove(ch.mouth); if (ch.mouthO) { H.remove(ch.mouthO); ch.mouthO = null; }
    const pts = [];
    for (let i = 0; i <= 30; i++) { const u = i / 30, x = (u - 0.5) * 0.74, e = Math.abs(x) / 0.37; let y = 0.2 + 0.035 * e * e + (e > 0.9 ? (e - 0.9) * 0.25 : 0);
      if (shape === 'grin') y = 0.19 + 0.07 * e * e; if (shape === 'smirk') y = 0.2 + (x > 0 ? 0.08 * e * e : 0.008 * e); if (shape === 'o') y = 0.2 + 0.01 * e; if (shape === 'frown') y = 0.215 - 0.035 * e * e;
      pts.push(onHead(x, y, 0.002)); }
    ch.mouth = tube(pts, 0.011, dark, H);
    if (shape === 'o') { const m = add(H, new THREE.SphereGeometry(1, 28, 16), sm(0x2a0c0c, { roughness: 0.5 })); m.userData = {}; const p = onHead(0, shape === 'o' ? 0.16 : 0.19, 0.0); m.position.copy(p); m.lookAt(p.clone().multiplyScalar(2)); m.scale.set(shape === 'o' ? 0.075 : 0.17, shape === 'o' ? 0.065 : 0.05, 0.035); ch.mouthO = m; }
  };
  // body: striped tee with short sleeves, green forearms/shins, socks, frog hands
  const stripes = canvasTex(256, 256, (g, w, h) => { g.fillStyle = o.tee[0]; g.fillRect(0, 0, w, h); g.fillStyle = o.tee[1]; for (let i = 0; i < 4; i++) g.fillRect(0, i * 64 + 24, w, 20); }, [1, 2.2]);
  ch.M.coat.map = stripes; ch.M.coat.color.set(0xffffff);
  ch.elbows.forEach((el) => el.children.forEach((c) => { if (c.isMesh) { if (c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.height < 0.1) c.visible = false; else c.material = skin; } }));
  const cuffM = sm(o.tee[1]); ch.arms.forEach((sh) => add(sh, new THREE.CylinderGeometry(0.093, 0.098, 0.06, 22), cuffM, 0, -0.3, 0));
  const sockM = sm(0xf6f2ea); ch.knees.forEach((kn) => { kn.children.forEach((c) => { if (c.isMesh) c.material = skin; }); add(kn, new THREE.CylinderGeometry(0.1, 0.104, 0.09, 22), sockM, 0, -0.38, 0); });
  ch.legs.forEach((th) => add(th, new THREE.CylinderGeometry(0.117, 0.124, 0.1, 22), ch.M.pants, 0, -0.42, 0));
  ch.hands.forEach((hd, i) => { hd.children.forEach((c) => (c.visible = false)); const s = i ? 1 : -1;
    const palm = add(hd, new THREE.SphereGeometry(0.058, 22, 14), skin, 0, -0.045, 0); palm.scale.set(1.05, 1.1, 0.62);
    for (const [a, l] of [[-0.42, 0.075], [0, 0.085], [0.42, 0.075]]) { const f = new THREE.Group(); f.position.set(Math.sin(a) * 0.035, -0.085, 0.005); f.rotation.z = a; hd.add(f);
      add(f, new THREE.CylinderGeometry(0.014, 0.016, l, 10), skin, 0, -l / 2, 0); add(f, new THREE.SphereGeometry(0.023, 14, 10), skin, 0, -l, 0).scale.set(1, 0.8, 0.85); }
    const th = new THREE.Group(); th.position.set(-s * 0.045, -0.04, 0.025); th.rotation.set(0.4, 0, -s * 0.9); hd.add(th);
    add(th, new THREE.CylinderGeometry(0.013, 0.015, 0.05, 10), skin, 0, -0.025, 0); add(th, new THREE.SphereGeometry(0.02, 12, 8), skin, 0, -0.05, 0); });
  add(ch.spine, new THREE.TorusGeometry(0.15, 0.03, 12, 32), cuffM, 0, 0.64, 0).rotation.x = Math.PI / 2; // collar
  add(ch.spine, new THREE.CylinderGeometry(0.15, 0.16, 0.2, 24), skin, 0, 0.74, 0); add(H, new THREE.SphereGeometry(0.2, 24, 16), sm(o.belly), 0, 0.08, 0.02).scale.set(1.2, 0.6, 1);
  ch.setLids(); ch.setMouth('smile'); return ch;
}

export function clayify(objs) {
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.5)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.22)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(50,50,50,0.3)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const done = new Set();
  for (const f of objs) f.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; const m = o.material; if (done.has(m) || m.userData.noClay || m.isMeshBasicMaterial || m.transparent) return; done.add(m); m.bumpMap = clayBump; m.bumpScale = 3.2; m.roughness = 0.52; m.needsUpdate = true; });
}

export async function init(renderer, W, Hh) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene();
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4; }
  scene.add(new THREE.HemisphereLight(0xfff6ee, 0xb8a6d8, 1.0));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6); key.position.set(-3, 6, 6); key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2, near: 1, far: 40 }); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.015; scene.add(key);
  const rim = new THREE.DirectionalLight(0xd8e4ff, 1.6); rim.position.set(4, 4, -5); scene.add(rim);
  const grad = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b9b2ec'); gr.addColorStop(1, '#ece6fb'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(120, 12), new THREE.MeshStandardMaterial({ map: grad, roughness: 1 })); wall.position.set(30, 6, -2.5); wall.receiveShadow = true; scene.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 12), sm(0xddd5f6, { roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.set(30, 0, 3.5); floor.receiveShadow = true; scene.add(floor);

  const hero = makeFrog(); scene.add(hero.group); hero.group.rotation.y = -0.28;
  hero.pose({ armL: [0.35, 2.55, 0.2], elbowL: 0.55, armR: [0.1, 0.18, 0], elbowR: 0.35, head: [0.02, 0.1, -0.08], spine: [0, 0.05, 0.03], legR: [-0.06, 0.06], legL: [0.08, 0.04] });
  hero.setLids(-1.15, 1.25, 0, [0.12, 0.05]); hero.setMouth('grin');
  const ex = [
    { x: 20, lids: [-0.3, 1.25, -0.3, [0.3, 0]], mouth: 'smirk', label: 'хитрый' },
    { x: 30, lids: [-1.5, 1.5, 0, [0, 0.05]], mouth: 'o', label: 'в шоке' },
    { x: 40, lids: [-0.55, 1.25, 0.45, [0, -0.1]], mouth: 'frown', label: 'злой' },
  ].map((e) => { const f = makeFrog(); f.group.position.x = e.x; scene.add(f.group); f.setLids(...e.lids); f.setMouth(e.mouth);
    const l = new THREE.DirectionalLight(0xfff0dc, 2.4); l.position.set(e.x - 3, 6, 6); scene.add(l); l.target.position.set(e.x, 1.9, 0); scene.add(l.target);
    const c = new THREE.PerspectiveCamera(22, 1, 0.1, 50); c.position.set(e.x + 0.3, 2.12, 2.6); c.lookAt(e.x, 2.07, 0); return { ...e, f, c }; });
  clayify([hero.group, ...ex.map((e) => e.f.group)]);

  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100); cam.position.set(0.25, 1.45, 6.3); cam.lookAt(0.05, 1.45, 0);
  const hud = document.createElement('canvas'); hud.width = W; hud.height = Hh; const g = hud.getContext('2d');
  const tex = new THREE.CanvasTexture(hud); tex.colorSpace = THREE.SRGBColorSpace;
  const hs = new THREE.Scene(), hc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); hs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })));
  const s = W / 1080; const TOP = Math.round(Hh * 0.7), PAD = Math.round(22 * s), CW = Math.round((W - PAD * 4) / 3);
  const txt = (t, x, y, size, fill) => { g.font = `800 ${size * s}px Mont`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * s * 0.2; g.strokeStyle = '#26183a'; g.strokeText(t, x, y); g.fillStyle = fill; g.fillText(t, x, y); };
  txt('КВАКС', W / 2, 140 * s, 120, '#9be15d'); txt('главный герой канала', W / 2, 205 * s, 40, '#ffffff');
  ex.forEach((e, i) => { const x = PAD + i * (CW + PAD); g.lineWidth = 8 * s; g.strokeStyle = '#ffffff'; g.beginPath(); g.roundRect(x, TOP + PAD, CW, CW, 28 * s); g.stroke(); txt(e.label, x + CW / 2, TOP + PAD + CW - 24 * s, 40, '#ffd21f'); });
  tex.needsUpdate = true;

  return { render() {
    renderer.setScissorTest(true); renderer.autoClear = false; renderer.setClearColor(0xc9c1f0, 1);
    renderer.setViewport(0, 0, W, Hh); renderer.setScissor(0, 0, W, Hh); renderer.clear();
    cam.aspect = W / TOP; cam.updateProjectionMatrix(); renderer.setViewport(0, Hh - TOP, W, TOP); renderer.setScissor(0, Hh - TOP, W, TOP); renderer.render(scene, cam);
    ex.forEach((e, i) => { const x = PAD + i * (CW + PAD), y = Hh - (TOP + PAD + CW); renderer.setViewport(x, y, CW, CW); renderer.setScissor(x, y, CW, CW); renderer.render(scene, e.c); });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, Hh); renderer.render(hs, hc); renderer.autoClear = true; } };
}
