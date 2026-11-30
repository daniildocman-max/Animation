import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, speckle, rng, std, flat, lerp, outlined, smoothShape, ellipseShape, hash } from './lib.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ======================= TEXTURES =======================
function grime(g, w, h, seed, n = 30, a = 0.12) { const r = rng(seed); for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, rr = 10 + r() * 80; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(40,30,20,${a * r()})`); gr.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); } }
function cracks(g, w, h, seed, n, col = 'rgba(30,25,20,0.55)', lw = 1.5) { const r = rng(seed); g.strokeStyle = col; g.lineWidth = lw; for (let i = 0; i < n; i++) { let x = r() * w, y = r() * h, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12; k++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke(); } }

export function makeTextures() {
  const T = {};
  const S = 1024;
  T.grass = canvasTex(S, S, (g, w, h) => {
    g.fillStyle = '#6a8a34'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 900, ['#55752a', '#7d9c40', '#91ad4e', '#48661f', '#9b8e4e'], 10, 40, 3);
    speckle(g, w, h, 5000, ['#4f6e24', '#88a646', '#a4ba5c', '#3d5a1a'], 1, 4, 4);
    const r = rng(9); g.lineWidth = 1.2;
    for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h; g.strokeStyle = r() > 0.5 ? 'rgba(60,90,25,0.7)' : 'rgba(150,175,80,0.6)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y - 4 - r() * 8); g.stroke(); }
  }, [40, 40]);
  T.dirt = canvasTex(S, S, (g, w, h) => {
    g.fillStyle = '#9c7e5e'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 600, ['#86684a', '#ae9070', '#76583e', '#bfa385'], 15, 60, 5);
    speckle(g, w, h, 7000, ['#665036', '#c9b294', '#8a6d50', '#ddd0b8'], 1, 4, 6);
    const r = rng(8); for (let i = 0; i < 400; i++) { const x = r() * w, y = r() * h, s = 2 + r() * 6; g.fillStyle = ['#9d9184', '#7c7064', '#b5a898'][i % 3]; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 1.5, y + 1.5, s, s * 0.6, 0, 0, 7); g.fill(); }
    cracks(g, w, h, 12, 25, 'rgba(60,40,25,0.5)', 2);
  }, [4, 4]);
  T.concrete = canvasTex(S, S, (g, w, h) => {
    g.fillStyle = '#b4aa9c'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 300, ['#a59a8c', '#c2b9ab', '#9a8f81'], 20, 90, 7);
    speckle(g, w, h, 9000, ['#9b9184', '#cfc6b9', '#8a8073', '#ddd5c9'], 0.6, 2.5, 8);
    const r = rng(11);
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, rr = 25 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(25,20,18,0.45)'); gr.addColorStop(0.7, 'rgba(25,20,18,0.15)'); gr.addColorStop(1, 'rgba(25,20,18,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rr, rr * (0.5 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(70,62,55,0.7)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
    cracks(g, w, h, 13, 16);
    grime(g, w, h, 14, 40, 0.2);
  }, [6, 4]);
  T.asphalt = canvasTex(S, S / 2, (g, w, h) => {
    g.fillStyle = '#48474b'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 300, ['#3f3e42', '#535257', '#3a393c'], 10, 60, 12);
    speckle(g, w, h, 16000, ['#38373a', '#5d5c61', '#6d6c70', '#2b2a2d', '#7a7670'], 0.4, 1.8, 13);
    g.fillStyle = 'rgba(30,30,32,0.55)'; const r = rng(18); for (let i = 0; i < 5; i++) g.fillRect(r() * w, r() * h, 60 + r() * 120, 30 + r() * 60);
    g.fillStyle = '#e6c046'; for (let x = 0; x < w; x += 170) { g.globalAlpha = 0.85; g.fillRect(x + 20, h / 2 - 6, 100, 12); } g.globalAlpha = 1;
    g.fillStyle = '#ddd8cc'; g.fillRect(0, 10, w, 8); g.fillRect(0, h - 18, w, 8);
    cracks(g, w, h, 17, 14, 'rgba(15,15,15,0.7)', 1.5);
  }, [8, 1]);
  T.plaster = (base, seed) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 400, ['rgba(255,255,255,0.18)', 'rgba(0,0,0,0.1)'], 8, 40, seed);
    speckle(g, w, h, 3000, ['rgba(255,255,255,0.35)', 'rgba(0,0,0,0.2)'], 0.5, 2, seed + 3);
    const r = rng(seed + 1);
    // peeled patches showing brick
    for (let i = 0; i < 4; i++) { const x = r() * w, y = r() * h, pw = 30 + r() * 60, ph = 20 + r() * 40; g.fillStyle = '#a0583a'; g.beginPath(); g.ellipse(x, y, pw, ph, r(), 0, 7); g.fill(); g.strokeStyle = '#d9c9b0'; g.lineWidth = 2; for (let yy = y - ph; yy < y + ph; yy += 10) { g.beginPath(); g.moveTo(x - pw, yy); g.lineTo(x + pw, yy); g.stroke(); } g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, pw, ph, 0, 0, 7); g.stroke(); }
    const gr = g.createLinearGradient(0, h, 0, h * 0.55); gr.addColorStop(0, 'rgba(60,40,20,0.5)'); gr.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(70,50,40,' + r() * 0.18 + ')'; g.fillRect(r() * w, 0, 2 + r() * 5, 40 + r() * 200); }
  });
  T.brick = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d8c8ae'; g.fillRect(0, 0, w, h);
    const r = rng(41); const bw = 64, bh = 22;
    for (let y = 0, row = 0; y < h; y += bh + 4, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw + 4) {
      const c = ['#a9502f', '#b85d38', '#9a4528', '#c06a42', '#8e3f25'][Math.floor(r() * 5)]; g.fillStyle = c; g.fillRect(x, y, bw, bh);
      g.fillStyle = 'rgba(255,220,180,0.15)'; g.fillRect(x, y, bw, 3); g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x, y + bh - 3, bw, 3);
    }
    speckle(g, w, h, 2500, ['rgba(0,0,0,0.25)', 'rgba(255,230,200,0.2)'], 0.5, 2, 42); grime(g, w, h, 43, 20, 0.25);
  });
  T.metal = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#9aa2a5'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, '#727a7d'); gr.addColorStop(0.5, '#c8d0d3'); gr.addColorStop(1, '#727a7d'); g.fillStyle = gr; g.fillRect(x, 0, 32, h); }
    const r = rng(21); for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, rr = 10 + r() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(140,70,30,0.8)'); gr.addColorStop(1, 'rgba(140,70,30,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(110,55,25,0.5)'; g.fillRect(r() * w, r() * h * 0.3, 2 + r() * 3, 30 + r() * 120); }
  });
  T.rollup = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#7f8b8f'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) { g.fillStyle = '#5f696c'; g.fillRect(0, y, w, 2); g.fillStyle = '#a5b0b3'; g.fillRect(0, y + 3, w, 2); }
    speckle(g, w, h, 300, ['#6a4a35', '#3e3e3e'], 1, 5, 23);
  });
  T.wood = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#8a6239'; g.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let y = 0; y < h; y += 128) { g.fillStyle = ['#94693d', '#7d5732', '#a07443', '#86603a'][(y / 128) % 4]; g.fillRect(0, y + 4, w, 120); g.fillStyle = '#3e2a1a'; g.fillRect(0, y, w, 5); }
    g.strokeStyle = 'rgba(60,40,20,0.35)'; for (let i = 0; i < 140; i++) { const y = r() * h; g.lineWidth = 0.5 + r() * 1.5; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 8 - 4, w * 0.6, y + r() * 8 - 4, w, y + r() * 6 - 3); g.stroke(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(50,30,15,0.6)'; g.beginPath(); g.ellipse(r() * w, r() * h, 6, 3, 0, 0, 7); g.fill(); }
    g.fillStyle = '#2b2b2b'; for (let y = 0; y < h; y += 128) { g.fillRect(14, y + 58, 8, 8); g.fillRect(w - 22, y + 58, 8, 8); }
    grime(g, w, h, 33, 12, 0.2);
  });
  T.olive = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5b6936'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1500, ['#4a5629', '#707f45', '#7a5a35', '#3c4522', '#8a6a3a'], 1, 6, 41);
    grime(g, w, h, 44, 20, 0.4);
  });
  T.tile = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b5532e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 16; x < w; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, '#8f3b1d'); gr.addColorStop(0.5, '#d06b3e'); gr.addColorStop(1, '#8f3b1d'); g.fillStyle = gr; g.fillRect(x, y, 30, 30); }
    grime(g, w, h, 51, 30, 0.35);
  });
  T.corrugated = canvasTex(512, 512, (g, w, h) => {
    for (let x = 0; x < w; x += 24) { const gr = g.createLinearGradient(x, 0, x + 24, 0); gr.addColorStop(0, '#6d6458'); gr.addColorStop(0.5, '#b0a798'); gr.addColorStop(1, '#6d6458'); g.fillStyle = gr; g.fillRect(x, 0, 24, h); }
    const r = rng(61); for (let i = 0; i < 50; i++) { const x = r() * w, y = r() * h, rr = 10 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(150,70,25,0.85)'); gr.addColorStop(1, 'rgba(150,70,25,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }
  });
  // favela facade atlas: 4 variants (plaster colors + brick), with windows/doors
  T.favela = canvasTex(1024, 1024, (g, w, h) => {
    const cols = ['#f2c14e', '#e8735a', '#5fb3b3', '#f1ebdc', '#d9534f', '#9ccc65', '#7e8ce0', '#ffb07c', '#b5532e', '#a9502f', '#c06a42', '#e0d6c0', '#f7a8b8', '#78c2ad', '#ffd166', '#c9ada7'];
    const r = rng(71);
    for (let i = 0; i < 16; i++) {
      const x0 = (i % 4) * 256, y0 = Math.floor(i / 4) * 256;
      g.fillStyle = cols[i]; g.fillRect(x0, y0, 256, 256);
      if (i >= 8 && i <= 10) { // brick tile
        for (let y = y0; y < y0 + 256; y += 14) for (let x = x0 - ((y / 14) % 2) * 15; x < x0 + 256; x += 31) { g.fillStyle = ['#a9502f', '#b85d38', '#9a4528', '#c06a42'][Math.floor(r() * 4)]; g.fillRect(Math.max(x0, x), y, Math.min(29, x0 + 256 - x), 12); }
      }
      speckle(g, w, h, 0, [], 0, 0, 1);
      for (let k = 0; k < 300; k++) { g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)'; g.fillRect(x0 + r() * 256, y0 + r() * 256, 2, 2); }
      const gr = g.createLinearGradient(0, y0 + 256, 0, y0 + 150); gr.addColorStop(0, 'rgba(50,35,20,0.45)'); gr.addColorStop(1, 'rgba(50,35,20,0)'); g.fillStyle = gr; g.fillRect(x0, y0, 256, 256);
      // windows
      const nw = 1 + Math.floor(r() * 2);
      for (let k = 0; k < nw; k++) {
        const wx = x0 + 30 + k * 110 + r() * 20, wy = y0 + 50 + r() * 40;
        g.fillStyle = '#f3efe4'; g.fillRect(wx - 5, wy - 5, 70, 80);
        g.fillStyle = r() > 0.4 ? '#2f3a48' : '#ffcf7a'; g.fillRect(wx, wy, 60, 70);
        g.fillStyle = '#f3efe4'; g.fillRect(wx + 28, wy, 4, 70); g.fillRect(wx, wy + 33, 60, 4);
        if (r() > 0.5) { g.fillStyle = ['#2a6fb5', '#2e8b57', '#b03a2e'][k % 3]; g.fillRect(wx - 14, wy, 12, 70); g.fillRect(wx + 62, wy, 12, 70); }
      }
      if (r() > 0.4) { g.fillStyle = '#5a3a22'; g.fillRect(x0 + 170, y0 + 150, 50, 106); }
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3; g.strokeRect(x0 + 1, y0 + 1, 254, 254);
    }
  });
  T.peg = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#8a6d4c'; g.fillRect(0, 0, w, h); g.fillStyle = '#4b3a28'; for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) g.fillRect(x, y, 3, 3); const r = rng(5); const cols = ['#c0392b', '#7f8c8d', '#2c3e50', '#d35400', '#bdc3c7', '#27ae60']; for (let i = 0; i < 90; i++) { g.fillStyle = cols[i % 6]; const x = r() * w, y = r() * h * 0.85; if (i % 3) g.fillRect(x, y, 6 + r() * 10, 30 + r() * 70); else { g.beginPath(); g.arc(x, y, 8 + r() * 14, 0, 7); g.lineWidth = 5; g.strokeStyle = cols[i % 6]; g.stroke(); } } });
  T.leaf = canvasTex(256, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#3c6b22'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
    for (let y = 20; y < h - 10; y += 14) { const len = (w / 2 - 8) * Math.sin((1 - y / h) * Math.PI * 0.95 + 0.1); for (const s of [-1, 1]) { g.strokeStyle = ['#4f8a2e', '#5c9a34', '#447a26', '#6aa83e'][Math.floor(y / 14) % 4]; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * len * 0.6, y - 10, w / 2 + s * len, y + 26); g.stroke(); } }
  }, [1, 1]);
  T.blade = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); const r = rng(81);
    for (let i = 0; i < 26; i++) { const x = 40 + r() * 176; const top = 30 + r() * 120; g.strokeStyle = ['#5d7f2c', '#7a9a3c', '#4a6b20', '#8fac4a', '#9a9a50'][i % 5]; g.lineWidth = 4 + r() * 4; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 40, (h + top) / 2, x + (r() - 0.5) * 70, top); g.stroke(); }
  });
  T.shadow = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  T.glow = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  T.shaft = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const g2 = g.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.2, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g2; g.fillRect(0, 0, w, h); });
  return T;
}
// textured standard material with bump from same map
export function texMat(map, opts = {}) { return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: opts.bump ?? 1.5, roughness: opts.rough ?? 0.9, metalness: opts.metal ?? 0, color: opts.color ?? 0xffffff, ...(opts.extra || {}) }); }
function rep(t, x, y) { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; }

// ======================= SKY =======================
export function makeSky(night = false) {
  const geo = new THREE.SphereGeometry(900, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: new THREE.Vector3(-0.62, 0.1, -0.78).normalize() }, dusk: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP; uniform vec3 sunDir; uniform float dusk;
      void main(){ float h = vP.y;
        vec3 top = mix(vec3(0.16,0.27,0.58), vec3(0.10,0.12,0.30), dusk); vec3 mid = mix(vec3(0.98,0.60,0.47), vec3(0.55,0.35,0.50), dusk); vec3 hor = mix(vec3(1.0,0.80,0.55), vec3(0.85,0.55,0.45), dusk);
        vec3 c = mix(hor, mid, smoothstep(0.0,0.14,h)); c = mix(c, top, smoothstep(0.12,0.6,h));
        float s = max(dot(vP, sunDir),0.0);
        c += vec3(1.0,0.6,0.28)*pow(s,6.0)*0.5*(1.0-dusk*0.6) + vec3(1.0,0.92,0.75)*pow(s,500.0)*2.5*(1.0-dusk);
        c = mix(c, vec3(0.78,0.52,0.46), smoothstep(0.0,-0.25,h));
        gl_FragColor = vec4(c,1.0); }`,
  });
  return new THREE.Mesh(geo, mat);
}
export function makeCloud(seed, scale = 1, color = 0xffe7d6, emissive = 0xff9a6a, ei = 0.15) {
  const g = new THREE.Group(); const r = rng(seed);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, emissive, emissiveIntensity: ei });
  for (let i = 0; i < 11; i++) {
    const s = (1.1 + r() * 1.6) * scale;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 4), mat);
    m.position.set((r() - 0.5) * 6.5 * scale, (r() * 0.7) * scale + s * 0.25, (r() - 0.5) * 2.5 * scale); m.scale.y = 0.72; g.add(m);
  }
  g.userData.mat = mat;
  return g;
}

// ======================= BACKGROUND =======================
function hillHeight(hl, x, z) { const d = Math.sqrt(x * x + z * z); return hl.h * Math.max(0, Math.cos(Math.min(1, d) * Math.PI / 2)) ** 1.3; }
export function makeBackground(T) {
  const grp = new THREE.Group();
  const grassFar = texMat(rep(T.grass, 12, 6), { bump: 0.5 }); grassFar.color.set(0xb8c890);
  const hills = [
    { cx: -45, cz: -100, rx: 75, rz: 32, h: 36, seed: 1 },
    { cx: 35, cz: -118, rx: 85, rz: 36, h: 48, seed: 2 },
    { cx: -5, cz: -72, rx: 48, rz: 18, h: 17, seed: 3 },
    { cx: 95, cz: -85, rx: 50, rz: 25, h: 26, seed: 4 },
  ];
  for (const hl of hills) {
    const geo = new THREE.PlaneGeometry(hl.rx * 2, hl.rz * 2, 80, 40); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / hl.rx, z = p.getZ(i) / hl.rz; p.setY(i, hillHeight(hl, x, z) + Math.sin(x * 9 + hl.seed) * 0.6 + Math.sin(z * 7) * 0.5 - 1); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, grassFar); m.position.set(hl.cx, 0, hl.cz); m.receiveShadow = true; grp.add(m);
  }
  // rock domes (far)
  const rockTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#7d7a78'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, ['#6a6664', '#8d8a86', '#5d6b45', '#4f6a35'], 3, 20, 91); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(40,40,40,0.25)'; g.fillRect(Math.random() * w, 0, 3, h); } });
  const rockM = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 1, color: 0xb8a8b8 });
  const domePts = []; for (let i = 0; i <= 20; i++) { const a = i / 20; domePts.push(new THREE.Vector2(Math.sin(a * Math.PI / 2) ** 0.6 * 1 + 0.0001, (1 - Math.cos((1 - a) * Math.PI / 2)) * 1)); }
  const domeGeo = new THREE.LatheGeometry(domePts.map((v) => new THREE.Vector2(v.x, 1 - v.y)).reverse(), 32);
  [[-210, -330, 55, 120], [-150, -300, 38, 70], [-260, -310, 30, 55], [170, -340, 45, 85], [240, -360, 60, 70]].forEach(([x, z, r, h]) => { const m = new THREE.Mesh(domeGeo, rockM); m.position.set(x, -8, z); m.scale.set(r, h, r * 0.8); grp.add(m); });
  // far mountain ridge
  const ridgeGeo = new THREE.PlaneGeometry(1400, 120, 140, 1); const rp = ridgeGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) { if (rp.getY(i) > 0) { const x = rp.getX(i); rp.setY(i, 30 + Math.sin(x * 0.013) * 18 + Math.sin(x * 0.041 + 2) * 9 + Math.sin(x * 0.11) * 3); } else rp.setY(i, -20); }
  const ridge = new THREE.Mesh(ridgeGeo, new THREE.MeshBasicMaterial({ color: 0x9d86a6, fog: true })); ridge.position.set(0, 0, -420); grp.add(ridge);
  // favela instanced houses on hills
  const N = 1500;
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  // uv offset per instance via attribute (atlas 4x4)
  const uvOff = new Float32Array(N * 2);
  const hmat = new THREE.MeshStandardMaterial({ map: T.favela, roughness: 0.95 });
  hmat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uvOff;').replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uv*0.25 + uvOff;\n#endif');
  };
  const inst = new THREE.InstancedMesh(box, hmat, N); const r = rng(77); const M = new THREE.Matrix4();
  const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.15, 1).translate(0, 0.075, 0), new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 1 }), N);
  const tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.55, 0.8, 10).translate(0, 0.4, 0), new THREE.MeshStandardMaterial({ color: 0x2a6fb5, roughness: 0.6 }), 500);
  const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x3e6b2a, roughness: 1, flatShading: true }), 500);
  let n = 0, nt = 0, ntr = 0;
  for (const hl of hills) {
    for (let i = 0; i < 520 && n < N; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.88;
      const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9; if (z > 0.55) continue;
      const y = hillHeight(hl, x, z) - 1;
      const top = d < 0.3 && hl.h > 30; // hilltop: forest
      if (top || r() < 0.12) { if (ntr < 500) { const s = 2 + r() * 2.5; M.compose(V3(hl.cx + x * hl.rx, y + s * 0.6, hl.cz + z * hl.rz), new THREE.Quaternion(), V3(s, s * 0.8, s)); trees.setMatrixAt(ntr++, M); } continue; }
      const w = 2.2 + r() * 2.5, hh = 2.4 + r() * 4.5, dd = 2.2 + r() * 2.5;
      const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), (r() - 0.5) * 0.35);
      M.compose(V3(hl.cx + x * hl.rx, y - 0.6, hl.cz + z * hl.rz), q, V3(w, hh, dd)); inst.setMatrixAt(n, M);
      M.compose(V3(hl.cx + x * hl.rx, y - 0.6 + hh, hl.cz + z * hl.rz), q, V3(w + 0.2, 1, dd + 0.2)); roofs.setMatrixAt(n, M);
      const ti = Math.floor(r() * 16); uvOff[n * 2] = (ti % 4) * 0.25; uvOff[n * 2 + 1] = Math.floor(ti / 4) * 0.25;
      if (r() < 0.35 && nt < 500) { M.compose(V3(hl.cx + x * hl.rx + w * 0.2, y - 0.6 + hh + 0.15, hl.cz + z * hl.rz), q, V3(1, 1, 1)); tanks.setMatrixAt(nt++, M); }
      n++;
    }
  }
  inst.count = n; roofs.count = n; tanks.count = nt; trees.count = ntr;
  box.setAttribute('uvOff', new THREE.InstancedBufferAttribute(uvOff, 2));
  grp.add(inst, roofs, tanks, trees);
  return grp;
}

// ======================= VEGETATION =======================
export function makePalm(seed, h = 7, T) {
  const g = new THREE.Group(); const r = rng(seed);
  const bend = (r() - 0.5) * 2.5;
  const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(bend * 0.25, h * 0.4, 0), V3(bend, h, bend * 0.2)]);
  const tex = canvasTex(128, 512, (gg, w, hh) => { gg.fillStyle = '#7a5b3c'; gg.fillRect(0, 0, w, hh); for (let y = 0; y < hh; y += 22) { gg.fillStyle = '#4f3622'; gg.fillRect(0, y, w, 5); gg.fillStyle = '#a07c55'; gg.fillRect(0, y + 6, w, 4); gg.fillStyle = 'rgba(0,0,0,0.15)'; gg.fillRect(0, y + 12, w, 8); } }, [2, 5]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.2, 12), new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 3, roughness: 1 }));
  const tp = trunk.geometry.attributes.position; // taper
  trunk.castShadow = true; trunk.receiveShadow = true; g.add(trunk);
  const top = curve.getPoint(1);
  const leafMat = new THREE.MeshStandardMaterial({ map: T.leaf, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, color: 0xd8e8c0 });
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2 + r() * 0.4; const len = 3.0 + r() * 1.4; const droop = 0.6 + r() * 0.8;
    const geo = new THREE.PlaneGeometry(1.4, len, 2, 16); geo.translate(0, len / 2, 0);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), x = p.getX(k); const u = y / len; p.setZ(k, -u * u * len * droop * 0.8 + Math.abs(x) * 0.25); p.setY(k, y * (1 - u * u * 0.25)); }
    geo.computeVertexNormals();
    const leaf = new THREE.Mesh(geo, leafMat); leaf.castShadow = true;
    const lg = new THREE.Group(); lg.position.copy(top); lg.rotation.order = 'YXZ'; lg.rotation.y = a; lg.rotation.x = -(Math.PI / 2 - 0.35 - r() * 0.3); lg.add(leaf);
    g.add(lg);
  }
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), std(0x5e4426, 0.7)); c.position.copy(top).add(V3((r() - 0.5) * 0.4, -0.2 - r() * 0.15, (r() - 0.5) * 0.4)); c.castShadow = true; g.add(c); }
  return g;
}
export function makeBush(seed, s = 1, color = 0x4d7d2c) {
  const g = new THREE.Group(); const r = rng(seed);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
  const mat2 = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(1.25), roughness: 0.9, flatShading: true });
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry((0.35 + r() * 0.35) * s, 1), i % 3 ? mat : mat2); m.position.set((r() - 0.5) * s * 1.2, (0.3 + r() * 0.4) * s, (r() - 0.5) * s * 0.8); m.rotation.set(r() * 3, r() * 3, 0); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  // small flowers
  for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05 * s, 6, 4), std([0xff6fa8, 0xffd23f, 0xffffff][i % 3], 0.6)); f.position.set((r() - 0.5) * s * 1.1, (0.5 + r() * 0.4) * s, (r() * 0.4 + 0.1) * s); g.add(f); }
  return g;
}
export function makeBanana(seed, s = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const mat = new THREE.MeshStandardMaterial({ color: 0x5f9a35, roughness: 0.7, side: THREE.DoubleSide });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 1.2 * s, 8), std(0x6b7a3a)); stem.position.y = 0.6 * s; g.add(stem);
  for (let i = 0; i < 7; i++) {
    const len = (1.2 + r() * 0.6) * s; const geo = new THREE.PlaneGeometry(0.45 * s, len, 2, 10); geo.translate(0, len / 2, 0);
    const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getY(k) / len; p.setX(k, p.getX(k) * Math.sin(Math.min(1, u * 1.1) * Math.PI) * 1.2); p.setZ(k, -u * u * len * 0.5); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = true;
    const lg = new THREE.Group(); lg.position.y = 1.1 * s; lg.rotation.order = 'YXZ'; lg.rotation.y = i / 7 * Math.PI * 2 + r(); lg.rotation.x = -0.5 - r() * 0.4; lg.add(m); g.add(lg);
  }
  return g;
}
// instanced grass tufts over a rect, avoiding a list of clear rects
export function makeGrassField(T, area, count, seed, clears = [], tint = 0xffffff, scale = 1) {
  const geo1 = new THREE.PlaneGeometry(0.8, 0.5); geo1.translate(0, 0.25, 0);
  const geo2 = geo1.clone(); geo2.rotateY(Math.PI / 2);
  const geo = mergeGeometries([geo1, geo2]);
  const mat = new THREE.MeshStandardMaterial({ map: T.blade, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, color: tint });
  const inst = new THREE.InstancedMesh(geo, mat, count); const r = rng(seed); const M = new THREE.Matrix4(); let n = 0;
  for (let i = 0; i < count * 3 && n < count; i++) {
    const x = area[0] + r() * (area[2] - area[0]), z = area[1] + r() * (area[3] - area[1]);
    if (clears.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)) continue;
    const s = (0.5 + r() * 0.9) * scale;
    M.compose(V3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), r() * 3), V3(s, s * (0.7 + r() * 0.8), s)); inst.setMatrixAt(n++, M);
  }
  inst.count = n; inst.receiveShadow = true;
  return inst;
}

// ======================= CAR =======================
export function makeCar(color, opts = {}) {
  const g = new THREE.Group(); // origin at ground center, front along +x
  const L = opts.L || 3.8, Wd = opts.W || 1.7;
  const body = new THREE.Group(); g.add(body);
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.35 });
  paint.userData.base = new THREE.Color(color);
  const trim = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.15, metalness: 1 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ab4c8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false });
  const lower = new THREE.Mesh(new RoundedBoxGeometry(L, 0.6, Wd, 5, 0.2), paint); lower.position.y = 0.66; lower.castShadow = true; lower.receiveShadow = true; body.add(lower);
  // hood slope
  const hood = new THREE.Mesh(new RoundedBoxGeometry(L * 0.3, 0.12, Wd * 0.96, 3, 0.05), paint); hood.position.set(L * 0.33, 0.95, 0); hood.rotation.z = -0.06; body.add(hood);
  // cabin frame
  const cab = new THREE.Group(); cab.position.set(-0.2, 0.95, 0); body.add(cab);
  const cl = L * 0.52, ch = 0.6, cw = Wd * 0.88;
  const roof = new THREE.Mesh(new RoundedBoxGeometry(cl * 0.86, 0.08, cw, 3, 0.035), paint); roof.position.y = ch; roof.castShadow = true; cab.add(roof);
  const pil = (x, z, tilt, len = ch + 0.08) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, len, 0.08), paint); m.position.set(x, ch / 2, z); m.rotation.z = tilt; m.castShadow = true; cab.add(m); };
  for (const z of [-cw / 2 + 0.04, cw / 2 - 0.04]) { pil(cl / 2 - 0.12, z, 0.4); pil(-cl / 2 + 0.12, z, -0.32); pil(0.02, z, 0); }
  // glass panes
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.95, ch * 1.08), glass); ws.position.set(cl / 2 - 0.11, ch / 2, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(0); ws.rotation.order = 'YXZ'; ws.rotation.x = -0.4; cab.add(ws);
  for (const z of [-cw / 2 + 0.03, cw / 2 - 0.03]) for (const x of [-0.3, 0.32]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.58, ch * 0.9), glass); sg.position.set(x, ch / 2, z); cab.add(sg); }
  // hatch (rear) pivot at roof rear edge
  const hatch = new THREE.Group(); hatch.position.set(-0.2 - cl * 0.43, 0.95 + ch, 0); body.add(hatch);
  const hp = new THREE.Mesh(new BoxGeom(0.05, 0.66, cw * 0.98), paint); hp.position.set(-0.11, -0.31, 0); hp.rotation.z = -0.33; hatch.add(hp);
  const hg = new THREE.Mesh(new THREE.PlaneGeometry(0.4, cw * 0.8), new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.5 })); hg.rotation.y = -Math.PI / 2; hg.rotation.order = 'YXZ'; hg.position.set(-0.15, -0.24, 0); hg.rotation.x = 0; hatch.add(hg);
  // cargo area (inside, behind rear seat)
  const cargo = new THREE.Group(); cargo.position.set(-L / 2 + 0.55, 0.97, 0); body.add(cargo);
  // driver/near door on +z side (pivot at front edge)
  const side = opts.doorSide || 1; const door = new THREE.Group(); door.position.set(0.32, 0.66, side * (Wd / 2 + 0.005)); body.add(door);
  const dp = new THREE.Mesh(new BoxGeom(1.0, 0.56, 0.04), paint); dp.position.set(-0.5, 0, 0); door.add(dp);
  const dh = new THREE.Mesh(new BoxGeom(0.16, 0.035, 0.03), chrome); dh.position.set(-0.85, 0.14, side * 0.03); door.add(dh);
  const dl = new THREE.Mesh(new BoxGeom(0.012, 0.5, 0.05), trim); dl.position.set(-1.0, 0, 0); door.add(dl);
  // details
  const hl = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe9a0, emissiveIntensity: 0.4, roughness: 0.1 });
  const tl = new THREE.MeshStandardMaterial({ color: 0xc42020, emissive: 0x801010, emissiveIntensity: 0.5, roughness: 0.2 });
  for (const z of [-Wd / 2 + 0.3, Wd / 2 - 0.3]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20), hl); h.rotation.z = Math.PI / 2; h.position.set(L / 2 + 0.0, 0.72, z); body.add(h);
    const hr = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 6, 20), chrome); hr.rotation.y = Math.PI / 2; hr.position.set(L / 2 + 0.02, 0.72, z); body.add(hr);
    const t = new THREE.Mesh(new BoxGeom(0.05, 0.18, 0.28), tl); t.position.set(-L / 2, 0.78, z); body.add(t);
  }
  for (const x of [L / 2 + 0.04, -L / 2 - 0.04]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.16, Wd + 0.06, 2, 0.05), chrome); b.position.set(x, 0.44, 0); b.castShadow = true; body.add(b); }
  const grille = new THREE.Mesh(new BoxGeom(0.03, 0.18, 0.7), trim); grille.position.set(L / 2 + 0.01, 0.7, 0); body.add(grille);
  for (const z of [-1, 1]) { const mir = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.11, 0.13, 2, 0.03), paint); mir.position.set(cl / 2 - 0.4, 1.02, z * (Wd / 2 + 0.09)); body.add(mir); }
  const plate = new THREE.Mesh(new BoxGeom(0.02, 0.12, 0.4), std(0xe8e8e0, 0.5)); plate.position.set(-L / 2 - 0.12, 0.6, 0); body.add(plate);
  // dirt band
  const sill = new THREE.Mesh(new BoxGeom(L * 0.98, 0.12, Wd + 0.01), trim); sill.position.y = 0.4; body.add(sill);
  // wheels
  const wheels = [];
  const tireM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.92 });
  const rimM = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.25, metalness: 0.9 });
  const R = 0.36;
  for (const x of [L / 2 - 0.75, -L / 2 + 0.7]) for (const z of [-Wd / 2 + 0.08, Wd / 2 - 0.08]) {
    const w = new THREE.Group(); w.position.set(x, R, z); g.add(w);
    const spin = new THREE.Group(); w.add(spin);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(R - 0.1, 0.11, 14, 28), tireM); tire.castShadow = true; spin.add(tire);
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.18, 24), tireM); fill.rotation.x = Math.PI / 2; spin.add(fill);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 6), rimM); rim.rotation.x = Math.PI / 2; spin.add(rim);
    for (let k = 0; k < 3; k++) { const hub = new THREE.Mesh(new BoxGeom(0.3, 0.04, 0.215), rimM); hub.rotation.z = k * Math.PI / 3; spin.add(hub); }
    wheels.push(spin);
  }
  const arches = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 1 });
  for (const x of [L / 2 - 0.75, -L / 2 + 0.7]) for (const z of [-1, 1]) { const a = new THREE.Mesh(new THREE.CircleGeometry(0.43, 20, 0, Math.PI), arches); a.position.set(x, 0.38, z * (Wd / 2 + 0.003)); if (z < 0) a.rotation.y = Math.PI; body.add(a); }
  return {
    group: g, body, wheels, hatch, cargo, cab, door, paint, R, L, W: Wd, side,
    openDoor(k) { door.rotation.y = side * k * 1.1; },
    setDistance(d) { for (const w of wheels) w.rotation.z = -d / R; },
    setChar(k) { paint.color.copy(paint.userData.base).lerp(new THREE.Color(0x2e2622), k * 0.88); paint.roughness = lerp(0.32, 0.95, k); paint.metalness = lerp(0.35, 0.05, k); },
  };
}
function BoxGeom(x, y, z) { return new THREE.BoxGeometry(x, y, z); }

// ======================= PROPS =======================
export function makeRocket(T, s = 1) {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.07, 0.0], [0.075, 0.05], [0.06, 0.1], [0.05, 0.35], [0.06, 0.4], [0.11, 0.45], [0.13, 0.55], [0.12, 0.65], [0.08, 0.78], [0.03, 0.88], [0.015, 0.92], [0, 0.93]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
  const mat = new THREE.MeshStandardMaterial({ map: T.olive, bumpMap: T.olive, bumpScale: 1, roughness: 0.55, metalness: 0.25 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat); body.castShadow = true; g.add(body);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.3 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.132 * s, 0.132 * s, 0.03 * s, 24), brass); band.position.y = 0.55 * s; g.add(band);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.022 * s, 10, 8), brass); tip.position.y = 0.93 * s; g.add(tip);
  const finM = new THREE.MeshStandardMaterial({ color: 0x3f4a24, roughness: 0.7, metalness: 0.2 });
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.008 * s, 0.14 * s, 0.09 * s), finM); const a = i * Math.PI / 2; f.position.set(Math.cos(a) * 0.08 * s, 0.07 * s, Math.sin(a) * 0.08 * s); f.rotation.y = -a; g.add(f); }
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * s, 0.052 * s, 0.025 * s, 16), new THREE.MeshStandardMaterial({ color: 0xe0c040 })); st.position.y = 0.3 * s; g.add(st);
  return g;
}
export function makeCrate(T) {
  const g = new THREE.Group();
  const mat = texMat(T.wood, { bump: 2 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.7), mat); base.position.y = 0.25; base.castShadow = true; base.receiveShadow = true; g.add(base);
  const dark = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.6), new THREE.MeshStandardMaterial({ color: 0x2a1d12 })); dark.position.y = 0.48; g.add(dark);
  const rope = std(0x4a5a2a, 0.8); for (const x of [-0.45, 0.45]) { const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI), rope); hnd.position.set(x, 0.32, 0.36); g.add(hnd); }
  const lid = new THREE.Group(); lid.position.set(0, 0.5, -0.35); g.add(lid);
  const lm = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.72), mat); lm.position.set(0, 0.03, 0.36); lm.castShadow = true; lid.add(lm);
  const stencil = canvasTex(256, 64, (gg, w, h) => { gg.clearRect(0, 0, w, h); gg.fillStyle = 'rgba(235,225,190,0.85)'; for (let i = 0; i < 5; i++) gg.fillRect(20 + i * 46, 18, 30, 30); gg.fillRect(20, 8, 216, 4); gg.fillRect(20, 54, 216, 4); });
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.13), new THREE.MeshStandardMaterial({ map: stencil, transparent: true })); sm.position.set(0, 0.28, 0.351); g.add(sm);
  const rockets = new THREE.Group(); rockets.position.y = 0.42; g.add(rockets);
  for (let i = 0; i < 5; i++) { const r = makeRocket(T, 0.95); r.rotation.z = -Math.PI / 2; r.position.set(-0.44, 0.0, -0.24 + i * 0.12); rockets.add(r); }
  // straw
  const straw = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.05, 0.62), std(0xd9b86a, 1)); straw.position.y = 0.38; g.add(straw);
  return { group: g, lid, rockets };
}
export function makeFlame(seed) {
  const g = new THREE.Group();
  const outer = outlined(smoothShape([[0, 1], [0.18, 0.55], [0.32, 0.3], [0.3, 0.05], [0.15, -0.05], [-0.15, -0.05], [-0.3, 0.05], [-0.32, 0.32], [-0.2, 0.5], [-0.12, 0.42]]), 0xff7a1a, 0.04);
  const inner = outlined(smoothShape([[0.02, 0.62], [0.14, 0.3], [0.16, 0.08], [0, 0.0], [-0.16, 0.08], [-0.12, 0.3]]), 0xffd23f, 0.0);
  inner.position.z = 0.01; g.add(outer); g.add(inner);
  g.userData.seed = seed;
  return g;
}
export function makeTireStack(n, seed) {
  const g = new THREE.Group(); const tireM = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.9 });
  for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 12, 24), tireM); t.rotation.x = Math.PI / 2; t.position.set((hash(seed + i) - 0.5) * 0.1, 0.14 + i * 0.27, (hash(seed * 3 + i) - 0.5) * 0.1); t.rotation.z = hash(i) * 3; t.castShadow = true; t.receiveShadow = true; g.add(t); }
  return g;
}
export function makeBarrel(col, rust = 0.3) {
  const g = new THREE.Group();
  const tex = canvasTex(256, 256, (gg, w, h) => { gg.fillStyle = '#' + new THREE.Color(col).getHexString(); gg.fillRect(0, 0, w, h); speckle(gg, w, h, 300, ['rgba(130,60,20,0.8)', 'rgba(90,40,15,0.6)'], 2, 14 * rust + 2, col & 255); for (let i = 0; i < 20; i++) { gg.fillStyle = 'rgba(110,50,20,0.4)'; gg.fillRect(Math.random() * w, 0, 3, h * Math.random()); } });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 24), new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1, roughness: 0.55, metalness: 0.4 })); b.position.y = 0.45; b.castShadow = true; b.receiveShadow = true; g.add(b);
  for (const y of [0.05, 0.3, 0.6, 0.86]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.302, 0.015, 6, 28), std(0x333333, 0.5, 0.7)); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  return g;
}
export function makeBlobShadow(T) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T.shadow, transparent: true, depthWrite: false, opacity: 1 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m; }
