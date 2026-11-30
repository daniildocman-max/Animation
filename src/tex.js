// Detailed procedural textures (colour map + height map for bumpMap). All 1024² canvases.
import * as THREE from 'three';
import { rng } from './lib.js';

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
function noiseLayer(g, w, h, r, n, cols, smin, smax, aMin = 0.04, aMax = 0.14) {
  for (let i = 0; i < n; i++) { g.globalAlpha = aMin + r() * (aMax - aMin); g.fillStyle = cols[Math.floor(r() * cols.length)]; const s = smin + r() * (smax - smin); g.fillRect(r() * w, r() * h, s, s * (0.4 + r())); }
  g.globalAlpha = 1;
}
function blotches(g, w, h, r, n, col, rmin, rmax, a = 0.12) {
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, rr = rmin + r() * (rmax - rmin); const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
}
function crack(g, r, x, y, len, w = 2) { g.beginPath(); g.moveTo(x, y); for (let k = 0; k < len; k++) { x += (r() - 0.5) * 30; y += 6 + r() * 16; g.lineTo(x, y); if (r() < 0.2) { const bx = x, by = y; g.moveTo(bx, by); g.lineTo(bx + (r() - 0.5) * 40, by + r() * 30); g.moveTo(x, y); } } g.lineWidth = w; g.stroke(); }

// --- brick (exterior/perimeter walls) ---
export function brick(seed = 1, base = [150, 70, 50]) {
  const r = rng(seed), W = 1024, BW = 128, BH = 56, M = 8;
  const bricks = [];
  for (let row = 0; row * BH < W; row++) for (let col = -1; col * BW < W; col++) { const x = col * BW + (row % 2) * BW / 2, y = row * BH; const v = (r() - 0.5) * 40, rr = r(); bricks.push([x, y, v, rr]); }
  const map = canvas(W, W, (g) => {
    g.fillStyle = '#b8ada0'; g.fillRect(0, 0, W, W); noiseLayer(g, W, W, r, 4000, ['#8a8076', '#d6ccbf'], 1, 4);
    for (const [x, y, v, rr] of bricks) {
      const c = [base[0] + v + (rr > 0.9 ? -30 : 0), base[1] + v * 0.6, base[2] + v * 0.5].map((q) => Math.max(0, Math.min(255, q | 0)));
      g.fillStyle = `rgb(${c})`; g.beginPath(); g.roundRect(x + M / 2, y + M / 2, BW - M, BH - M, 5); g.fill();
      g.save(); g.beginPath(); g.rect(x + M / 2, y + M / 2, BW - M, BH - M); g.clip();
      noiseLayer(g, W, W, r, 0, [], 1, 1); for (let k = 0; k < 60; k++) { g.globalAlpha = 0.08 + r() * 0.14; g.fillStyle = r() > 0.5 ? '#2a1008' : '#f0b090'; g.fillRect(x + r() * BW, y + r() * BH, 2 + r() * 6, 2 + r() * 4); }
      if (rr < 0.15) { g.globalAlpha = 0.5; g.fillStyle = '#6a2a1a'; g.beginPath(); g.arc(x + r() * BW, y + BH * 0.5, 6 + r() * 10, 0, 7); g.fill(); }
      g.restore(); g.globalAlpha = 1;
    }
    blotches(g, W, W, r, 14, 'rgba(30,25,20,A)', 60, 200, 0.18);
    const gr = g.createLinearGradient(0, W * 0.75, 0, W); gr.addColorStop(0, 'rgba(40,40,20,0)'); gr.addColorStop(1, 'rgba(40,45,20,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, W, W);
  });
  const bump = canvas(W, W, (g) => { g.fillStyle = '#202020'; g.fillRect(0, 0, W, W); for (const [x, y] of bricks) { g.fillStyle = '#d0d0d0'; g.beginPath(); g.roundRect(x + M / 2, y + M / 2, BW - M, BH - M, 8); g.fill(); } noiseLayer(g, W, W, r, 9000, ['#000', '#fff'], 1, 3, 0.05, 0.2); });
  return { map: tex(map), bump: tex(bump, false) };
}

// --- prison cell wall: dark green dado + cream upper paint, scratches, stains, cracks (v=0 floor, v=1 ceiling) ---
export function cellWall(seed = 2, low = '#3f5e4a', high = '#d9d0b4') {
  const r = rng(seed), W = 1024;
  const map = canvas(W, W, (g) => {
    const split = W * 0.62; // from top: upper paint until here (v=0.38)
    g.fillStyle = high; g.fillRect(0, 0, W, split); g.fillStyle = low; g.fillRect(0, split, W, W - split);
    g.fillStyle = '#2a3a30'; g.fillRect(0, split - 10, W, 12);
    noiseLayer(g, W, W, r, 7000, ['#6a6050', '#fffaf0', '#8a8a70'], 1, 5, 0.03, 0.1);
    blotches(g, W, split, r, 18, 'rgba(120,100,60,A)', 40, 180, 0.16);           // water/nicotine stains
    for (let i = 0; i < 8; i++) { const x = r() * W; const gr = g.createLinearGradient(0, 0, 0, split); gr.addColorStop(0, 'rgba(110,90,50,0.25)'); gr.addColorStop(1, 'rgba(110,90,50,0)'); g.fillStyle = gr; g.fillRect(x, 0, 6 + r() * 20, split * (0.3 + r() * 0.6)); } // drips
    g.strokeStyle = 'rgba(60,50,40,0.55)'; for (let i = 0; i < 6; i++) crack(g, r, r() * W, r() * split * 0.5, 10 + r() * 14, 1.5 + r());
    for (let i = 0; i < 40; i++) { const x = r() * W, y = split + r() * (W - split); g.fillStyle = 'rgba(200,190,160,0.5)'; g.fillRect(x, y, 2 + r() * 18, 1 + r() * 3); } // chipped paint
    for (let i = 0; i < 20; i++) { const x = r() * W, y = r() * split; g.fillStyle = 'rgba(150,140,120,0.8)'; g.beginPath(); g.ellipse(x, y, 4 + r() * 16, 3 + r() * 10, r() * 3, 0, 7); g.fill(); } // flaked plaster
    const gr = g.createLinearGradient(0, W * 0.85, 0, W); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,15,10,0.45)'); g.fillStyle = gr; g.fillRect(0, 0, W, W);
  });
  const bump = canvas(W, W, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, W, W); noiseLayer(g, W, W, r, 12000, ['#000', '#fff'], 1, 4, 0.05, 0.18); g.strokeStyle = '#000'; for (let i = 0; i < 6; i++) crack(g, r, r() * W, r() * W * 0.3, 14, 2); });
  return { map: tex(map), bump: tex(bump, false) };
}

export function concrete(seed = 3, base = '#8e8a82') {
  const r = rng(seed), W = 1024;
  const map = canvas(W, W, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, W, W); noiseLayer(g, W, W, r, 14000, ['#5a5650', '#c8c4ba', '#77736b'], 1, 5, 0.04, 0.14);
    blotches(g, W, W, r, 26, 'rgba(40,36,30,A)', 40, 220, 0.16); blotches(g, W, W, r, 10, 'rgba(255,250,240,A)', 60, 200, 0.1);
    g.strokeStyle = 'rgba(40,36,30,0.5)'; for (let i = 0; i < 5; i++) crack(g, r, r() * W, r() * W, 12 + r() * 12, 1.5);
    g.strokeStyle = 'rgba(50,48,44,0.5)'; g.lineWidth = 3; for (let k = 0; k <= 2; k++) { g.beginPath(); g.moveTo(0, k * W / 2); g.lineTo(W, k * W / 2); g.moveTo(k * W / 2, 0); g.lineTo(k * W / 2, W); g.stroke(); } // slab joints
  });
  const bump = canvas(W, W, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, W, W); noiseLayer(g, W, W, r, 16000, ['#000', '#fff'], 1, 4, 0.04, 0.2); g.strokeStyle = '#000'; g.lineWidth = 6; for (let k = 0; k <= 2; k++) { g.beginPath(); g.moveTo(0, k * W / 2); g.lineTo(W, k * W / 2); g.moveTo(k * W / 2, 0); g.lineTo(k * W / 2, W); g.stroke(); } });
  return { map: tex(map), bump: tex(bump, false) };
}

export function planks(seed = 4, cols = ['#8a5a32', '#7a4e2a', '#946238', '#6e4626'], herring = false) {
  const r = rng(seed), W = 1024, PH = 96;
  const drawPlank = (g, x, y, w, h, c) => {
    g.fillStyle = c; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(40,20,8,${0.08 + r() * 0.18})`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); const yy = y + r() * h; g.moveTo(x, yy); for (let xx = x; xx <= x + w; xx += 40) g.lineTo(xx, yy + Math.sin(xx * 0.01 + k) * 4 + (r() - 0.5) * 3); g.stroke(); }
    if (r() < 0.5) { const kx = x + r() * w, ky = y + h * (0.3 + r() * 0.4); for (let q = 6; q > 0; q--) { g.strokeStyle = `rgba(50,25,10,${0.15 + q * 0.04})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(kx, ky, q * 5, q * 2.5, 0, 0, 7); g.stroke(); } }
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,230,190,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.restore(); g.strokeStyle = 'rgba(20,10,4,0.7)'; g.lineWidth = 3; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  };
  const map = canvas(W, W, (g) => {
    if (!herring) { for (let row = 0; row * PH < W; row++) { let x = -r() * 300; while (x < W) { const w = 280 + r() * 320; drawPlank(g, x, row * PH, w, PH, cols[Math.floor(r() * cols.length)]); x += w; } } }
    else { const L = 256, Wd = 64; for (let y = -L; y < W + L; y += Wd) for (let x = -L; x < W + L; x += L) { g.save(); g.translate(x + ((y / Wd) % 2) * L / 2, y); g.rotate(Math.PI / 4); drawPlank(g, 0, 0, L * 0.7, Wd * 0.7, cols[Math.floor(r() * cols.length)]); g.restore(); } }
    noiseLayer(g, W, W, r, 3000, ['#000', '#fff'], 1, 3, 0.02, 0.06);
  });
  const bump = canvas(W, W, (g) => { g.drawImage(map, 0, 0); const d = g.getImageData(0, 0, W, W); for (let i = 0; i < d.data.length; i += 4) { const l = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3; d.data[i] = d.data[i + 1] = d.data[i + 2] = l; } g.putImageData(d, 0, 0); });
  return { map: tex(map), bump: tex(bump, false) };
}

// office: green wallpaper with pattern above a wooden dado (v=0 floor)
export function officeWall(seed = 5) {
  const r = rng(seed), W = 1024;
  const map = canvas(W, W, (g) => {
    const split = W * 0.66; g.fillStyle = '#4a6a55'; g.fillRect(0, 0, W, split);
    for (let y = 0; y < split; y += 64) for (let x = (y / 64 % 2) * 32; x < W; x += 64) { g.fillStyle = 'rgba(230,210,150,0.25)'; g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 8, y); g.lineTo(x, y + 10); g.lineTo(x - 8, y); g.fill(); }
    for (let x = 0; x < W; x += 32) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(x, 0, 2, split); }
    noiseLayer(g, W, split, r, 3000, ['#203528', '#90b098'], 1, 3);
    blotches(g, W, split, r, 8, 'rgba(60,50,20,A)', 60, 200, 0.12);
    g.fillStyle = '#5a3820'; g.fillRect(0, split, W, W - split);
    for (let x = 0; x < W; x += 256) { g.fillStyle = '#6a4428'; g.fillRect(x + 24, split + 50, 208, W - split - 90); g.strokeStyle = 'rgba(20,10,4,0.7)'; g.lineWidth = 4; g.strokeRect(x + 24, split + 50, 208, W - split - 90); }
    g.fillStyle = '#3a2412'; g.fillRect(0, split, W, 22); g.fillStyle = 'rgba(255,220,170,0.25)'; g.fillRect(0, split, W, 5);
    noiseLayer(g, W, W, r, 2000, ['#000', '#fff'], 1, 2);
  });
  return { map: tex(map), bump: null };
}

export function woodPanel(seed = 6) { // courtroom wall panels
  const r = rng(seed), W = 1024;
  const map = canvas(W, W, (g) => {
    g.fillStyle = '#5c3a1e'; g.fillRect(0, 0, W, W);
    for (let x = 0; x < W; x += 256) for (let y = 0; y < W; y += 512) {
      g.fillStyle = '#6e4626'; g.fillRect(x + 20, y + 20, 216, 472);
      for (let k = 0; k < 30; k++) { g.strokeStyle = `rgba(40,20,8,${0.1 + r() * 0.2})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const xx = x + 20 + r() * 216; g.moveTo(xx, y + 20); g.bezierCurveTo(xx + (r() - 0.5) * 30, y + 150, xx + (r() - 0.5) * 30, y + 350, xx, y + 492); g.stroke(); }
      g.strokeStyle = 'rgba(255,220,170,0.2)'; g.lineWidth = 3; g.strokeRect(x + 22, y + 22, 212, 468); g.strokeStyle = 'rgba(20,10,4,0.7)'; g.strokeRect(x + 18, y + 18, 220, 476);
    }
    noiseLayer(g, W, W, r, 2500, ['#000', '#fff'], 1, 2);
  });
  return { map: tex(map), bump: null };
}

export function soil(seed = 7, base = '#9a6a42') {
  const r = rng(seed), W = 1024;
  const map = canvas(W, W, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, W, W); noiseLayer(g, W, W, r, 9000, ['#4a3020', '#c09068', '#6a4a30'], 2, 9, 0.06, 0.16);
    for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * W, rr = 5 + r() * 16; g.fillStyle = ['#8d7a66', '#6f6252', '#a39280', '#5a4a3a'][i % 4]; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; const q = rr * (0.7 + r() * 0.4); k ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.75) : g.moveTo(x + q, y); } g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x - rr * 0.3, y - rr * 0.4, rr * 0.5, rr * 0.2); }
    g.strokeStyle = 'rgba(50,30,15,0.5)'; g.lineWidth = 3; for (let i = 0; i < 10; i++) { let x = r() * W, y = r() * W; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 60; y += 10 + r() * 30; g.lineTo(x, y); } g.stroke(); }
  });
  const bump = canvas(W, W, (g) => { g.drawImage(map, 0, 0); });
  return { map: tex(map), bump: tex(bump, false) };
}

export function grass(seed = 8) {
  const r = rng(seed), W = 512;
  return { map: tex(canvas(W, W, (g) => { g.fillStyle = '#5f8a3c'; g.fillRect(0, 0, W, W); for (let i = 0; i < 5000; i++) { g.fillStyle = ['#6fa046', '#4f7d32', '#7fae55', '#557a30'][i % 4]; g.globalAlpha = 0.6; g.fillRect(r() * W, r() * W, 2, 5 + r() * 5); } g.globalAlpha = 1; })), bump: null };
}
export function gravel(seed = 9) {
  const r = rng(seed), W = 1024;
  const map = canvas(W, W, (g) => { g.fillStyle = '#857c70'; g.fillRect(0, 0, W, W); for (let i = 0; i < 6000; i++) { const x = r() * W, y = r() * W, s = 2 + r() * 7; g.fillStyle = `hsl(${25 + r() * 20},${5 + r() * 10}%,${35 + r() * 35}%)`; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); } });
  return { map: tex(map), bump: tex(map, false) };
}
export function sand(seed = 10) {
  const r = rng(seed), W = 1024;
  const map = canvas(W, W, (g) => { g.fillStyle = '#ecd39a'; g.fillRect(0, 0, W, W); noiseLayer(g, W, W, r, 30000, ['#d9bd80', '#fff1c8', '#c9a870'], 1, 3, 0.1, 0.3); for (let y = 0; y < W; y += 22) { g.strokeStyle = 'rgba(160,120,60,0.12)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= W; x += 16) g.lineTo(x, y + Math.sin(x * 0.02 + y) * 5); g.stroke(); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(r() * W, r() * W, 3 + r() * 4, 2 + r() * 3, r() * 3, 0, 7); g.fill(); } });
  return { map: tex(map), bump: tex(map, false) };
}
export function tiles(seed = 11, c1 = '#c8c2b4', c2 = '#8a8478') {
  const r = rng(seed), W = 1024, T = 128;
  const map = canvas(W, W, (g) => { for (let y = 0; y < W; y += T) for (let x = 0; x < W; x += T) { g.fillStyle = ((x + y) / T) % 2 ? c1 : c2; g.fillRect(x, y, T, T); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y, T, 3); g.fillRect(x, y, 3, T); } noiseLayer(g, W, W, r, 8000, ['#000', '#fff'], 1, 4, 0.03, 0.1); blotches(g, W, W, r, 14, 'rgba(60,50,30,A)', 40, 160, 0.14); });
  return { map: tex(map), bump: null };
}
// stripes for a prison uniform: n stripes across v
export function stripes(n = 6, a = '#e8e4d8', b = '#2a2a30') {
  return tex(canvas(64, 256, (g, w, h) => { for (let i = 0; i < n * 2; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(0, i * h / (n * 2), w, h / (n * 2) + 1); } const r = rng(3); noiseLayer(g, w, h, r, 300, ['#000', '#fff'], 1, 2, 0.03, 0.08); }));
}
export { canvas, tex };
