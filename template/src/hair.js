// Hair and hats made in code, sized to a head: a shaped cap plus locks, curls or a bun. Or load your own model.
//   style: 'bald' | 'buzz' | 'short' | 'messy' | 'swoop' | 'curly' | 'afro' | 'long' | 'bun' | 'sides'
// Head coordinates: the origin is the bottom of the head, y is up, +z is the face.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tube } from './rig.js';
import { rng, cv, tex } from './faces.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a point on the head's outline `u` of the way around (0 = back, 0.25 = the person's right, 0.5 = front), pushed out by `off`
function rim(h, u, off = 0) { const t = u * 2 * Math.PI, s = -Math.sin(t), c = -Math.cos(t), k = Math.pow(Math.pow(Math.abs(s), h.n) + Math.pow(Math.abs(c), h.n), -1 / h.n); return [s * k * (h.w / 2 + off), c * k * (h.d / 2 + off)]; }

// the cap: a shell over the head. front / side / back = how low the hairline sits there, as a share of the head's height
function cap(h, o, seed = 1) {
  const y1 = h.h + o.t;
  return tube({ a: h.w / 2 + o.t, b: h.d / 2 + o.t, n: h.n, y0: 0, y1, rt: h.r + o.t * 0.9, rb: 0.02, rows: 14, around: 96, shape: (x, y, z, u) => {
    const d = Math.abs(u - 0.5), lowF = mix(o.side, o.front, sstep(0.27, 0.15, d)), low = mix(lowF, o.back, sstep(0.30, 0.44, d)) + 0.012 * Math.sin(u * 56 + seed) + 0.008 * Math.sin(u * 131 + seed * 2);
    return [x, y1 - (y1 - y) * (y1 - h.h * low) / y1, z];
  } });
}
// a ring of hair around the sides and back, open at the front and on top (a balding head)
function band(h, o, seed = 1) {
  const y1 = h.h * o.top;
  return tube({ a: h.w / 2 + o.t, b: h.d / 2 + o.t, n: h.n, y0: 0, y1, rt: 0.06, rb: 0.03, rows: 8, around: 96, shape: (x, y, z, u) => { const d = Math.abs(u - 0.5), low = mix(o.top - 0.02, o.back, sstep(0.20, 0.34, d)) + 0.02 * Math.sin(u * 40 + seed), top = 1 - 0.10 * sstep(0.34, 0.22, d) + 0.012 * Math.sin(u * 61 + seed * 3), yy = y1 * top; return [x, yy - (y1 - y) * (yy - h.h * low) / y1, z]; } });
}
// a lock: a flattened strand that tapers to a point, along a curve from its root through p1 to its tip
function lock(p0, p1, p2, w, th, cy = 0.6, seg = 7) {
  const ar = 6, C = new THREE.QuadraticBezierCurve3(V(...p0), V(...p1), V(...p2)), pos = [], uv = [], idx = [], c0 = V(0, cy, 0);
  for (let j = 0; j <= seg; j++) {
    const t = j / seg, P = C.getPoint(t), T = C.getTangent(t), N = P.clone().sub(c0); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-8) N.set(0, 1, 0); N.normalize(); const B = new THREE.Vector3().crossVectors(T, N).normalize();
    const k = Math.pow(1 - t, 0.75) * (0.6 + 0.4 * Math.min(1, t * 5)), ww = Math.max(0.004, w * k), tt = Math.max(0.003, th * k);
    for (let i = 0; i < ar; i++) { const a = i / ar * 2 * Math.PI, c = Math.cos(a) * ww, s = Math.sin(a) * tt; pos.push(P.x + B.x * c + N.x * s, P.y + B.y * c + N.y * s, P.z + B.z * c + N.z * s); uv.push(i / ar, t); }
  }
  for (let j = 0; j < seg; j++) for (let i = 0; i < ar; i++) { const a = j * ar + i, b = j * ar + (i + 1) % ar, c = a + ar, d = b + ar; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const blob = (x, y, z, s) => { const g = new THREE.IcosahedronGeometry(s, 1); g.translate(x, y, z); return g; };

const STYLES = {
  bald: () => [],
  buzz: (h, r, sd) => [cap(h, { t: 0.035, front: 0.80, side: 0.62, back: 0.48 }, sd)],
  short(h, r, sd) {                                    // neat: combed forward into a fringe
    const P = [cap(h, { t: 0.06, front: 0.80, side: 0.58, back: 0.42 }, sd)], hx = h.w / 2, hz = h.d / 2;
    for (let i = 0; i < 11; i++) { const x = (i / 10 - 0.5) * 1.72 * hx + (r() - 0.5) * 0.05; P.push(lock([x * 0.9, h.h + 0.03, -hz * 0.45], [x, h.h + 0.16, hz * 0.35], [x * 1.04, h.h * (0.79 + r() * 0.05), hz + 0.075], 0.17, 0.075, h.h / 2)); }
    return P;
  },
  messy(h, r, sd) {                                    // tufts in every direction, a loose fringe
    const P = [cap(h, { t: 0.07, front: 0.82, side: 0.55, back: 0.40 }, sd)], hz = h.d / 2;
    for (let i = 0; i < 28; i++) { const u = r(), yf = 0.60 + r() * 0.36; if (Math.abs(u - 0.5) < 0.2 && yf < 0.86) continue; const [x, z] = rim(h, u, 0.03), o = V(x, 0, z).normalize(), l = 0.20 + r() * 0.20, up = 0.15 + r() * 0.7, root = [x, h.h * yf, z], tip = [x + o.x * l + (r() - 0.5) * 0.2, h.h * yf + up * l, z + o.z * l + (r() - 0.5) * 0.2]; P.push(lock(root, [x + o.x * l * 0.75, h.h * yf + up * l * 0.25, z + o.z * l * 0.75], tip, 0.20 + r() * 0.09, 0.10, h.h / 2)); }
    for (let i = 0; i < 14; i++) { const x = (r() - 0.5) * h.w * 0.75, z = (r() - 0.5) * h.d * 0.75, dx = (r() - 0.5) * 0.7, dz = (r() - 0.5) * 0.7 + 0.15, l = 0.22 + r() * 0.18; P.push(lock([x, h.h + 0.04, z], [x + dx * l * 0.3, h.h + 0.04 + l * 0.8, z + dz * l * 0.3], [x + dx * l, h.h + 0.06 + l * (0.5 + r() * 0.4), z + dz * l], 0.22 + r() * 0.08, 0.12, h.h / 2)); }
    for (let i = 0; i < 8; i++) { const u = 0.35 + i / 7 * 0.30, [x, z] = rim(h, u, 0.05); P.push(lock([x * 0.78, h.h * 1.0, z * 0.72], [x * 1.02, h.h * 1.03, z * 1.1], [x * 1.04 + (r() - 0.5) * 0.14, h.h * (0.75 + r() * 0.09), z * 1.05 + 0.02], 0.15 + r() * 0.05, 0.07, h.h / 2)); }
    void hz; return P;
  },
  swoop(h, r, sd) {                                    // swept from one side over the top, lifted at the front
    const P = [cap(h, { t: 0.06, front: 0.84, side: 0.56, back: 0.42 }, sd)], hx = h.w / 2, hz = h.d / 2;
    for (let i = 0; i < 10; i++) { const k = i / 9, z = mix(-hz * 0.8, hz * 0.95, k), lift = 0.20 + 0.30 * k * k; P.push(lock([-hx * 0.80, h.h * 0.97, z - 0.05], [-hx * 0.05, h.h + lift + r() * 0.05, z + 0.10 * k], [hx * (1.0 + 0.14 * k), h.h * (0.90 - 0.10 * k) + r() * 0.04, z + 0.14 * k], 0.22, 0.10 + 0.03 * k, h.h / 2, 9)); }
    for (let i = 0; i < 5; i++) { const z = mix(-hz * 0.7, hz * 0.6, i / 4); P.push(lock([-hx * 0.70, h.h * 0.98, z], [-hx * 1.08, h.h * 0.94, z], [-hx * 1.06, h.h * 0.64, z + 0.04], 0.2, 0.07, h.h / 2)); }
    return P;
  },
  curly: (h, r, sd, o) => curls(h, r, sd, o.size || 1, 76),
  afro: (h, r, sd, o) => curls(h, r, sd, (o.size || 1) * 1.7, 120),
  long(h, r, sd) {                                     // down past the shoulders at the back, parted in front
    const P = [cap(h, { t: 0.09, front: 0.84, side: -0.15, back: -0.55 }, sd)], hx = h.w / 2, hz = h.d / 2;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P.push(lock([s * 0.06, h.h + 0.05, hz * (0.5 - i * 0.3)], [s * hx * 0.9, h.h + 0.10, hz * (0.6 - i * 0.3)], [s * (hx + 0.09), h.h * (0.50 - i * 0.05), hz * (0.75 - i * 0.32)], 0.24, 0.07, h.h / 2, 8));
    return P;
  },
  bun(h, r, sd) { const g = new THREE.SphereGeometry(0.36, 20, 14); g.scale(1, 0.9, 1); g.translate(0, h.h * 0.98, -h.d / 2 - 0.02); return [cap(h, { t: 0.055, front: 0.84, side: 0.52, back: 0.36 }, sd), g]; },
  sides(h, r, sd) {                                    // bald on top: a band round the back with tufts over the ears
    const P = [band(h, { t: 0.06, top: 0.70, back: 0.26 }, sd)];
    for (const s of [0.25, 0.75]) for (let i = 0; i < 7; i++) { const u = s + (i / 6 - 0.5) * 0.16, [x, z] = rim(h, u, 0.05), o = V(x, 0, z).normalize(), y = h.h * (0.66 + r() * 0.08); P.push(lock([x, y, z], [x + o.x * 0.16, y + 0.05, z + o.z * 0.16 - 0.05], [x + o.x * 0.13, y - 0.20 - r() * 0.1, z + o.z * 0.13 - 0.14], 0.16, 0.08, h.h / 2)); }
    return P;
  },
};
function curls(h, r, sd, size, n) {
  const P = [cap(h, { t: 0.05, front: 0.84, side: 0.52, back: 0.36 }, sd)];
  for (let i = 0; i < n; i++) { const u = r(), yf = 0.46 + r() * 0.62, s = (0.13 + r() * 0.08) * size; if (Math.abs(u - 0.5) < 0.21 && yf < 0.86) continue; const [x, z] = rim(h, u, 0.02 + s * 0.35), top = Math.max(0, (yf - 0.9) / 0.18), k = 1 - 0.75 * top * top; P.push(blob(x * k, Math.min(h.h * yf, h.h + 0.04 + s * 0.4), z * k, s)); }
  return P;
}

let STREAK;
function streaks() { // strands: fine lines along the hair, used as a faint tint and as relief the light can catch
  if (STREAK) return STREAK; const c = cv(256, 64), g = c.getContext('2d'), r = rng(23); g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 150; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.05 + r() * 0.12})` : `rgba(0,0,0,${0.02 + r() * 0.05})`; g.fillRect(r() * 256, 0, 1 + r() * 3, 64); }
  STREAK = tex(c, { repeat: true }); STREAK.repeat.set(5, 1); return STREAK;
}
export function hairMaterial(colour) { const t = streaks(); return new THREE.MeshStandardMaterial({ color: colour, map: t, bumpMap: t, bumpScale: 1.2, roughness: 0.5, side: THREE.DoubleSide }); }

// hair for a head: makeHair(person.hd, { style: 'messy', color: '#3b2314', seed: 3 })
export function makeHair(h, o = {}) {
  const style = o.style || 'short'; if (!STYLES[style]) throw new Error(`no hair style "${style}". Styles: ${Object.keys(STYLES).join(', ')}`);
  const parts = STYLES[style](h, rng(o.seed || 7), o.seed || 7, o).map(g => { const q = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a); return q; });
  if (!parts.length) return null;
  const m = new THREE.Mesh(mergeGeometries(parts), hairMaterial(o.color || '#3b2314')); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
export const HAIR_STYLES = Object.keys(STYLES);

// a ribbed knit hat with a folded cuff, worn above the eyes
export function beanie(h, colour = '#15191c') {
  const G = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.86 }), rib = (x, y, z, u) => { const k = 1 + 0.028 * Math.cos(u * 2 * Math.PI * 36); return [x * k, y, z * k]; }, s = h.h / 1.22;
  const cuff = tube({ a: h.w / 2 + 0.10, b: h.d / 2 + 0.10, n: 2.5, y0: 0.83 * s, y1: 1.16 * s, rt: 0.08, rb: 0.08, rows: 5, around: 288, shape: rib });
  const dome = tube({ a: h.w / 2 + 0.055, b: h.d / 2 + 0.055, n: 2.4, y0: 1.02 * s, y1: 1.78 * s, rt: 0.60, rb: 0.02, rows: 10, around: 288, shape: rib });
  for (const g of [cuff, dome]) { const m = new THREE.Mesh(g, mt); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); } return G;
}

// Your own hair or hat model. Use files you made or have the right to use.
//   { file: 'assets/hair/mine.glb' }                      any glTF/GLB; it is centred on the head and fitted to its width
//   { file: ..., fit: 1.2, y: 0.1, color: '#402010' }     fit = width as a multiple of the head's; y = raise; color = repaint
//   { mesh: 'assets/hair/mine' }                          mine.json { p, n, uv, i } (flat arrays) + mine.png, centred on the head
export async function loadHair(h, o) {
  if (o.mesh) {
    const j = await (await fetch(o.mesh + '.json')).json(), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(j.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(j.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(j.uv, 2)); g.setIndex(j.i);
    const t = await new THREE.TextureLoader().loadAsync(o.mesh + '.png'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  }
  const root = (await new GLTFLoader().loadAsync(o.file)).scene, G = new THREE.Group(); root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(root), c = b.getCenter(V(0, 0, 0)), sz = b.getSize(V(0, 0, 0)), k = (o.fit ?? 1.15) * h.w / Math.max(sz.x, 1e-6);
  root.position.set(-c.x, -c.y, -c.z); G.add(root); G.scale.setScalar(k);
  root.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (o.color) { m.material = m.material.clone(); m.material.map = null; m.material.color = new THREE.Color(o.color); } });
  return G;
}
