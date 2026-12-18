// Small things people hold, drop and hand over. Listed in film/people.js:
//   export const props = { wallet: 'wallet', phone: { kind: 'phone', color: '#222' }, toy: { file: 'assets/models/toy.glb', size: 1.2 } };
// and used in a shot's act():   place(c.props.wallet, [x, y, z], [rx, ry, rz])   or   c.cast.man.hold('R', c.props.wallet)
// Sizes are in studs and deliberately chunky: the people have big hands, and a thing must read on a phone screen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { M, mesh, box } from './kit.js';
import { cv, tex } from './faces.js';

const D = Math.PI / 180;
const label = (w, h, draw) => { const c = cv(w, h), g = c.getContext('2d'); draw(g, w, h); return tex(c); };
export const PROPS = {
  wallet(o = {}) { const g = new THREE.Group(), m = M(o.color || '#6b3d20', { roughness: 0.55 }); box(g, m, [-0.46, 0.46], [0, 0.09], [-0.31, 0.31], { rad: 0.04 }); box(g, m, [-0.46, 0.46], [0.09, 0.18], [-0.31, 0.31], { rad: 0.04 }); box(g, M('#3d2110', { roughness: 0.6 }), [-0.44, 0.44], [0.075, 0.105], [-0.30, 0.30]); box(g, M('#7fbf7a', { roughness: 0.8 }), [-0.40, 0.36], [0.08, 0.10], [-0.33, 0.20]); box(g, M('#c9a24a', { metalness: 0.8, roughness: 0.3 }), [0.30, 0.40], [0.18, 0.20], [-0.06, 0.06]); return g; },
  phone(o = {}) { const g = new THREE.Group(); box(g, M(o.color || '#17181c', { roughness: 0.3, metalness: 0.4 }), [-0.24, 0.24], [0, 0.06], [-0.48, 0.48], { rad: 0.03 }); const s = mesh(g, new THREE.PlaneGeometry(0.42, 0.88), new THREE.MeshStandardMaterial({ color: '#0b1020', roughness: 0.08, emissive: new THREE.Color(o.screen || '#2b6fd6'), emissiveIntensity: o.glow ?? 0.5 }), [0, 0.062, 0], [-Math.PI / 2, 0, 0]); s.castShadow = false; return g; },
  mug(o = {}) { const g = new THREE.Group(), m = M(o.color || '#f6f4f1', { roughness: 0.35 }); mesh(g, new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.27, 0.04], [0.27, 0.5], [0.23, 0.5], [0.23, 0.08], [0, 0.08]].map(p => new THREE.Vector2(...p)), 32), m); mesh(g, new THREE.TorusGeometry(0.15, 0.04, 10, 24), m, [0.30, 0.27, 0]); mesh(g, new THREE.CircleGeometry(0.23, 28), M(o.drink || '#3b2416', { roughness: 0.2 }), [0, 0.44, 0], [-Math.PI / 2, 0, 0]); return g; },
  book(o = {}) { const g = new THREE.Group(); box(g, M(o.color || '#2f5fa8', { roughness: 0.6 }), [-0.42, 0.42], [0, 0.16], [-0.56, 0.56], { rad: 0.02 }); box(g, M('#f3efe6', { roughness: 0.9 }), [-0.38, 0.42], [0.02, 0.14], [-0.53, 0.53]); return g; },
  box(o = {}) { const g = new THREE.Group(), s = o.size || 1; box(g, M(o.color || '#b98a55', { roughness: 0.85 }), [-0.6 * s, 0.6 * s], [0, 0.8 * s], [-0.5 * s, 0.5 * s], { rad: 0.03 }); box(g, M('#d8c7a0', { roughness: 0.6 }), [-0.07 * s, 0.07 * s], [0.795 * s, 0.805 * s], [-0.5 * s, 0.5 * s]); return g; },
  ball(o = {}) { const g = new THREE.Group(); mesh(g, new THREE.SphereGeometry(o.size || 0.45, 28, 20), M(o.color || '#e0452b', { roughness: 0.45 }), [0, o.size || 0.45, 0]); return g; },
  note(o = {}) { const g = new THREE.Group(), t = label(256, 128, (x, w, h) => { x.fillStyle = o.color || '#8fc48a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2f6b3a'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20); x.beginPath(); x.arc(w / 2, h / 2, 34, 0, 7); x.stroke(); }); mesh(g, new THREE.BoxGeometry(0.8, 0.012, 0.4), M('#ffffff', { map: t, roughness: 0.8 }), [0, 0.006, 0]); return g; },
  envelope(o = {}) { const g = new THREE.Group(), t = label(256, 170, (x, w, h) => { x.fillStyle = o.color || '#f4efe4'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b9ad96'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.lineTo(w / 2, h * 0.58); x.lineTo(w, 0); x.stroke(); x.fillStyle = '#c0392b'; x.fillRect(w - 52, 14, 36, 44); }); mesh(g, new THREE.BoxGeometry(0.9, 0.02, 0.6), M('#ffffff', { map: t, roughness: 0.8 }), [0, 0.01, 0]); return g; },
  clipboard(o = {}) { const g = new THREE.Group(), t = label(256, 340, (x, w, h) => { x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h); x.fillStyle = '#9aa3ad'; for (let i = 0; i < 9; i++) x.fillRect(26, 60 + i * 28, 120 + (i * 53 % 80), 8); }); box(g, M(o.color || '#8a5a2b', { roughness: 0.6 }), [-0.42, 0.42], [0, 0.04], [-0.58, 0.58], { rad: 0.015 }); mesh(g, new THREE.BoxGeometry(0.72, 0.012, 1.0), M('#ffffff', { map: t, roughness: 0.85 }), [0, 0.047, 0.03]); box(g, M('#b8bcc0', { metalness: 0.85, roughness: 0.3 }), [-0.16, 0.16], [0.04, 0.10], [-0.58, -0.46], { rad: 0.02 }); return g; },
  coin(o = {}) { const g = new THREE.Group(); mesh(g, new THREE.CylinderGeometry(0.2, 0.2, 0.04, 28), M(o.color || '#e2b93b', { metalness: 0.9, roughness: 0.28 }), [0, 0.02, 0]); return g; },
};

export async function makeProps(list) {
  const out = {};
  for (const [name, v] of Object.entries(list)) {
    const o = typeof v === 'string' ? { kind: v } : v; let g;
    if (typeof v === 'function') g = await v(THREE);                                             // your own: THREE => an Object3D
    else if (o.file) { const root = (await new GLTFLoader().loadAsync(o.file)).scene, b = new THREE.Box3().setFromObject(root), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = (o.size || 1) / Math.max(sz.x, sz.y, sz.z, 1e-6); root.position.set(-c.x, -b.min.y, -c.z); const h = new THREE.Group(); h.add(root); h.scale.setScalar(k); g = new THREE.Group(); g.add(h); }
    else { if (!PROPS[o.kind]) throw new Error(`prop "${name}": no kind "${o.kind}". Kinds: ${Object.keys(PROPS).join(', ')} (or give a file, or a function)`); g = PROPS[o.kind](o); }
    g.traverse(m => { if (m.isMesh) { m.castShadow = !m.material.transparent && m.castShadow !== false; m.receiveShadow = true; m.frustumCulled = false; m.userData.gi = false; } });
    g.name = name; g.visible = false; out[name] = g;
  }
  return out;
}
// put a prop in the world: p = where its base sits, r = turn in degrees, s = extra size. (In a hand: person.hold('R', prop).)
export function place(obj, p, r = [0, 0, 0], s = 1) { obj.position.set(p[0], p[1], p[2]); obj.rotation.set(r[0] * D, r[1] * D, r[2] * D); obj.scale.setScalar((obj.userData.scale || 1) * s); obj.visible = true; return obj; }
