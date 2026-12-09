// Style samples for the second channel: one scene (hero on a street, tornado behind) in 4 looks.
// ?story=stories/styles&look=comic|diorama|lowpoly|flat2d   (still frames only)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { rng, canvasTex } from '../lib.js';
import { Char3D } from '../char3d.js';
import { makeTornado, makeTree, makeHouse, makeCar, makeLamp } from './tornado_models.js';

export const DURATION = 1;
const QS = new URLSearchParams(location.search);
const LOOK = QS.get('look') || 'comic';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function init(renderer, W, H) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const s = W / 1080;
  const hud = document.createElement('canvas'); hud.width = W; hud.height = H; const g = hud.getContext('2d');
  const hudTex = new THREE.CanvasTexture(hud); hudTex.colorSpace = THREE.SRGBColorSpace;
  const hudScene = new THREE.Scene(); const hudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  hudScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, toneMapped: false })));

  // ---------------- 2D vector look: everything painted on canvas ----------------
  if (LOOK === 'flat2d') {
    return { render() { drawFlat2D(g, W, H, s); hudTex.needsUpdate = true; renderer.autoClear = true; renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(hudScene, hudCam); } };
  }

  // ---------------- shared 3D scene ----------------
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.05, 2000);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-10, 20, 14); sun.castShadow = !QS.get('nosh'); sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 80 }); sun.shadow.bias = -0.0005; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x8a7a60, 1.0); scene.add(hemi);
  const world = new THREE.Group(); scene.add(world);
  const hero = new Char3D({ smooth: LOOK !== 'lowpoly', coat: '#ffb21f', pants: '#2f4f8f', shoes: '#f2f2f2', sole: '#d8302a', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#ffb21f', shoeStripe: '#d8302a' });
  hero.group.scale.setScalar(0.74); world.add(hero.group);
  hero.pose({ armR: [0.5, 0.35, 0.3], elbowR: 1.9, armL: [0.5, -0.35, -0.3], elbowL: 1.9, spine: [-0.08, 0, 0], head: [-0.12, 0.15, 0], legR: [0.15, 0.08], legL: [-0.1, 0.08], kneeR: 0.2 });
  hero.setFace({ eyes: 'wide', mouth: 'scream', brow: 'up' });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x7aa84a })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(400, 6), new THREE.MeshStandardMaterial({ color: 0x55585e })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, -6); road.receiveShadow = true;
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(400, 5), new THREE.MeshStandardMaterial({ color: 0xc9c2b4 })); walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.012, -0.5); walk.receiveShadow = true;
  const props = new THREE.Group(); world.add(props);
  const add = (o, x, z, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; props.add(o); return o; };
  const house = (w, d, h, wc, rc, seed, x, z) => { const o = makeHouse(w, d, h, wc, rc, seed); o.traverse((m) => { if (m.isMesh && m.material.map) { m.material = new THREE.MeshStandardMaterial({ color: m.geometry.type === 'ExtrudeGeometry' ? rc : wc, roughness: 0.85 }); } }); add(o, x, z); };
  house(6, 5, 3.2, 0xf2d8b0, 0xb8432e, 1, -6.5, -13); house(5.5, 5, 3.0, 0xbfe0d0, 0x4a5a78, 2, 1.5, -13.5); house(6, 5, 3.2, 0xf0c8d8, 0x8a3a3a, 3, 9, -13);
  add(makeCar(0xd83a2a), -3.2, -5.2); add(makeLamp(), 2.6, -2.6);
  const trees = [[-9.5, -3.5, 4.6], [5.8, -3.2, 4.2], [-14, -16, 5.4], [14, -16, 5]];
  for (const [x, z, h] of trees) add(LOOK === 'lowpoly' ? lowTree(h, x * 7) : makeTree(h, Math.abs(x * 13) | 0), x, z);
  const tor = makeTornado(); const TU = tor.userData.U; TU.time.value = 3.0; world.add(tor);
  props.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  hero.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a6a72) }, hor: { value: new THREE.Color(0xb8c0b8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 vP; void main(){ gl_FragColor = vec4(mix(hor, top, smoothstep(0.0, 0.5, vP.y)), 1.0); }' }));
  scene.add(sky);
  const composer = new EffectComposer(renderer); composer.setPixelRatio(1); composer.setSize(W, H); composer.addPass(new RenderPass(scene, cam));
  let drawHUD = () => {};
  const tornadoAt = (x, z, sc = 1) => { tor.position.set(x, 0, z); tor.scale.setScalar(sc); };

  if (LOOK === 'comic') {
    // toon materials (3 bands) + black ink outlines + halftone in the shadows + paper grain
    const grad = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 3, 1); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
    const pal = (c) => { const k = new THREE.Color(c); const hsl = {}; k.getHSL(hsl); return k.setHSL(hsl.h, Math.min(1, hsl.s * 1.35), hsl.l); };
    const toonify = (root) => root.traverse((o) => { if (!o.isMesh || o.userData.ink || o.material.isShaderMaterial || o === hero.faceMesh) return; const m = o.material; if (m.transparent) return;
      o.material = new THREE.MeshToonMaterial({ color: pal(m.color ?? 0xffffff), gradientMap: grad });
      inks.push(o); }); const inks = []; const addInks = () => { for (const o of inks) { const ol = new THREE.Mesh(o.geometry, inkMat); ol.userData.ink = true; o.add(ol); } inks.length = 0; };
    const inkMat = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.BackSide });
    inkMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); vec3 nrm = normalize(normalMatrix * normal); mvPosition.xyz += nrm * (0.012 * -mvPosition.z * 0.35); gl_Position = projectionMatrix * mvPosition;'); };
    for (const m of [ground, road, walk]) { m.material = new THREE.MeshToonMaterial({ color: pal(m.material.color), gradientMap: grad }); scene.add(m); }
    toonify(props); toonify(hero.group); addInks();
    sky.material.uniforms.top.value.set(0x3a8ad8); sky.material.uniforms.hor.value.set(0xffe08a);
    hemi.intensity = 1.2; sun.intensity = 3.0; renderer.toneMapping = THREE.NoToneMapping;
    tornadoAt(4, -60, 0.9); TU.light.value = 0.85;
    hero.group.position.set(-0.4, 0, 1.2); hero.group.rotation.y = 0.25; cam.position.set(0.1, 1.15, 4.4); cam.lookAt(-0.2, 2.1, -3); cam.fov = 55; cam.updateProjectionMatrix();
    composer.addPass(new OutputPass());
    composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(W, H) } }, vertexShader: VS,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114));
          vec2 p = vUv * res; mat2 r = mat2(0.707,-0.707,0.707,0.707); vec2 q = r * p / (9.0 * res.x / 1080.0); vec2 f = fract(q) - 0.5;
          float dotR = clamp((0.62 - l) * 1.3, 0.0, 0.75); float d = smoothstep(dotR, dotR - 0.08, length(f));
          c = mix(c, c * 0.35, d * step(0.02, dotR));
          c = floor(c * 6.0 + 0.5) / 6.0 * 0.5 + c * 0.5;
          c *= mix(0.94, 1.0, h(floor(p / 2.0)));  c = mix(c, c * vec3(1.03, 1.0, 0.92), 0.6);
          gl_FragColor = vec4(c, 1.0); }` }));
    drawHUD = () => {
      // panel frame
      g.fillStyle = '#f7f1e3'; g.fillRect(0, 0, W, H); g.clearRect(28 * s, 28 * s, W - 56 * s, H - 56 * s); g.strokeStyle = '#111'; g.lineWidth = 10 * s; g.strokeRect(28 * s, 28 * s, W - 56 * s, H - 56 * s);
      // caption box
      g.save(); g.translate(60 * s, 70 * s); g.fillStyle = '#ffe14a'; g.fillRect(0, 0, 560 * s, 110 * s); g.lineWidth = 7 * s; g.strokeRect(0, 0, 560 * s, 110 * s);
      g.fillStyle = '#111'; g.font = `italic 800 ${46 * s}px Mont`; g.textBaseline = 'middle'; g.fillText('ТЕМ ВРЕМЕНЕМ...', 26 * s, 57 * s); g.restore();
      // burst "БЕГИ!"
      g.save(); g.translate(W * 0.70, H * 0.30); g.rotate(-0.12); g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = (i % 2 ? 150 : 225) * s; g.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.8); } g.closePath();
      g.fillStyle = '#e8302a'; g.fill(); g.lineWidth = 9 * s; g.strokeStyle = '#111'; g.stroke(); g.font = `italic 800 ${110 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 20 * s; g.strokeText('БЕГИ!', 0, 6 * s); g.fillStyle = '#ffe14a'; g.fillText('БЕГИ!', 0, 6 * s); g.restore();
      // speech bubble
      g.save(); g.translate(W * 0.30, H * 0.47); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.ellipse(0, 0, 200 * s, 95 * s, 0, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(40 * s, 80 * s); g.lineTo(120 * s, 190 * s); g.lineTo(100 * s, 70 * s); g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, 0, 196 * s, 91 * s, 0, 0, 7); g.fill();
      g.fillStyle = '#111'; g.font = `italic 800 ${58 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ОН СТОИТ?!', 0, 4 * s); g.restore();
      // subtitle in a white box
      const str = 'НЕПОДВИЖНЫЙ'; g.font = `italic 800 ${76 * s}px Mont`; const w = g.measureText(str).width + 60 * s; g.save(); g.translate(W / 2, H * 0.83); g.rotate(-0.02);
      g.fillStyle = '#fff'; g.fillRect(-w / 2, -55 * s, w, 110 * s); g.lineWidth = 7 * s; g.strokeStyle = '#111'; g.strokeRect(-w / 2, -55 * s, w, 110 * s); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, 4 * s); g.restore();
    };
  }

  if (LOOK === 'diorama') {
    // the whole scene is a small round island on a table, seen from above with tilt-shift blur
    scene.remove(sky); scene.background = new THREE.Color(0xf3e6d6);
    const seen = new Set(); const pastel = (root) => root.traverse((o) => { if (!o.isMesh || o.material.isShaderMaterial || o === hero.faceMesh) return; const m = o.material; if (!m.color || seen.has(m)) return; seen.add(m); m.color = m.color.clone().lerp(new THREE.Color(0xffffff), 0.22); m.roughness = 0.65; m.metalness = 0; });
    pastel(props); pastel(hero.group);
    world.scale.setScalar(0.5); hero.group.scale.setScalar(1.5); const R = 8.2; const island = new THREE.Group(); scene.add(island);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.6, 96), new THREE.MeshStandardMaterial({ color: 0x9ccf7a, roughness: 0.9 })); top.position.y = -0.3; top.receiveShadow = true; island.add(top);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.92, 3.4, 96), new THREE.MeshStandardMaterial({ color: 0xb88a62, roughness: 1 })); soil.position.y = -2.3; soil.castShadow = true; island.add(soil);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.985, R * 0.97, 0.5, 96), new THREE.MeshStandardMaterial({ color: 0x8a6448 })); stripe.position.y = -2.9; island.add(stripe);
    const roadD = new THREE.Mesh(new THREE.BoxGeometry(2 * R * 0.93, 0.05, 2.5), new THREE.MeshStandardMaterial({ color: 0x9a9ca4 })); roadD.position.set(0, 0.02, -3); roadD.receiveShadow = true; island.add(roadD);
    const walkD = new THREE.Mesh(new THREE.BoxGeometry(2 * R * 0.95, 0.05, 1.8), new THREE.MeshStandardMaterial({ color: 0xe8e0d0 })); walkD.position.set(0, 0.03, -0.6); walkD.receiveShadow = true; island.add(walkD);
    const table = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0xe9d6bf, roughness: 0.9 })); table.rotation.x = -Math.PI / 2; table.position.y = -4; table.receiveShadow = true; scene.add(table);
    props.children.forEach((o) => { if (Math.hypot(o.position.x, o.position.z) * 0.5 > R - 1.2) o.visible = false; });
    tornadoAt(7, -17, 0.17); TU.light.value = 1.5; TU.fogCol.value.set(0xd8d0c8);
    hero.group.position.set(-1.0, 0, 3.0); hero.group.rotation.y = 0.15;
    sun.position.set(-14, 30, 18); sun.intensity = 1.9; Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 100 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.radius = 6;
    hemi.color.set(0xfff4e8); hemi.groundColor.set(0xd8c0a0); hemi.intensity = 1.0;
    cam.fov = 21; cam.updateProjectionMatrix(); cam.position.set(7, 39, 64); cam.lookAt(0, -1.0, -0.5);
    composer.addPass(new OutputPass());
    composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(W, H) } }, vertexShader: VS,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; varying vec2 vUv;
        void main(){ float b = smoothstep(0.2, 0.48, abs(vUv.y - 0.5)) * 5.0 * res.x / 1080.0; vec3 c = vec3(0.0); float wsum = 0.0;
          for (int i = -4; i <= 4; i++) for (int j = -4; j <= 4; j++) { vec2 o = vec2(float(i), float(j)) * b / res; float w = exp(-float(i*i+j*j) / 10.0); c += texture2D(tDiffuse, vUv + o).rgb * w; wsum += w; }
          c /= wsum; c = mix(vec3(dot(c, vec3(0.333))), c, 1.12); c = pow(c, vec3(0.97)); gl_FragColor = vec4(c, 1.0); }` }));
    drawHUD = () => {
      g.font = `800 ${50 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const pill = (str, x, y, bg, fg, size) => { g.font = `800 ${size * s}px Mont`; const w = g.measureText(str).width + size * 1.1 * s; g.fillStyle = 'rgba(80,60,40,0.18)'; g.beginPath(); g.roundRect(x - w / 2, y - size * 0.75 * s + 6 * s, w, size * 1.5 * s, size * 0.75 * s); g.fill();
        g.fillStyle = bg; g.beginPath(); g.roundRect(x - w / 2, y - size * 0.75 * s, w, size * 1.5 * s, size * 0.75 * s); g.fill(); g.fillStyle = fg; g.fillText(str, x, y + 2 * s); };
      pill('ШАГ 1', W / 2, H * 0.085, '#ff8a6a', '#ffffff', 44);
      g.fillStyle = '#5a4a3a'; g.font = `800 ${62 * s}px Mont`; g.fillText('Найдите укрытие', W / 2, H * 0.145);
      // label with dot pointing at the tornado
      g.strokeStyle = '#5a4a3a'; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(W * 0.69, H * 0.33); g.lineTo(W * 0.69, H * 0.25); g.stroke(); g.fillStyle = '#5a4a3a'; g.beginPath(); g.arc(W * 0.69, H * 0.33, 8 * s, 0, 7); g.fill();
      pill('торнадо', W * 0.69, H * 0.235, '#ffffff', '#5a4a3a', 40);
      g.fillStyle = '#ffffff'; g.font = `800 ${80 * s}px Mont`; g.shadowColor = 'rgba(90,60,40,0.45)'; g.shadowBlur = 16 * s; g.shadowOffsetY = 5 * s; g.fillText('неподвижный', W / 2, H * 0.8); g.shadowColor = 'transparent';
    };
  }

  if (LOOK === 'lowpoly') {
    // faceted geometry, flat shading, saturated palette, warm sunset light
    const seenF = new Set(); const facet = (root) => root.traverse((o) => { if (!o.isMesh || o.material.isShaderMaterial || o === hero.faceMesh) return; const m = o.material; if (seenF.has(m)) { if (o.geometry.attributes.position.count > 200 && o.parent !== hero.head) o.geometry = lowerPoly(o.geometry); return; } seenF.add(m); if (!m.isMeshStandardMaterial && !m.isMeshPhongMaterial && !m.isMeshLambertMaterial) return;
      if (o.geometry.attributes.position.count > 200 && o.parent !== hero.head) o.geometry = lowerPoly(o.geometry);
      m.flatShading = true; m.roughness = 1; m.metalness = 0; m.map = null; m.bumpMap = null; const hsl = {}; m.color.getHSL(hsl); m.color.setHSL(hsl.h, Math.min(1, hsl.s * 1.3 + 0.05), hsl.l); m.needsUpdate = true; });
    for (const m of [ground, road, walk]) scene.add(m); ground.material.color.set(0x62b84a); walk.material.color.set(0xe0c89a); road.material.color.set(0x4a4e5a);
    facet(props); facet(hero.group); facet(scene);
    sky.material.uniforms.top.value.set(0x2a4a8a); sky.material.uniforms.hor.value.set(0xff9a5a);
    sun.color.set(0xffc89a); sun.position.set(-18, 10, 10); sun.intensity = 3.0; hemi.color.set(0xa0c0ff); hemi.groundColor.set(0x6a4a3a); hemi.intensity = 1.1;
    scene.fog = new THREE.Fog(0xd88a6a, 40, 220);
    tornadoAt(3, -55, 0.9); TU.fogCol.value.set(0xb07a6a); TU.light.value = 0.95;
    // low-poly mountains far away
    const r = rng(3); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(18 + r() * 14, 20 + r() * 18, 5), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.72 + r() * 0.05, 0.3, 0.35 + r() * 0.1), flatShading: true })); m.position.set(-110 + i * 28, 8, -150 - r() * 30); m.rotation.y = r() * 3; scene.add(m); }
    hero.group.position.set(-0.4, 0, 1.2); hero.group.rotation.y = 0.25; cam.position.set(0.1, 1.15, 4.6); cam.lookAt(-0.2, 2.1, -3); cam.fov = 55; cam.updateProjectionMatrix();
    composer.addPass(new OutputPass());
    drawHUD = () => {
      g.save(); g.translate(W / 2, H * 0.1); g.rotate(-0.05); g.fillStyle = '#111'; g.beginPath(); g.moveTo(-430 * s, -78 * s); g.lineTo(450 * s, -92 * s); g.lineTo(430 * s, 78 * s); g.lineTo(-450 * s, 88 * s); g.closePath(); g.fill();
      g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(-418 * s, -66 * s); g.lineTo(436 * s, -80 * s); g.lineTo(418 * s, 66 * s); g.lineTo(-436 * s, 76 * s); g.closePath(); g.fill();
      g.fillStyle = '#111'; g.font = `800 ${82 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ОН НЕ ДВИЖЕТСЯ', 0, 6 * s); g.restore();
      g.save(); g.translate(W * 0.72, H * 0.36); g.fillStyle = '#e8302a'; g.beginPath(); g.moveTo(0, -70 * s); g.lineTo(80 * s, 60 * s); g.lineTo(-80 * s, 60 * s); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${90 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, 18 * s); g.restore();
      g.font = `800 ${92 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.lineWidth = 22 * s; g.strokeStyle = '#111'; g.strokeText('НЕПОДВИЖНЫЙ', W / 2, H * 0.8); g.fillStyle = '#ffffff'; g.fillText('НЕПОДВИЖНЫЙ', W / 2, H * 0.8);
    };
  }

  return {
    render() { composer.render(); g.clearRect(0, 0, W, H); drawHUD(); hudTex.needsUpdate = true; renderer.autoClear = false; renderer.render(hudScene, hudCam); renderer.autoClear = true; },
  };
}

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';

function lowTree(h, seed) {
  const r = rng(Math.abs(seed | 0) + 5); const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, h * 0.45, 5), new THREE.MeshStandardMaterial({ color: 0x7a4a2a, flatShading: true })); trunk.position.y = h * 0.22; t.add(trunk);
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(h * (0.3 - i * 0.05), 0), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.27 + r() * 0.06, 0.6, 0.38 + i * 0.05), flatShading: true })); c.position.set((r() - 0.5) * 0.6, h * (0.6 + i * 0.17), (r() - 0.5) * 0.6); c.rotation.set(r() * 3, r() * 3, 0); t.add(c); }
  return t;
}
// crude decimation for round meshes: re-tessellate spheres/cylinders with few segments
function lowerPoly(geo) {
  const p = geo.parameters || {}; const t = geo.type;
  if (t === 'SphereGeometry') return new THREE.IcosahedronGeometry(p.radius, 1);
  if (t === 'CylinderGeometry') return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, Math.min(p.radialSegments, 7), 1, p.openEnded);
  if (t === 'CapsuleGeometry') return new THREE.CapsuleGeometry(p.radius, p.length, 1, 6);
  return geo;
}

// ---------------- flat vector illustration (canvas) ----------------
function drawFlat2D(g, W, H, s) {
  const P = { sky0: '#ffd9a8', sky1: '#ff9e7a', hill: '#6fbf73', hill2: '#4fa35a', road: '#3d4558', walk: '#f1e3c8', ink: '#2b2d42' };
  const sky = g.createLinearGradient(0, 0, 0, H * 0.62); sky.addColorStop(0, '#7fc8f0'); sky.addColorStop(1, '#ffe2b8'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // sun + clouds
  g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(W * 0.18, H * 0.15, 70 * s, 0, 7); g.fill();
  const cloud = (x, y, k) => { g.fillStyle = '#ffffff'; for (const [dx, dy, r] of [[0, 0, 50], [55, -20, 60], [115, 0, 48], [55, 15, 55]]) { g.beginPath(); g.arc(x + dx * k * s, y + dy * k * s, r * k * s, 0, 7); g.fill(); } };
  cloud(W * 0.05, H * 0.27, 0.9); cloud(W * 0.62, H * 0.08, 0.7);
  // tornado: stacked flat ellipses with two-tone shading and a long shadow
  const tx = W * 0.64, tb = H * 0.6, tt = H * 0.19;
  g.fillStyle = 'rgba(43,45,66,0.18)'; g.beginPath(); g.ellipse(tx + 80 * s, tb + 6 * s, 170 * s, 26 * s, 0, 0, 7); g.fill();
  for (let i = 0; i < 16; i++) { const u = i / 15; const y = tb - (tb - tt) * u; const rw = (40 + 270 * Math.pow(u, 1.6)) * s; const x = tx + Math.sin(u * 5) * 30 * s;
    g.fillStyle = i % 2 ? '#8d93a8' : '#a3a9bd'; g.beginPath(); g.ellipse(x, y, rw, (26 + 30 * u) * s, 0, 0, 7); g.fill();
    g.fillStyle = '#767c92'; g.beginPath(); g.ellipse(x - rw * 0.25, y + 6 * s, rw * 0.7, (16 + 18 * u) * s, 0, 0, Math.PI); g.fill(); }
  for (let i = 0; i < 14; i++) { const a = i * 2.1, rr = (60 + (i * 37) % 220) * s, y = tb - (i * 53 % 600) * s; g.fillStyle = ['#7a5a3a', '#4fa35a', '#c94f4f'][i % 3]; g.save(); g.translate(tx + Math.cos(a) * rr, y); g.rotate(a); g.fillRect(-10 * s, -6 * s, 20 * s, 12 * s); g.restore(); }
  // hills, houses, road
  g.fillStyle = P.hill2; g.beginPath(); g.moveTo(0, H * 0.6); g.quadraticCurveTo(W * 0.3, H * 0.5, W * 0.6, H * 0.6); g.lineTo(0, H * 0.62); g.fill();
  const house = (x, w, h, wall, roof) => { const y = H * 0.62; g.fillStyle = wall; g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + w * 0.65, y - h, w * 0.35, h);
    g.fillStyle = roof; g.beginPath(); g.moveTo(x - 14 * s, y - h); g.lineTo(x + w / 2, y - h - h * 0.6); g.lineTo(x + w + 14 * s, y - h); g.fill();
    g.fillStyle = '#ffe9a8'; g.fillRect(x + w * 0.18, y - h * 0.7, w * 0.22, h * 0.25); g.fillRect(x + w * 0.58, y - h * 0.7, w * 0.22, h * 0.25); g.fillStyle = P.ink; g.fillRect(x + w * 0.4, y - h * 0.38, w * 0.2, h * 0.38); };
  house(W * 0.03, 230 * s, 170 * s, '#f6d6a8', '#d1495b'); house(W * 0.4, 200 * s, 150 * s, '#bfe3d8', '#3d5a80');
  g.fillStyle = P.hill; g.fillRect(0, H * 0.62, W, H * 0.04); g.fillStyle = P.road; g.fillRect(0, H * 0.66, W, H * 0.07);
  g.fillStyle = '#f1e3c8'; for (let x = 0; x < W; x += 140 * s) g.fillRect(x, H * 0.693, 80 * s, 10 * s);
  g.fillStyle = P.walk; g.fillRect(0, H * 0.73, W, H * 0.27); g.fillStyle = '#e2d0ae'; for (let x = 0; x < W; x += 160 * s) g.fillRect(x, H * 0.73, 6 * s, H * 0.27);
  // tree
  const tree = (x, k) => { const y = H * 0.665; g.fillStyle = '#7a4a2a'; g.fillRect(x - 12 * k * s, y - 160 * k * s, 24 * k * s, 160 * k * s); g.fillStyle = '#4fa35a'; g.beginPath(); g.arc(x, y - 210 * k * s, 100 * k * s, 0, 7); g.fill(); g.fillStyle = '#3f8a4a'; g.beginPath(); g.arc(x + 30 * k * s, y - 190 * k * s, 70 * k * s, -0.5, 2.5); g.fill(); };
  tree(W * 0.9, 1.1);
  // hero (flat vector character)
  const hx = W * 0.38, hy = H * 0.86, k = 1.25 * s; g.save(); g.translate(hx, hy); g.scale(k, k);
  g.fillStyle = 'rgba(43,45,66,0.18)'; g.beginPath(); g.ellipse(30, 8, 130, 18, 0, 0, 7); g.fill();
  g.strokeStyle = '#2f4f8f'; g.lineCap = 'round'; g.lineWidth = 34; g.beginPath(); g.moveTo(-26, -150); g.lineTo(-44, -10); g.moveTo(26, -150); g.lineTo(52, -12); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-50, -4, 34, 16, 0, 0, 7); g.ellipse(60, -4, 34, 16, 0, 0, 7); g.fill(); g.fillStyle = '#d8302a'; g.fillRect(-84, -2, 68, 8); g.fillRect(26, -2, 68, 8);
  g.fillStyle = '#ffb21f'; g.beginPath(); g.roundRect(-62, -330, 124, 200, 40); g.fill(); g.fillStyle = '#f09a10'; g.beginPath(); g.roundRect(8, -330, 54, 200, [0, 40, 40, 0]); g.fill();
  g.strokeStyle = '#ffb21f'; g.lineWidth = 30; g.beginPath(); g.moveTo(-50, -300); g.lineTo(-100, -380); g.lineTo(-70, -440); g.moveTo(50, -300); g.lineTo(100, -380); g.lineTo(72, -440); g.stroke();
  g.fillStyle = '#f2c49b'; g.beginPath(); g.arc(-70, -450, 20, 0, 7); g.arc(72, -450, 20, 0, 7); g.fill();
  g.fillStyle = '#f2c49b'; g.beginPath(); g.arc(0, -440, 105, 0, 7); g.fill(); g.fillStyle = '#e0ae84'; g.beginPath(); g.arc(0, -440, 105, -0.9, 1.2); g.arc(-20, -440, 92, 1.0, -0.8, true); g.fill();
  g.fillStyle = '#6a3a1a'; g.beginPath(); g.arc(0, -470, 100, Math.PI * 1.05, Math.PI * 1.95); g.fill(); for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-80 + i * 30, -540); g.lineTo(-62 + i * 30, -585 + (i % 2) * 14); g.lineTo(-48 + i * 30, -535); g.fill(); }
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-36, -440, 28, 36, 0, 0, 7); g.ellipse(36, -440, 28, 36, 0, 0, 7); g.fill(); g.fillStyle = P.ink; g.beginPath(); g.arc(-30, -436, 12, 0, 7); g.arc(42, -436, 12, 0, 7); g.fill();
  g.strokeStyle = P.ink; g.lineWidth = 8; g.beginPath(); g.moveTo(-64, -496); g.lineTo(-14, -486); g.moveTo(64, -496); g.lineTo(14, -486); g.stroke();
  g.fillStyle = '#7a2a2a'; g.beginPath(); g.ellipse(4, -378, 26, 32, 0, 0, 7); g.fill(); g.fillStyle = '#e06a6a'; g.beginPath(); g.ellipse(4, -364, 16, 12, 0, 0, 7); g.fill();
  g.fillStyle = '#7fc8f0'; g.beginPath(); g.moveTo(110, -500); g.quadraticCurveTo(124, -470, 110, -458); g.quadraticCurveTo(96, -470, 110, -500); g.fill();
  g.restore();
  // infographic HUD: clean flat labels
  const lab = (str, x, y, bg, fg, size) => { g.font = `800 ${size * s}px Mont`; const w = g.measureText(str).width + size * 0.9 * s; g.fillStyle = bg; g.beginPath(); g.roundRect(x - w / 2, y - size * 0.7 * s, w, size * 1.4 * s, 12 * s); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, x, y + 2 * s); };
  lab('ПРИЗНАК №3', W / 2, H * 0.065, '#2b2d42', '#ffd166', 44);
  g.fillStyle = '#2b2d42'; g.font = `800 ${72 * s}px Mont`; g.textAlign = 'center'; g.fillText('Торнадо не двигается', W / 2, H * 0.125);
  g.setLineDash([14 * s, 12 * s]); g.strokeStyle = '#2b2d42'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(W * 0.58, H * 0.42); g.quadraticCurveTo(W * 0.5, H * 0.56, W * 0.42, H * 0.6); g.stroke(); g.setLineDash([]);
  lab('идёт прямо на вас', W * 0.66, H * 0.4, '#ef476f', '#ffffff', 40);
  g.font = `800 ${84 * s}px Mont`; g.fillStyle = '#2b2d42'; g.fillText('неподвижный', W / 2, H * 0.955);
}
