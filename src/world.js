import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, speckle, rng, std, flat, lerp, outlined, smoothShape, ellipseShape } from './lib.js';

// ---------------- textures ----------------
export function makeTextures() {
  const T = {};
  T.grass = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#6f8f3a'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2500, ['#5b7a2c', '#86a447', '#9db35a', '#4d6a26', '#a39150'], 2, 9, 3);
    const r = rng(9); g.strokeStyle = '#3f5a1f'; g.globalAlpha = 0.5;
    for (let i = 0; i < 2500; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - 4 - r() * 6); g.stroke(); }
    g.globalAlpha = 1;
  }, [30, 30]);
  T.dirt = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#9a6b45'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3000, ['#7d5434', '#b07d52', '#6a4529', '#c49468', '#8a5d3b'], 1, 7, 5);
    speckle(g, w, h, 300, ['#d9c2a0', '#5a4030'], 1, 3, 6);
  }, [3, 3]);
  T.concrete = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#b7aea2'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 6000, ['#a39a8e', '#c4bcb0', '#8f877c', '#d0c8bc'], 1, 4, 7);
    const r = rng(11);
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(40,32,28,' + (0.08 + r() * 0.18) + ')'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 60, 10 + r() * 35, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(60,55,50,0.5)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
    g.strokeStyle = 'rgba(50,45,40,0.6)'; g.lineWidth = 1.5; for (let i = 0; i < 14; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
  }, [4, 3]);
  T.asphalt = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#4b4a4d'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 9000, ['#3b3a3d', '#5b5a5e', '#68676a', '#2e2d30'], 0.5, 2.5, 13);
    g.fillStyle = '#e8c547'; for (let x = 0; x < w; x += 128) g.fillRect(x + 10, h / 2 - 5, 80, 10);
    const r = rng(17); g.strokeStyle = 'rgba(20,20,20,0.6)'; for (let i = 0; i < 10; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 10; k++) { x += (r() - 0.3) * 30; y += (r() - 0.5) * 20; g.lineTo(x, y); } g.stroke(); }
  }, [6, 1]);
  T.plaster = (base, seed) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1800, ['rgba(255,255,255,0.5)', 'rgba(0,0,0,0.25)'], 1, 6, seed);
    const gr = g.createLinearGradient(0, h, 0, h * 0.6); gr.addColorStop(0, 'rgba(60,40,20,0.45)'); gr.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(seed + 1); for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(70,50,40,' + r() * 0.15 + ')'; g.fillRect(r() * w, r() * h * 0.3, 3 + r() * 6, 40 + r() * 140); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(160,120,90,0.35)'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 30, 12 + r() * 18, 0, 0, 7); g.fill(); }
  });
  T.metal = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9ba3a6'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#7c8487'); gr.addColorStop(0.5, '#c3cbce'); gr.addColorStop(1, '#7c8487'); g.fillStyle = gr; g.fillRect(x, 0, 16, h); }
    speckle(g, w, h, 600, ['#8a5a3a', '#6d4a33', '#a0744f'], 1, 6, 21);
  });
  T.rollup = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#7f8b8f'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) { g.fillStyle = '#5f696c'; g.fillRect(0, y, w, 2); g.fillStyle = '#a5b0b3'; g.fillRect(0, y + 3, w, 2); }
    speckle(g, w, h, 300, ['#6a4a35', '#3e3e3e'], 1, 5, 23);
  });
  T.wood = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8a6239'; g.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let y = 0; y < h; y += 64) { g.fillStyle = ['#94693d', '#7d5732', '#a07443', '#86603a'][(y / 64) % 4]; g.fillRect(0, y + 2, w, 60); g.fillStyle = '#4a3220'; g.fillRect(0, y, w, 3); }
    g.strokeStyle = 'rgba(60,40,20,0.35)'; for (let i = 0; i < 60; i++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 6 - 3, w * 0.6, y + r() * 6 - 3, w, y + r() * 4 - 2); g.stroke(); }
    g.fillStyle = '#2b2b2b'; for (let y = 0; y < h; y += 64) { g.fillRect(10, y + 28, 5, 5); g.fillRect(w - 15, y + 28, 5, 5); }
  });
  T.olive = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#5d6b37'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 700, ['#4a5629', '#707f45', '#7a5a35', '#3c4522'], 1, 5, 41);
  });
  T.window = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ddd'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2f3a'; g.fillRect(48, 70, 160, 120);
    g.fillStyle = '#ffcf7a'; g.globalAlpha = 0.85; g.fillRect(56, 78, 68, 104); g.globalAlpha = 1;
    g.fillStyle = '#ddd'; g.fillRect(124, 70, 8, 120);
  });
  return T;
}

// ---------------- sky ----------------
export function makeSky() {
  const geo = new THREE.SphereGeometry(900, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: new THREE.Vector3(-0.55, 0.12, -0.83).normalize() } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP; uniform vec3 sunDir;
      void main(){ float h = vP.y;
        vec3 top = vec3(0.20,0.30,0.62); vec3 mid = vec3(0.98,0.62,0.48); vec3 hor = vec3(1.0,0.80,0.52);
        vec3 c = mix(hor, mid, smoothstep(0.0,0.12,h)); c = mix(c, top, smoothstep(0.10,0.55,h));
        float s = max(dot(vP, sunDir),0.0);
        c += vec3(1.0,0.62,0.30)*pow(s,8.0)*0.55 + vec3(1.0,0.9,0.7)*pow(s,400.0)*2.0;
        c = mix(c, vec3(0.75,0.5,0.45), smoothstep(0.0,-0.2,h));
        gl_FragColor = vec4(c,1.0); }`,
  });
  return new THREE.Mesh(geo, mat);
}

// cartoon cloud (soft spheres)
export function makeCloud(seed, scale = 1, color = 0xffe7d6) {
  const g = new THREE.Group(); const r = rng(seed);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, emissive: 0xff9a6a, emissiveIntensity: 0.15 });
  for (let i = 0; i < 9; i++) {
    const s = (1.2 + r() * 1.6) * scale;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 3), mat);
    m.position.set((r() - 0.5) * 6 * scale, (r() * 0.6) * scale + s * 0.3, (r() - 0.5) * 2.5 * scale); m.scale.y = 0.75; g.add(m);
  }
  return g;
}

// ---------------- hills with favela houses ----------------
export function makeHills(T) {
  const grp = new THREE.Group();
  const hill = (cx, cz, rx, rz, h, color, seed) => {
    const geo = new THREE.PlaneGeometry(rx * 2, rz * 2, 60, 30); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position; const r = rng(seed);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / rx, z = p.getZ(i) / rz; const d = Math.sqrt(x * x + z * z);
      const y = h * Math.max(0, Math.cos(Math.min(1, d) * Math.PI / 2)) ** 1.4 + Math.sin(x * 9 + seed) * 0.6 + Math.sin(z * 7) * 0.5;
      p.setY(i, y - 1);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, map: T.grass }));
    m.position.set(cx, 0, cz); m.receiveShadow = true; grp.add(m);
    return { cx, cz, rx, rz, h, seed };
  };
  const hills = [
    hill(-40, -95, 70, 30, 34, 0x77924a, 1),
    hill(30, -110, 80, 35, 44, 0x6f8a45, 2),
    hill(-5, -70, 45, 18, 16, 0x82a050, 3),
  ];
  // far mountains
  const mgeo = new THREE.ConeGeometry(60, 70, 7);
  const mmat = new THREE.MeshStandardMaterial({ color: 0x8a7aa0, roughness: 1, flatShading: true });
  [[-120, -260, 1.3], [-20, -300, 1.6], [90, -270, 1.2], [180, -320, 1.5], [-200, -300, 1.4]].forEach(([x, z, s]) => { const m = new THREE.Mesh(mgeo, mmat); m.position.set(x, 30 * s - 10, z); m.scale.set(s * 1.4, s, s); grp.add(m); });
  // favela houses instanced on hills
  const N = 900; const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const hmat = new THREE.MeshStandardMaterial({ map: T.window, roughness: 0.9 });
  const inst = new THREE.InstancedMesh(box, hmat, N); const r = rng(77); const M = new THREE.Matrix4(); const col = new THREE.Color();
  const pal = [0xf2c14e, 0xe8735a, 0x5fb3b3, 0xf7f0e1, 0xd9534f, 0x9ccc65, 0x7e8ce0, 0xffb07c, 0xe0e0e0, 0xc98b5a];
  let n = 0;
  for (const hl of hills) {
    for (let i = 0; i < 300 && n < N; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.85;
      const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9;
      if (z > 0.6) continue;
      const y = hl.h * Math.max(0, Math.cos(Math.min(1, Math.hypot(x, z)) * Math.PI / 2)) ** 1.4 - 1;
      const w = 2 + r() * 2.5, hh = 2 + r() * 4, dd = 2 + r() * 2.5;
      M.compose(new THREE.Vector3(hl.cx + x * hl.rx, y - 0.5, hl.cz + z * hl.rz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.4), new THREE.Vector3(w, hh, dd));
      inst.setMatrixAt(n, M); inst.setColorAt(n, col.set(pal[Math.floor(r() * pal.length)])); n++;
    }
  }
  inst.count = n; grp.add(inst);
  return grp;
}

// ---------------- palm tree ----------------
export function makePalm(seed, h = 7) {
  const g = new THREE.Group(); const r = rng(seed);
  const bend = (r() - 0.5) * 2.5;
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend * 0.3, h * 0.4, 0), new THREE.Vector3(bend, h, bend * 0.2)]);
  const tex = canvasTex(64, 256, (gg, w, hh) => { gg.fillStyle = '#7a5b3c'; gg.fillRect(0, 0, w, hh); for (let y = 0; y < hh; y += 16) { gg.fillStyle = '#5a3f28'; gg.fillRect(0, y, w, 4); gg.fillStyle = '#9a7650'; gg.fillRect(0, y + 5, w, 3); } }, [1, 6]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.22, 10), std(0xffffff, 1, 0, { map: tex }));
  trunk.castShadow = true; g.add(trunk);
  const top = curve.getPoint(1);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4f8a2e, roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + r();
    const len = 3 + r() * 1.2;
    const geo = new THREE.PlaneGeometry(len, 0.9, 14, 2); geo.translate(len / 2, 0, 0);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k); const u = x / len; p.setY(k, y * (1 - u * 0.8) * Math.sin(u * Math.PI * 0.95 + 0.15)); p.setZ(k, -u * u * 1.6 + Math.abs(y) * 0.3); }
    geo.computeVertexNormals();
    const leaf = new THREE.Mesh(geo, leafMat); leaf.rotation.order = 'YXZ';
    leaf.rotation.y = a; leaf.rotation.x = -Math.PI / 2 + 0.3; leaf.position.copy(top); leaf.castShadow = true;
    // rotate so z-sag points down: wrap in group
    const lg = new THREE.Group(); lg.position.copy(top); lg.rotation.y = a; const l2 = new THREE.Mesh(geo, leafMat); l2.rotation.x = -Math.PI / 2; l2.rotation.z = 0; l2.castShadow = true;
    const tilt = new THREE.Group(); tilt.rotation.z = 0.25 - r() * 0.3; tilt.add(l2); lg.add(tilt);
    // geometry: plane in XY, rotate -90 about X to lie flat; sag in local z -> world y after rotation
    l2.rotation.x = -Math.PI / 2; l2.scale.z = -1;
    g.add(lg);
  }
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), std(0x6b4a2a)); c.position.copy(top).add(new THREE.Vector3((r() - 0.5) * 0.4, -0.25, (r() - 0.5) * 0.4)); g.add(c); }
  return g;
}

// bush
export function makeBush(seed, s = 1, color = 0x4d7d2c) {
  const g = new THREE.Group(); const r = rng(seed);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry((0.4 + r() * 0.4) * s, 1), mat); m.position.set((r() - 0.5) * s, (0.3 + r() * 0.3) * s, (r() - 0.5) * s * 0.7); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  return g;
}

// ---------------- car ----------------
export function makeCar(color, opts = {}) {
  const g = new THREE.Group(); // origin at ground center, length along +x (front)
  const L = opts.L || 3.8, Wd = opts.W || 1.7;
  const body = new THREE.Group(); g.add(body); // suspension bob
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.3 });
  paint.userData.base = new THREE.Color(color);
  const lower = new THREE.Mesh(new RoundedBoxGeometry(L, 0.62, Wd, 4, 0.18), paint); lower.position.y = 0.62; lower.castShadow = true; lower.receiveShadow = true; body.add(lower);
  const glass = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.35 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.6 });
  // cabin as frame
  const cab = new THREE.Group(); cab.position.set(-0.15, 0.93, 0); body.add(cab);
  const cl = L * 0.55, ch = 0.62, cw = Wd * 0.9;
  const roof = new THREE.Mesh(new RoundedBoxGeometry(cl * 0.92, 0.08, cw, 2, 0.04), paint); roof.position.y = ch; roof.castShadow = true; cab.add(roof);
  const pil = (x, z, tiltX) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, ch + 0.05, 0.09), paint); m.position.set(x, ch / 2, z); m.rotation.z = tiltX; m.castShadow = true; cab.add(m); };
  for (const z of [-cw / 2 + 0.05, cw / 2 - 0.05]) { pil(cl / 2 - 0.12, z, 0.35); pil(-cl / 2 + 0.1, z, -0.3); pil(0, z, 0); }
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.95, ch * 1.05), glass); ws.position.set(cl / 2 - 0.02, ch / 2, 0); ws.rotation.y = Math.PI / 2; ws.rotation.x = 0; ws.rotation.order = 'YXZ'; ws.rotation.x = -0.35; cab.add(ws);
  // hatch (rear) pivot at roof rear
  const hatch = new THREE.Group(); hatch.position.set(-L / 2 + 0.05, 0.92 + 0.02, 0); body.add(hatch);
  const hglass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, cw * 0.95), paint); hglass.position.set(0.2, 0.32, 0); hglass.rotation.z = -0.32; hatch.add(hglass);
  // hatch pivot should be at top: move group to top
  hatch.position.set(-cl / 2 - 0.15 + 0.05, 0.93 + ch, 0); hglass.position.set(-0.12, -ch / 2, 0); hglass.rotation.z = -0.3;
  // trunk floor (cargo) group
  const cargo = new THREE.Group(); cargo.position.set(-L / 2 + 0.55, 0.95, 0); body.add(cargo);
  // details
  const hl = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe9a0, emissiveIntensity: 0.6 });
  const tl = new THREE.MeshStandardMaterial({ color: 0xc42020, emissive: 0x801010, emissiveIntensity: 0.6 });
  for (const z of [-Wd / 2 + 0.3, Wd / 2 - 0.3]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16), hl); h.rotation.z = Math.PI / 2; h.position.set(L / 2 + 0.0, 0.7, z); body.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.25), tl); t.position.set(-L / 2, 0.75, z); body.add(t);
  }
  for (const x of [L / 2 + 0.03, -L / 2 - 0.03]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.18, Wd + 0.06, 2, 0.05), trim); b.position.set(x, 0.42, 0); body.add(b); }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.7), trim); grille.position.set(L / 2 + 0.01, 0.68, 0); body.add(grille);
  for (const z of [-1, 1]) { const mir = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.12), paint); mir.position.set(cl / 2 - 0.35, 1.0, z * (Wd / 2 + 0.08)); body.add(mir); }
  // side stripe + door lines
  const dl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, Wd + 0.01), trim); dl.position.set(0.1, 0.62, 0); body.add(dl);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, Wd + 0.03), trim); handle.position.set(-0.15, 0.82, 0); body.add(handle);
  // wheels
  const wheels = [];
  const tireM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const rimM = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.3, metalness: 0.8 });
  const R = 0.36;
  for (const x of [L / 2 - 0.75, -L / 2 + 0.7]) for (const z of [-Wd / 2 + 0.08, Wd / 2 - 0.08]) {
    const w = new THREE.Group(); w.position.set(x, R, z); g.add(w);
    const spin = new THREE.Group(); w.add(spin);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(R - 0.1, 0.11, 12, 24), tireM); tire.castShadow = true; spin.add(tire);
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.18, 20), tireM); fill.rotation.x = Math.PI / 2; spin.add(fill);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 6), rimM); rim.rotation.x = Math.PI / 2; spin.add(rim);
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.22), rimM); spin.add(hub);
    wheels.push(spin);
  }
  // wheel arches dark
  const allMats = [paint];
  return { group: g, body, wheels, hatch, cargo, cab, paint, R, L, W: Wd, mats: allMats,
    setDistance(d) { for (const w of wheels) w.rotation.z = -d / R; },
    setChar(k) { paint.color.copy(paint.userData.base).lerp(new THREE.Color(0x3a302a), k * 0.85); paint.roughness = lerp(0.35, 0.95, k); paint.metalness = lerp(0.3, 0, k); },
  };
}

// ---------------- RPG round (cartoon) ----------------
export function makeRocket(T, s = 1) {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.07, 0.0], [0.075, 0.05], [0.06, 0.1], [0.05, 0.35], [0.06, 0.4], [0.11, 0.45], [0.13, 0.55], [0.12, 0.65], [0.08, 0.78], [0.03, 0.88], [0.015, 0.92], [0, 0.93]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
  const mat = new THREE.MeshStandardMaterial({ map: T.olive, roughness: 0.6, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mat); body.castShadow = true; g.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.132 * s, 0.132 * s, 0.03 * s, 20), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.6, roughness: 0.4 })); band.position.y = 0.55 * s; g.add(band);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02 * s, 8, 6), new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.3 })); tip.position.y = 0.93 * s; g.add(tip);
  const finM = new THREE.MeshStandardMaterial({ color: 0x3f4a24, roughness: 0.7 });
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.008 * s, 0.14 * s, 0.09 * s), finM); const a = i * Math.PI / 2; f.position.set(Math.cos(a) * 0.08 * s, 0.07 * s, Math.sin(a) * 0.08 * s); f.rotation.y = -a; g.add(f); }
  // yellow stripe marking
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * s, 0.052 * s, 0.025 * s, 16), new THREE.MeshStandardMaterial({ color: 0xe0c040 })); st.position.y = 0.3 * s; g.add(st);
  return g;
}

export function makeCrate(T) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: T.wood, roughness: 0.9 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.7), mat); base.position.y = 0.25; base.castShadow = true; base.receiveShadow = true; g.add(base);
  const dark = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.6), new THREE.MeshStandardMaterial({ color: 0x2a1d12 })); dark.position.y = 0.5; g.add(dark);
  const lid = new THREE.Group(); lid.position.set(0, 0.5, -0.35); g.add(lid);
  const lm = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.72), mat); lm.position.set(0, 0.03, 0.36); lm.castShadow = true; lid.add(lm);
  const stencil = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.15), new THREE.MeshStandardMaterial({ color: 0xe8e0c0, transparent: true, opacity: 0.6 })); stencil.position.set(0, 0.3, 0.351); g.add(stencil);
  const rockets = new THREE.Group(); rockets.position.y = 0.42; g.add(rockets);
  for (let i = 0; i < 5; i++) { const r = makeRocket(T, 0.95); r.rotation.z = -Math.PI / 2; r.position.set(-0.44, 0.0, -0.24 + i * 0.12); rockets.add(r); }
  return { group: g, lid, rockets };
}

// cartoon flame (2D outlined billboard)
export function makeFlame(seed) {
  const g = new THREE.Group();
  const outer = outlined(smoothShape([[0, 1], [0.18, 0.55], [0.32, 0.3], [0.3, 0.05], [0.15, -0.05], [-0.15, -0.05], [-0.3, 0.05], [-0.32, 0.32], [-0.2, 0.5], [-0.12, 0.42]]), 0xff7a1a, 0.04);
  const inner = outlined(smoothShape([[0.02, 0.62], [0.14, 0.3], [0.16, 0.08], [0, 0.0], [-0.16, 0.08], [-0.12, 0.3]]), 0xffd23f, 0.0);
  inner.position.z = 0.01; g.add(outer); g.add(inner);
  g.userData.seed = seed;
  return g;
}

// soft smoke puff sprite material
export function puffMat(color = 0x777777, opacity = 0.8) {
  return new THREE.SpriteMaterial({ map: null, color, transparent: true, opacity, depthWrite: false });
}
