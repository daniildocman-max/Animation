import * as THREE from 'three';

// ---------- math / easing ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const easeIn = (x) => { x = clamp(x); return x * x * x; };
export const easeOut = (x) => { x = clamp(x); return 1 - Math.pow(1 - x, 3); };
export const easeOutBack = (x, s = 1.7) => { x = clamp(x); const c3 = s + 1; return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
export const easeInBack = (x, s = 1.7) => { x = clamp(x); return (s + 1) * x * x * x - s * x * x; };
// damped oscillation after time t0 (returns 0 before)
export const wobble = (t, t0, freq = 6, decay = 5) => (t < t0 ? 0 : Math.sin((t - t0) * freq * Math.PI * 2) * Math.exp(-(t - t0) * decay));
// bounce landing: height above ground for object dropped with restitution
export function bounceY(t, h0, g = 18, rest = 0.35, n = 3) {
  // time to fall from h0
  let tt = t, v = 0, y = h0;
  const tf = Math.sqrt(2 * h0 / g);
  if (tt < tf) return h0 - 0.5 * g * tt * tt;
  tt -= tf; v = g * tf * rest;
  for (let i = 0; i < n; i++) {
    const tu = 2 * v / g;
    if (tt < tu) return v * tt - 0.5 * g * tt * tt;
    tt -= tu; v *= rest;
  }
  return 0;
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const noise1 = (x) => { const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };

// keyframe track: [[t, value], ...] values numbers or arrays; ease per segment (default smooth)
export function track(keys, t, ease = smooth) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1, e] = keys[i + 1];
    if (t <= t1) {
      const k = (e || ease)((t - t0) / (t1 - t0));
      if (Array.isArray(v0)) return v0.map((a, j) => lerp(a, v1[j], k));
      return lerp(v0, v1, k);
    }
  }
  return keys[keys.length - 1][1];
}

// ---------- materials ----------
export const BLACK = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false });
const matCache = new Map();
export function flat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.unique && matCache.has(key)) return matCache.get(key);
  const o = { ...opts }; delete o.unique;
  const m = new THREE.MeshBasicMaterial({ color, ...o }); m.toneMapped = false;
  if (!opts.unique) matCache.set(key, m);
  return m;
}
export function std(color, rough = 0.8, metal = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

// ---------- 2D shapes with black outlines ----------
// stroke strip along points
export function strokeGeom(pts, w, closed = true) {
  const n = pts.length; const pos = []; const idx = [];
  const P = closed ? pts : pts;
  for (let i = 0; i < n; i++) {
    const p = P[i];
    const prev = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let dx1 = p.x - prev.x, dy1 = p.y - prev.y, dx2 = next.x - p.x, dy2 = next.y - p.y;
    let l1 = Math.hypot(dx1, dy1) || 1, l2 = Math.hypot(dx2, dy2) || 1;
    dx1 /= l1; dy1 /= l1; dx2 /= l2; dy2 /= l2;
    if (!closed && i === 0) { dx1 = dx2; dy1 = dy2; }
    if (!closed && i === n - 1) { dx2 = dx1; dy2 = dy1; }
    let nx = -(dy1 + dy2), ny = dx1 + dx2; let nl = Math.hypot(nx, ny);
    if (nl < 1e-5) { nx = -dy1; ny = dx1; nl = 1; }
    nx /= nl; ny /= nl;
    const dot = nx * -dy1 + ny * dx1; const m = Math.min(2.5, 1 / Math.max(0.2, dot));
    const h = w / 2 * m;
    pos.push(p.x + nx * h, p.y + ny * h, 0, p.x - nx * h, p.y - ny * h, 0);
  }
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = ((i + 1) % n) * 2;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// round caps for open strokes
function capDisc(p, r) { const g = new THREE.CircleGeometry(r, 16); g.translate(p.x, p.y, 0); return g; }

export function outlined(shape, color, lw = 0.035, opts = {}) {
  const grp = new THREE.Group();
  const fillMat = color instanceof THREE.Material ? color : flat(color);
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), fillMat);
  grp.add(fill);
  if (lw > 0) {
    const pts = shape.getSpacedPoints(opts.res || 64);
    pts.pop();
    const line = new THREE.Mesh(strokeGeom(pts, lw, true), opts.lineMat || BLACK);
    line.position.z = 0.002;
    grp.add(line);
    grp.userData.line = line;
  }
  grp.userData.fill = fill;
  return grp;
}
export function line2d(points, w, mat = BLACK, caps = true) {
  const pts = points.map((p) => (p.isVector2 ? p : new THREE.Vector2(p[0], p[1])));
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(strokeGeom(pts, w, false), mat));
  if (caps) {
    grp.add(new THREE.Mesh(capDisc(pts[0], w / 2), mat));
    grp.add(new THREE.Mesh(capDisc(pts[pts.length - 1], w / 2), mat));
  }
  return grp;
}
export function ellipseShape(rx, ry, cx = 0, cy = 0) { const s = new THREE.Shape(); s.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, false, 0); return s; }
export function roundRectShape(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape(); const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
export function polyShape(pts) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.closePath(); return s; }
export function smoothShape(pts) { // closed catmull-rom through points
  const c = new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(p[0], p[1])).concat([new THREE.Vector2(pts[0][0], pts[0][1])]));
  const s = new THREE.Shape(c.getPoints(80)); return s;
}
export function starShape(r1, r2, n = 5) { const p = []; for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n; const r = i % 2 ? r2 : r1; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return polyShape(p); }

// ---------- canvas textures ----------
export function canvasTex(w, h, draw, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function speckle(g, w, h, n, colors, rmin, rmax, seed = 1) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    g.globalAlpha = 0.15 + r() * 0.5;
    const rr = rmin + r() * (rmax - rmin);
    g.beginPath(); g.ellipse(r() * w, r() * h, rr, rr * (0.5 + r()), r() * 3, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}
// soft round sprite
export const softDot = (() => { let t; return () => t || (t = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); })); })();

// ---------- keyframed character animation ----------
const DISCRETE = new Set(['eyes', 'mouth', 'noBrow', 'tear']);
export class Anim {
  constructor() { this.pk = {}; this.fk = {}; this.segs = []; }
  P(t, pose, ease) { for (const k in pose) (this.pk[k] ||= []).push([t, pose[k], ease]); return this; }
  F(t, face, ease) { for (const k in face) (this.fk[k] ||= []).push([t, face[k], ease]); return this; }
  // anchor segments
  hold(t, pos) { this.segs.push({ type: 'hold', t0: t, t1: t, to: pos }); return this; }
  walk(t0, t1, to, steps, opts = {}) { this.segs.push({ type: 'walk', t0, t1, to, n: steps, lift: opts.lift ?? 0.12, bob: opts.bob ?? 0.035 }); return this; }
  glide(t0, t1, to, ease = smoother) { this.segs.push({ type: 'glide', t0, t1, to, ease }); return this; }
  fn(t0, t1, f) { this.segs.push({ type: 'fn', t0, t1, f }); return this; }
  build() {
    for (const k in this.pk) this.pk[k].sort((a, b) => a[0] - b[0]);
    for (const k in this.fk) this.fk[k].sort((a, b) => a[0] - b[0]);
    this.segs.sort((a, b) => a.t0 - b.t0);
    let cur = this.segs[0].to;
    for (const s of this.segs) { s.from = cur; if (s.type !== 'fn') cur = s.to; else cur = s.f(s.t1); }
    return this;
  }
  static sample(keys, t, discrete) {
    if (!keys) return undefined;
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, v0] = keys[i], [t1, v1, e] = keys[i + 1];
      if (t < t1) {
        if (discrete || typeof v0 === 'boolean' || typeof v0 === 'string') return v0;
        const k = (e || smoother)(clamp((t - t0) / (t1 - t0)));
        if (Array.isArray(v0)) return v0.map((a, j) => (Array.isArray(a) ? a.map((b, m) => lerp(b, v1[j][m], k)) : lerp(a, v1[j], k)));
        return lerp(v0, v1, k);
      }
    }
    return keys[keys.length - 1][1];
  }
  pose(t) { const o = {}; for (const k in this.pk) o[k] = Anim.sample(this.pk[k], t, false); return o; }
  face(t) { const o = {}; for (const k in this.fk) o[k] = Anim.sample(this.fk[k], t, DISCRETE.has(k)); return o; }
  // anchor + foot plants (world xz) + lifts
  anchor(t) {
    let s = this.segs[0];
    for (const g of this.segs) if (g.t0 <= t) s = g;
    const A = s.from, B = s.to;
    const res = { pos: [...(A || [0, 0])], y: 0, plants: null, lifts: [0, 0], walking: false, phase: 0, dir: [0, 0] };
    if (s.type === 'hold') { res.pos = [...B]; return res; }
    if (s.type === 'fn') { const r = s.f(Math.min(t, s.t1)); res.pos = [r[0], r[1]]; res.y = r[2] || 0; return res; }
    const u = clamp((t - s.t0) / (s.t1 - s.t0));
    if (s.type === 'glide') { const k = s.ease(u); res.pos = [lerp(A[0], B[0], k), lerp(A[1], B[1], k)]; return res; }
    // walk
    const n = s.n, slots = n + 1; const k = u * slots; const i = Math.min(slots - 1, Math.floor(k)); const f = k - i;
    const footS = [0, 0]; const lifts = [0, 0];
    for (let foot = 0; foot < 2; foot++) {
      let prog = 0;
      for (let st = 0; st < slots; st++) {
        const mover = st < n ? st % 2 : (n - 1 + 1) % 2; // final slot: lagging foot
        if (mover !== foot) continue;
        const target = st < n ? Math.min(1, (st + 1) / n) : 1;
        if (u >= 1 || st < i) prog = target;
        else if (st === i) { const e = smooth(f); prog = lerp(prog, target, e); lifts[foot] = Math.sin(f * Math.PI) * s.lift; }
      }
      footS[foot] = prog;
    }
    const P = (p) => [lerp(A[0], B[0], p), lerp(A[1], B[1], p)];
    res.plants = [P(footS[0]), P(footS[1])];
    const body = smooth(u) * 0.35 + ((footS[0] + footS[1]) / 2) * 0.65;
    res.pos = P(body);
    res.lifts = lifts; res.walking = u > 0 && u < 1; res.phase = k;
    res.y = res.walking ? Math.abs(Math.sin(k * Math.PI)) * s.bob : 0;
    const dl = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; res.dir = [(B[0] - A[0]) / dl, (B[1] - A[1]) / dl];
    return res;
  }
}
