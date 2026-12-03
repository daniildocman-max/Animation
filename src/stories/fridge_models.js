// Models for «Убежище Холодильник»: retro fridge (paint / char shader, cutaway-ready), mushroom cloud, vent pipe with a bent end,
// supplies (cans, radio, flashlight, newspaper, bucket), paint roller, debris, mound section, hazmat suit details.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// fridge size: origin at the floor under the feet, front face at z = +D/2 of the body (group local), open front for the cutaway
export const FR = { W: 1.1, H: 2.1, D: 0.9, t: 0.06, feet: 0.08 };

// MeshStandardMaterial with object-space paint line (white below paintY) and charring
function paintMat(color, U, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.05, ...extra });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.paintY = U.paintY; sh.uniforms.charK = U.charK; sh.uniforms.wet = U.wet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; uniform float paintY, charK, wet;\nfloat hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float edge = paintY + 0.035 * sin(vLoc.x * 23.0 + vLoc.z * 17.0) + 0.02 * sin(vLoc.x * 61.0);
        float pk = 1.0 - smoothstep(edge - 0.01, edge + 0.01, vLoc.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.97, 0.95), pk);
        float n = hh(floor(vLoc.xy * 18.0) + floor(vLoc.z * 18.0)) * 0.5 + hh(floor(vLoc.xy * 5.0)) * 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.045, 0.04) + n * 0.08, charK * (0.82 + 0.18 * n));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, charK);');
  };
  m.customProgramCacheKey = () => 'fridgePaint';
  return m;
}

export function makeFridge() {
  const { W, H, D, t, feet } = FR; const g = new THREE.Group();
  const U = { paintY: { value: -1 }, charK: { value: 0 }, wet: { value: 0 } };
  const body = paintMat(0xd8342a, U), inner = new THREE.MeshStandardMaterial({ color: 0xdfe5ea, roughness: 0.55 }), chrome = metal(0xdfe4ea, 0.18);
  const y0 = feet, y1 = feet + H, z0 = -D / 2, z1 = D / 2;
  const part = (w, h, d, x, y, z, r = 0.02, mat = body) => { const geo = RB(w, h, d, r); geo.translate(x, y, z); const m = new THREE.Mesh(geo, mat); g.add(m); return m; };
  // shell (no front): back, sides, top, bottom; outer corners rounder on top
  part(W, H, t, 0, y0 + H / 2, z0 + t / 2, 0.025);
  part(t, H, D, -W / 2 + t / 2, y0 + H / 2, 0, 0.025); part(t, H, D, W / 2 - t / 2, y0 + H / 2, 0, 0.025);
  part(W, t * 1.6, D, 0, y1 - t * 0.8, 0, 0.04); part(W, t, D, 0, y0 + t / 2, 0, 0.02);
  // inner liner (white plastic) + light + shelves (cutaway)
  const IN = new THREE.Group(); g.add(IN);
  const liner = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), inner); m.position.set(x, y, z); IN.add(m); return m; };
  liner(W - 2 * t, H - 2.6 * t, 0.01, 0, y0 + H / 2, z0 + t + 0.005);
  for (const s of [-1, 1]) liner(0.01, H - 2.6 * t, D - t, s * (W / 2 - t - 0.005), y0 + H / 2, 0.03);
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.02, D - t - 0.05), inner); r.position.set(-W / 2 + t + 0.01, y0 + 0.4 + i * 0.25, 0.03); IN.add(r); const r2 = r.clone(); r2.position.x *= -1; IN.add(r2); }
  const shelf = new THREE.Group(); { const sm2 = new THREE.MeshStandardMaterial({ color: 0xd8eef8, roughness: 0.1, transparent: true, opacity: 0.55 }); const sh = new THREE.Mesh(new THREE.BoxGeometry(W - 2 * t - 0.02, 0.015, D - t - 0.06), sm2); shelf.add(sh); const lip = new THREE.Mesh(new THREE.BoxGeometry(W - 2 * t - 0.02, 0.03, 0.02), inner); lip.position.set(0, 0, (D - t - 0.06) / 2); shelf.add(lip); } shelf.position.set(0, y0 + 1.72, 0.03); IN.add(shelf);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff4d0, toneMapped: false })); bulb.position.set(0.3, y1 - t * 1.6 - 0.03, -0.15); IN.add(bulb);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.1), inner); lamp.position.set(0.3, y1 - t * 1.6 - 0.01, -0.15); IN.add(lamp);
  // feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.03, 0.035, feet, chrome, sx * (W / 2 - 0.1), feet / 2, sz * (D / 2 - 0.1), 12);
  // back coil (grille)
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, H * 0.7, 6), metal(0x2a2a2a, 0.5)); c.position.set(-0.36 + i * 0.09, y0 + H * 0.45, z0 - 0.03); g.add(c); }
  // door (hinge on the left, x = -W/2) — geometry in fridge-local coordinates offset from the hinge so the paint line matches
  const hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, z1); g.add(hinge);
  const door = new THREE.Group(); hinge.add(door);
  const dpart = (w, h, d, x, y, z, r, mat) => { const geo = RB(w, h, d, r); geo.translate(x + W / 2, y, z - z1); const m = new THREE.Mesh(geo, mat); door.add(m); return m; };
  dpart(W, H * 0.3 - 0.01, 0.07, 0, y1 - H * 0.15, z1 + 0.035, 0.03, body); // freezer
  dpart(W, H * 0.7 - 0.01, 0.07, 0, y0 + H * 0.35, z1 + 0.035, 0.03, body); // main door
  const gasket = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, H - 0.02, 0.02), sm(0x2a2a2a)); gasket.position.set(W / 2, y0 + H / 2, 0.0); door.add(gasket);
  const innerDoor = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, H - 0.2, 0.02), inner); innerDoor.position.set(W / 2, y0 + H / 2, -0.005); door.add(innerDoor);
  // chrome handles + badge
  for (const [y, h] of [[y1 - H * 0.15, 0.35], [y0 + H * 0.52, 0.7]]) { const hd = new THREE.Mesh(RB(0.05, h, 0.05, 0.02), chrome); hd.position.set(W - 0.1, y, 0.12); door.add(hd); for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), chrome); st.position.set(W - 0.1, y + s * (h / 2 - 0.04), 0.09); door.add(st); } }
  const badgeT = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#e8ecf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a6470'; c.font = 'bold italic 42px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОЛЮС', w / 2, h / 2 + 2); });
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.075, 0.012), new THREE.MeshStandardMaterial({ map: badgeT, metalness: 0.6, roughness: 0.25 })); badge.position.set(W / 2, y1 - H * 0.3 - 0.11, 0.075); door.add(badge);
  // magnets
  const mags = new THREE.Group(); door.add(mags); [[0.25, 1.35, 0xffd21f], [0.4, 1.22, 0x3ac85a], [0.22, 1.12, 0x3a8ae8]].forEach(([x, y, c], i) => { const m = new THREE.Mesh(i === 2 ? new THREE.IcosahedronGeometry(0.04, 2) : RB(0.09, 0.07, 0.03, 0.012), sm(c, { roughness: 0.3 })); m.position.set(x, y, 0.085); if (i === 2) m.scale.z = 0.5; mags.add(m); });
  const drawing = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.26), new THREE.MeshStandardMaterial({ map: canvasTex(128, 160, (c, w, h) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.lineWidth = 5; c.strokeStyle = '#e8302a'; c.beginPath(); c.arc(64, 70, 26, 0, 7); c.stroke(); c.strokeStyle = '#3a8ae8'; c.beginPath(); c.moveTo(64, 96); c.lineTo(64, 140); c.moveTo(40, 112); c.lineTo(88, 112); c.stroke(); c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(105, 22, 14, 0, 7); c.fill(); }), roughness: 0.9 }));
  drawing.position.set(0.72, 1.18, 0.074); drawing.rotation.z = -0.08; mags.add(drawing);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { U, hinge, door, IN, shelf, bulb, body };
  return g;
}

// soft puff sprite texture
export const puffTex = () => canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });

// mushroom cloud made of soft lumpy puffs: update(age, t, fade)
export function makeMushroom() {
  const g = new THREE.Group(); const r = rng(91); const puffs = [];
  const geo = new THREE.SphereGeometry(1, 22, 16); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const n = 1 + 0.1 * Math.sin(v.x * 4 + v.y * 3) * Math.cos(v.z * 5 + v.x) + 0.05 * Math.sin(v.y * 9 + v.z * 7); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); }
  const mk = (kind, u, a, rad, size) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe8dccc, emissive: 0xff7a2a, emissiveIntensity: 0, roughness: 1, fog: false, transparent: true })); g.add(m); puffs.push({ m, kind, u, a, rad, size, ph: r() * 6 }); };
  for (let i = 0; i < 30; i++) mk('stem', i / 29, r() * 6.28, 0.3 + r() * 0.7, 2.6 + r() * 1.2);
  for (let i = 0; i < 40; i++) mk('cap', r(), (i / 40) * 6.28, 0.75 + r() * 0.25, 4.2 + r() * 2.0);
  for (let i = 0; i < 14; i++) mk('top', r(), r() * 6.28, r() * 0.6, 5.0 + r() * 2.0);
  for (let i = 0; i < 22; i++) mk('base', r(), (i / 22) * 6.28, 0.6 + r() * 0.4, 3 + r() * 2.5);
  const fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false, fog: false, transparent: true })); g.add(fireball);
  g.userData.update = (age, t, fade = 0) => { // age: seconds since detonation (<0 hidden)
    g.visible = age > 0 && fade < 0.999; if (!g.visible) return;
    const grow = 1 - Math.exp(-age * 0.75); const H = 6 + 36 * grow; const capR = 5 + 10 * grow; const hot = Math.exp(-age * 0.6);
    const cool = Math.min(1, age / 12);
    for (const p of puffs) { const m = p.m; m.material.opacity = 1 - fade; let x, y, z, s, col;
      if (p.kind === 'stem') { y = p.u * H * 0.92; const rr = p.rad * (1.6 + 1.0 * grow) * (1 - p.u * 0.35); const a = p.a + t * 0.25 + p.u * 3; x = Math.cos(a) * rr; z = Math.sin(a) * rr; s = p.size * (0.55 + 0.5 * grow) * (0.85 + 0.35 * (1 - p.u)); m.material.emissiveIntensity = hot * 2.2 * (1 - p.u * 0.5); col = [0xc8b8a8, 0xe0d4c4]; }
      else if (p.kind === 'cap') { const a = p.a + t * 0.1; const v = p.u * 6.28 + t * 0.6; y = H + Math.sin(v) * capR * 0.32; const rr = capR * p.rad + Math.cos(v) * capR * 0.28; x = Math.cos(a) * rr; z = Math.sin(a) * rr; s = p.size * (0.5 + 0.7 * grow); m.material.emissiveIntensity = hot * 1.8 * (Math.sin(v) < 0 ? 1 : 0.5); col = [0xd8c8b4, 0xf4ece0]; }
      else if (p.kind === 'top') { y = H + capR * 0.38; x = Math.cos(p.a) * capR * p.rad; z = Math.sin(p.a) * capR * p.rad; s = p.size * (0.5 + 0.7 * grow); m.material.emissiveIntensity = hot * 1.2; col = [0xe8dccc, 0xfaf4ea]; }
      else { const rr = (5 + 16 * grow) * p.rad; y = 1.0 + p.u * 1.5; x = Math.cos(p.a) * rr; z = Math.sin(p.a) * rr; s = p.size * (0.4 + 0.6 * grow); m.material.emissiveIntensity = hot * 1.6; col = [0xb8a490, 0xd0c4b0]; }
      m.material.color.setHex(col[0]).lerp(new THREE.Color(col[1]), 0.5 + 0.5 * Math.sin(p.ph)).lerp(new THREE.Color(0x9a948c), cool * 0.4);
      m.position.set(x, y, z); m.scale.set(s, s * 0.82, s); m.rotation.set(p.ph + t * 0.1, p.ph, 0); }
    fireball.visible = age < 2.0; const fk = Math.min(1, age / 0.2); fireball.position.y = 5 + age * 7; fireball.scale.setScalar(3 + 8 * fk); fireball.material.opacity = Math.max(0, 1 - age / 2.0) * (1 - fade);
  };
  return g;
}

// vent pipe from the fridge top, straight up then a 180° bend (opening points down). build(k): 0..1 riser, bend(k)
export function makeVent(x, y0, y1, z, r = 0.075) {
  const g = new THREE.Group(); const m = metal(0xa8b0b8, 0.3);
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 20, 1, true), m); riser.geometry.translate(0, 0.5, 0); riser.position.set(x, y0, z); g.add(riser);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.4, r * 1.4, 0.05, 20), m); collar.position.set(x, y0 + 0.02, z); g.add(collar);
  const R = 0.2; const bend = new THREE.Group(); bend.position.set(x + R, y1, z); g.add(bend);
  const tor = new THREE.Mesh(new THREE.TorusGeometry(R, r, 14, 24, Math.PI), m); bend.add(tor);
  const down = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 20, 1, true), m); down.position.set(R, -0.11, 0); bend.add(down);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 20), m); lip.rotation.x = Math.PI / 2; lip.position.set(R, -0.22, 0); bend.add(lip);
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 16), sm(0x2a2a2a, { side: THREE.DoubleSide })); mesh.rotation.x = Math.PI / 2; mesh.position.set(R, -0.2, 0); bend.add(mesh);
  shadowAll(g);
  g.userData = { riser, bend, collar, mouth: V3(x + 2 * R, y1 - 0.22, z), top: V3(x + R, y1 + R, z), set: (k, kb) => { riser.scale.y = Math.max(0.001, (y1 - y0) * k); riser.visible = k > 0.001; collar.visible = k > 0.001; bend.visible = kb > 0.001; bend.scale.setScalar(Math.max(0.001, kb)); } };
  return g;
}

// ---- supplies ----
export function makeCan(col = 0xd8302a, seed = 1) {
  const g = new THREE.Group(); const lab = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#' + new THREE.Color(col).getHexString(); c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(0, 22, w, 20); c.fillStyle = '#222'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText(['ТУШЁНКА', 'ФАСОЛЬ', 'КАША'][seed % 3], w / 2, 37); });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.11, 18), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.4, metalness: 0.2 })); c.position.y = 0.055; g.add(c);
  for (const y of [0.002, 0.108]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.051, 0.006, 18), metal(0xc8ccd0, 0.3)); l.position.y = y; g.add(l); }
  shadowAll(g); return g;
}
export function makeRadio() {
  const g = new THREE.Group(); box(g, 0.32, 0.18, 0.1, sm(0x3a8a6a, { roughness: 0.5 }), 0, 0.09, 0, 0.025);
  const grill = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), sm(0x2a2a2a)); grill.position.set(-0.07, 0.09, 0.052); g.add(grill);
  box(g, 0.1, 0.05, 0.01, new THREE.MeshStandardMaterial({ color: 0xffe8a0, emissive: 0xffc040, emissiveIntensity: 0.6 }), 0.08, 0.12, 0.052);
  for (const x of [0.05, 0.11]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 12), metal(0xc8c8c8)); k.rotation.x = Math.PI / 2; k.position.set(x, 0.05, 0.055); g.add(k); }
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6), metal(0xd0d0d0)); ant.position.set(0.12, 0.3, -0.02); ant.rotation.z = -0.35; g.add(ant);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16, Math.PI), sm(0x2a2a2a)); hd.position.set(0, 0.18, 0); g.add(hd);
  shadowAll(g); return g;
}
export function makeFlashlight() {
  const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 14), sm(0xffb020, { roughness: 0.4 })); body.rotation.z = Math.PI / 2; g.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.026, 0.06, 16), metal(0x3a3a3a)); head.rotation.z = -Math.PI / 2; head.position.x = 0.1; g.add(head);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), new THREE.MeshBasicMaterial({ color: 0xfff6d0, toneMapped: false })); lens.rotation.y = Math.PI / 2; lens.position.x = 0.131; g.add(lens);
  shadowAll(g); g.userData.lens = lens; return g;
}
export function makeNewspaper() {
  const g = new THREE.Group();
  const tex = canvasTex(512, 384, (c, w, h) => { c.fillStyle = '#f2eee2'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = 'bold 52px serif'; c.textAlign = 'center'; c.fillText('ВЕСТИ', w / 2, 58); c.fillRect(20, 72, w - 40, 4);
    c.fillStyle = '#c8241a'; c.font = 'bold 54px sans-serif'; c.fillText('ПОДПИШИСЬ!', w / 2, 140); c.fillStyle = '#9a9a9a'; c.fillRect(30, 168, 200, 140); c.fillStyle = '#5a5a5a'; c.beginPath(); c.arc(130, 238, 40, 0, 7); c.fill();
    c.fillStyle = '#444'; for (let i = 0; i < 9; i++) c.fillRect(250, 172 + i * 16, 230 - (i % 3) * 30, 7); for (let i = 0; i < 4; i++) c.fillRect(30, 320 + i * 14, w - 60 - (i % 2) * 80, 6); });
  const back = canvasTex(512, 384, (c, w, h) => { c.fillStyle = '#ece7da'; c.fillRect(0, 0, w, h); c.fillStyle = '#555'; for (let i = 0; i < 20; i++) c.fillRect(30, 30 + i * 17, w - 60 - (i % 4) * 40, 7); });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); g.add(front);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34), new THREE.MeshStandardMaterial({ map: back, roughness: 0.9 })); b.rotation.y = Math.PI; g.add(b);
  return g;
}
export function makePailBucket() { // galvanised bucket (sits on y=0)
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.32, 22, 1, true), m); b.position.y = 0.16; g.add(b);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.13, 22), m); bt.rotation.x = -Math.PI / 2; bt.position.y = 0.005; g.add(bt);
  for (const y of [0.1, 0.22]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.13 + y * 0.13, 0.008, 6, 22), m); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.012, 6, 22), m); rim.rotation.x = Math.PI / 2; rim.position.y = 0.32; g.add(rim);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.007, 6, 20, Math.PI), metal(0x777777)); hd.position.y = 0.32; hd.rotation.x = -0.6; g.add(hd);
  shadowAll(g); return g;
}
export function makeRoller() { // paint roller on a handle; grip at origin, extends along -y
  const g = new THREE.Group(); cyl(g, 0.014, 0.014, 0.9, sm(0x3a6ad8), 0, -0.45, 0, 8);
  const fr = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.007, 6, 12, Math.PI), metal(0x9a9a9a)); fr.position.set(0, -0.97, 0); fr.rotation.z = Math.PI; g.add(fr);
  const rol = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 16), sm(0xf8f8f4, { roughness: 1 })); rol.rotation.z = Math.PI / 2; rol.position.set(0, -1.04, 0); g.add(rol);
  shadowAll(g); g.userData.roll = rol; return g;
}
export function makePaintCan() {
  const g = new THREE.Group(); const lab = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a6ad8'; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 26, w, 26); c.fillStyle = '#222'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('БЕЛАЯ', w / 2, 70); c.font = 'bold 22px sans-serif'; c.fillText('КРАСКА', w / 2, 96); });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.26, 22), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.5 })); b.position.y = 0.13; g.add(b);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 22), sm(0xfafaf6, { roughness: 0.2 })); top.position.y = 0.262; g.add(top);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.01, 6, 22), metal(0xaaaaaa)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.262; g.add(rim);
  shadowAll(g); return g;
}
export function makeLeaf() {
  const s = new THREE.Shape(); s.moveTo(0, -0.12); s.quadraticCurveTo(0.09, -0.02, 0, 0.13); s.quadraticCurveTo(-0.09, -0.02, 0, -0.12);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), sm(0x5aa83a, { side: THREE.DoubleSide })); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 4), sm(0x3a6a2a)); st.position.y = -0.14; m.add(st); return m;
}
export function makeGnome() {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 14), sm(0x3a6ad8)); b.position.y = 0.13; g.add(b);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), sm(0xf2c49b)); hd.position.y = 0.3; g.add(hd);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 12), sm(0xffffff)); beard.rotation.x = Math.PI; beard.position.set(0, 0.24, 0.04); g.add(beard);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 14), sm(0xe8302a)); hat.position.y = 0.43; g.add(hat); shadowAll(g); return g;
}
// trapezoid prism (section through the earth mound), pieces split around the vent slot [sx0,sx1]
export function moundGeo(b0, b1, top0, top1, h, z0, z1, depthCol, sx0, sx1, zs) {
  const geos = [];
  const xAt = (y, left) => (left ? b0 + (top0 - b0) * y / h : b1 + (top1 - b1) * y / h);
  const prism = (pts, za, zb) => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: zb - za, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, za); return g; };
  geos.push(prism([[b0, 0], [b1, 0], [top1, h], [top0, h]], z0, zs));
  geos.push(prism([[b0, 0], [sx0, 0], [sx0, h], [top0, h]], zs, z1));
  geos.push(prism([[sx1, 0], [b1, 0], [top1, h], [sx1, h]], zs, z1));
  for (const g of geos) { const p = g.attributes.position, n = g.attributes.normal; const uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.5) uv.setXY(i, x / 0.6, z / 0.6); else if (ax > 0.5) uv.setXY(i, z / 0.6, y / 0.6); else uv.setXY(i, x / 0.6, y / 0.6); const c = depthCol(x, y); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); }
  return geos;
}
