// Models for «Зыбучий песок»: heroine (hair, face with lashes, dress), bouquet, warning sign, picnic set, ammonite.
import * as THREE from 'three';
import { rng, canvasTex } from '../lib.js';
import { V3, sm, box, cyl, shadowAll } from './raft_models.js';
import { makeSmoothHair } from '../style1.js';
export { V3, sm, box, cyl, shadowAll };

// ---------- plasticine look (finger prints + tone); then applyMatte() softens it ----------
let CB = null, CT = null;
export function clay(ch) {
  CB ||= canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.5)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.22)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7; g.save(); g.translate(x, y); g.rotate(r() * 3); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.3)' : 'rgba(190,190,190,0.2)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); } }, [1.5, 1.5], false);
  CT ||= canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '205,205,205'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
  const done = new Set(); ch.group.traverse((o) => { if (!o.isMesh || o === ch.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = CT; m.bumpMap = CB; m.bumpScale = 6; m.roughness = 0.5; m.needsUpdate = true; });
  ch.group.traverse((o) => { if (o.isMesh && o !== ch.faceMesh) o.castShadow = true; });
}

// ---------- girl: smooth long hair, bow, dress, lashes and blush painted over the face texture ----------
export function dressGirl(ch, { hair = '#6a3418', dress = '#ff5f96' } = {}) {
  ch.hair.visible = false; const cap = makeSmoothHair(hair, { front: 0.27, side: 0.52, back: 0.7, R: 0.328 }); ch.head.add(cap); ch.hairMesh = cap; const hm = cap.material;
  const back = new THREE.Group(); back.position.set(0, 0.32, -0.17); ch.head.add(back); ch.backHair = back; // long hair behind the head: swings
  for (const [x, y, z, sx, sy, sz] of [[0, -0.2, -0.05, 0.27, 0.34, 0.12], [-0.17, -0.2, 0.02, 0.12, 0.32, 0.11], [0.17, -0.2, 0.02, 0.12, 0.32, 0.11], [0, -0.42, -0.06, 0.2, 0.2, 0.09]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), hm); m.scale.set(sx, sy, sz); m.position.set(x, y, z); back.add(m); }
  const bow = new THREE.Group(), bm = sm(0xffd21f); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), bm); b.scale.set(1.15, 0.8, 0.5); b.position.x = s * 0.075; b.rotation.z = s * 0.45; bow.add(b); } bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), bm)); bow.position.set(0.2, 0.6, 0.1); bow.rotation.set(-0.3, 0.4, -0.5); ch.head.add(bow); ch.bow = bow;
  const dots = canvasTex(256, 128, (g, w, h) => { g.fillStyle = dress; g.fillRect(0, 0, w, h); g.fillStyle = '#fff4f0'; for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 32 + (y % 2) * 16 + 8, y * 32 + 16, 6, 0, 7); g.fill(); } });
  const pts = [[0.2, 0.1], [0.225, 0.0], [0.27, -0.14], [0.34, -0.32], [0.385, -0.46], [0.375, -0.475], [0.3, -0.42]].map(([x, y]) => new THREE.Vector2(x, y));
  const sk = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshStandardMaterial({ map: dots, side: THREE.DoubleSide })); sk.scale.z = 0.82; ch.hips.add(sk); ch.skirtMesh = sk;
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.022, 10, 36), bm); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.76, 1); belt.position.y = 0.1; ch.hips.add(belt);
  const base = ch.setFace.bind(ch); const cache = new Map();
  ch.setFace = (f) => { base(f); const key = JSON.stringify(ch.face); if (!cache.has(key)) { const src = ch.faceMat.map.image; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); const cx = c.width / 2, cy = c.height / 2, ey = cy - 12;
      for (const s of [-1, 1]) { const x = cx + s * 175, y = cy + 78, gr = g.createRadialGradient(x, y, 0, x, y, 42); gr.addColorStop(0, 'rgba(255,90,110,0.55)'); gr.addColorStop(1, 'rgba(255,90,110,0)'); g.fillStyle = gr; g.fillRect(x - 45, y - 45, 90, 90); }
      g.drawImage(src, 0, 0); const up = ch.face.eyes === 'open' || ch.face.eyes === 'wide' || ch.face.eyes === 'happy'; g.strokeStyle = '#141010'; g.lineCap = 'round'; g.lineWidth = 11;
      const R = ch.face.eyes === 'wide' ? 60 : ch.face.eyes === 'happy' ? 20 : 48; if (up) for (const s of [-1, 1]) for (const a of [0.35, 0.8]) { const x0 = cx + s * (128 + Math.cos(a) * 44), y0 = ey - Math.sin(a) * R; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + s * 24, y0 - 17); g.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(key, t); } ch.faceMat.map = cache.get(key); };
  ch.setFace({});
}

export function makeBouquet() { // stems down (-y), flowers up
  const g = new THREE.Group(); const wrap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff2dc, side: THREE.DoubleSide })); wrap.rotation.x = Math.PI; wrap.position.y = 0.1; g.add(wrap);
  const cols = [0xe8302a, 0xff7ab0, 0xffd21f, 0xe8302a, 0xffffff, 0xff7ab0, 0xe8302a]; const leaf = sm(0x4a9a3a);
  for (let i = 0; i < 7; i++) { const a = i * 1.047, r = i ? 0.1 : 0; const f = new THREE.Group(); f.position.set(Math.cos(a) * r, 0.3 + (i ? 0 : 0.05), Math.sin(a) * r); const m = sm(cols[i]); for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), m); p.position.set(Math.cos(k * 1.257) * 0.034, 0, Math.sin(k * 1.257) * 0.034); f.add(p); } const c = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), sm(cols[i] === 0xffd21f ? 0xb06a20 : 0xffc83a)); c.position.y = 0.024; f.add(c); f.rotation.set(Math.sin(a) * 0.5 * (i ? 1 : 0), 0, -Math.cos(a) * 0.5 * (i ? 1 : 0)); g.add(f);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), leaf); l.scale.set(1, 0.4, 0.5); l.position.set(Math.cos(a + 0.5) * 0.13, 0.25, Math.sin(a + 0.5) * 0.13); l.rotation.y = -a; g.add(l); }
  cyl(g, 0.03, 0.035, 0.16, leaf, 0, -0.11, 0, 10); shadowAll(g); return g;
}
export function makeSign() {
  const g = new THREE.Group(); const W = sm(0x9a6a3c); cyl(g, 0.045, 0.055, 1.5, W, 0, 0.6, 0, 12);
  const t = canvasTex(768, 448, (c, w, h) => { c.fillStyle = '#f2b52a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a1d14'; c.lineWidth = 20; c.strokeRect(22, 22, w - 44, h - 44); c.fillStyle = '#2a1d14'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 92px Mont'; c.fillText('ОСТОРОЖНО!', w / 2, 125); c.font = '900 100px Mont'; c.fillText('ЗЫБУЧИЙ', w / 2, 235); c.fillText('ПЕСОК', w / 2, 340); });
  const b = box(g, 1.15, 0.68, 0.06, W, 0, 1.15, 0.05, 0.025); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.63), new THREE.MeshStandardMaterial({ map: t })); f.position.set(0, 1.15, 0.0815); g.add(f); void b; shadowAll(g); return g;
}
export function makePicnic() {
  const g = new THREE.Group(); const t = canvasTex(512, 512, (c, w) => { c.fillStyle = '#fff6ea'; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(226,48,52,0.55)'; for (let i = 0; i < 8; i += 2) { c.fillRect(i * 64, 0, 64, w); c.fillRect(0, i * 64, w, 64); } });
  box(g, 2.7, 0.03, 1.7, new THREE.MeshStandardMaterial({ map: t }), 0, 0.03, 0, 0.012);
  const bk = new THREE.Group(), wv = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#b87a3c'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#c98d4c' : '#9c622c'; c.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); } }), wm = new THREE.MeshStandardMaterial({ map: wv });
  box(bk, 0.56, 0.3, 0.36, wm, 0, 0.16, 0, 0.04); box(bk, 0.6, 0.05, 0.4, sm(0x8a5528), 0, 0.33, 0, 0.02); const h = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.022, 10, 30, Math.PI), sm(0x8a5528)); h.position.y = 0.34; bk.add(h);
  const lb = canvasTex(512, 128, (c, w, hh) => { c.fillStyle = '#e8302a'; c.fillRect(0, 0, w, hh); c.fillStyle = '#fff'; c.font = '900 66px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, hh / 2 + 4); }); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.125), new THREE.MeshStandardMaterial({ map: lb })); p.position.set(0, 0.17, 0.184); bk.add(p); bk.position.set(0, 0.05, 0.52); g.add(bk);
  for (const x of [-0.42, 0.42]) { cyl(g, 0.05, 0.04, 0.13, sm(x < 0 ? 0x3aa8ff : 0xffd21f), x, 0.11, 0.5, 18); }
  const wml = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16, 0, Math.PI), sm(0xf0484a)); void wml; shadowAll(g); return g;
}
export function makeAmmonite(r = 0.2) { const g = new THREE.Group(), m = sm(0xd8c4a0); for (let i = 0; i < 34; i++) { const a = i * 0.42, q = r * (1 - i / 38); const b = new THREE.Mesh(new THREE.SphereGeometry(r * 0.27 * (1 - i / 42), 12, 8), m); b.position.set(Math.cos(a) * q, Math.sin(a) * q, 0); b.scale.z = 0.5; g.add(b); } return g; }
