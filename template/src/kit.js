// Small building kit shared by the sets.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cv, tex, rng } from './faces.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const M = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.7, ...o });
export function mesh(parent, geo, mat, p, r, o = {}) {
  const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (r) m.rotation.set(...r); m.castShadow = o.cast !== false && !mat.transparent; m.receiveShadow = true; Object.assign(m.userData, o); parent.add(m); return m;
}
// box given by its corner limits [x0,x1],[y0,y1],[z0,z1]; rad rounds the edges; uv = studs per texture repeat (world mapped)
export function box(parent, mat, x, y, z, o = {}) {
  const w = x[1] - x[0], h = y[1] - y[0], d = z[1] - z[0], g = o.rad ? new RoundedBoxGeometry(w, h, d, o.seg || 5, Math.min(o.rad, w / 2.02, h / 2.02, d / 2.02)) : new THREE.BoxGeometry(w, h, d);
  if (o.uv) worldUV(g, o.uv, [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]);
  return mesh(parent, g, mat, [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], null, o);
}
export function worldUV(g, s, c = [0, 0, 0]) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + c[0], y = p.getY(i) + c[1], z = p.getZ(i) + c[2], a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), q = Math.abs(n.getZ(i)); if (b >= a && b >= q) uv.setXY(i, x / s, z / s); else if (a >= q) uv.setXY(i, z / s, y / s); else uv.setXY(i, x / s, y / s); }
}
export function loadTex(url, o = {}) { return new Promise((ok, no) => new THREE.TextureLoader().load(url, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; ok(t); }, undefined, no)); }

export function tileTex(base = '#bfbebd', grout = '#dcdbd9', spread = 4, lw = 1.5) { // 4x4 large polished tiles with thin pale joints
  const n = 4, c = cv(1024, 1024), g = c.getContext('2d'), r = rng(12), s = 1024 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = (r() - 0.5) * spread; g.fillStyle = shade(base, k); g.fillRect(i * s, j * s, s, s); }
  g.filter = 'blur(14px)'; for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(90,90,100,.045)'; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 130, 14 + r() * 50, r() * 3, 0, 7); g.fill(); } g.filter = 'none';
  for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.55 ? 'rgba(70,70,78,.10)' : 'rgba(255,255,255,.16)'; const q = 0.5 + r() * 1.6; g.fillRect(r() * 1024, r() * 1024, q, q); }
  g.filter = 'none'; g.strokeStyle = 'rgba(60,58,60,.30)'; g.lineWidth = lw * 1.4; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s + lw, 0); g.lineTo(i * s + lw, 1024); g.moveTo(0, i * s + lw); g.lineTo(1024, i * s + lw); g.stroke(); }
  g.strokeStyle = grout; g.lineWidth = lw; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 1024); g.moveTo(0, i * s); g.lineTo(1024, i * s); g.stroke(); }
  return tex(c, { repeat: true });
}
export function shade(hex, d) { const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace); const f = x => Math.max(0, Math.min(255, Math.round(x * 255 + d))); return `rgb(${f(c.r)},${f(c.g)},${f(c.b)})`; }
export function quiltTex() { // the sofa fabric: soft diamond quilting over a visible basket weave
  const S = 1024, mk = (fn, data) => { const c = cv(S, S), g = c.getContext('2d'), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = fn(x / S, y / S), i = (y * S + x) * 4; im.data[i] = v[0]; im.data[i + 1] = v[1]; im.data[i + 2] = v[2]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return tex(c, { repeat: true, data }); };
  const tri = t => Math.abs((t % 1 + 1) % 1 - 0.5) * 2, dia = (x, y) => Math.pow(Math.min(1, Math.min(tri(x * 2 + y * 2), tri(x * 2 - y * 2)) * 2.4), 0.6);
  const N = 84, weave = (x, y) => { const u = x * N, v = y * N, o = (Math.floor(u) + Math.floor(v)) % 2, a = Math.sin(Math.PI * (u % 1)), b = Math.sin(Math.PI * (v % 1)); return (o ? a * (0.55 + 0.45 * b) : b * (0.55 + 0.45 * a)) * 2 - 1; };
  return { map: mk((x, y) => { const d = dia(x, y), k = 222 + 15 * d + 17 * weave(x, y); return [k, k, Math.min(255, k + 3)]; }), bump: mk((x, y) => { const k = 78 + 118 * dia(x, y) + 34 * weave(x, y); return [k, k, k]; }, true) };
}
export function quiltBox(parent, mat, x, y, z, rad, puff = 0.05, o = {}) { // a cushion: rounded box whose faces swell a little
  const w = x[1] - x[0], h = y[1] - y[0], d = z[1] - z[0], g = new RoundedBoxGeometry(w, h, d, 10, Math.min(rad, h / 2.05, w / 2.05, d / 2.05)), p = g.attributes.position;
  // RoundedBoxGeometry keeps flat faces as single quads: subdivide by rebuilding from a dense box so the swelling can show
  const b = new THREE.BoxGeometry(w, h, d, 26, 10, 22), q = b.attributes.position, R = Math.min(rad, h / 2.05), v = V(0, 0, 0), c = V(0, 0, 0);
  for (let i = 0; i < q.count; i++) {
    v.set(q.getX(i), q.getY(i), q.getZ(i)); const fx = 1 - Math.pow(Math.abs(v.x) / (w / 2), 4), fy = 1 - Math.pow(Math.abs(v.y) / (h / 2), 4), fz = 1 - Math.pow(Math.abs(v.z) / (d / 2), 4);
    c.set(THREE.MathUtils.clamp(v.x, -w / 2 + R, w / 2 - R), THREE.MathUtils.clamp(v.y, -h / 2 + R, h / 2 - R), THREE.MathUtils.clamp(v.z, -d / 2 + R, d / 2 - R)); const n = v.clone().sub(c); if (n.lengthSq() > 1e-9) { n.normalize(); v.copy(c).addScaledVector(n, R); }
    if (Math.abs(Math.abs(q.getY(i)) - h / 2) < 1e-6) v.y += Math.sign(v.y) * puff * fx * fz; else if (Math.abs(Math.abs(q.getZ(i)) - d / 2) < 1e-6) v.z += Math.sign(v.z) * puff * 0.6 * fx * fy;
    q.setXYZ(i, v.x, v.y, v.z);
  }
  g.dispose(); b.computeVertexNormals(); fixNormals(b); worldUV(b, o.uv || 3.4, [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]);
  return mesh(parent, b, mat, [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], null, o);
}
function fixNormals(g) { const p = g.attributes.position, n = g.attributes.normal, m = new Map(); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`; let a = m.get(k); if (!a) m.set(k, a = []); a.push(i); } for (const a of m.values()) if (a.length > 1) { const v = V(0, 0, 0); for (const i of a) v.add(V(n.getX(i), n.getY(i), n.getZ(i))); v.normalize(); for (const i of a) n.setXYZ(i, v.x, v.y, v.z); } }

export function softPlane(parent, color, w, h, pos, rot, o = {}) { // additive or darkening soft-edged patch (light streaks, contact shadows)
  const c = cv(256, 256), g = c.getContext('2d'); g.filter = `blur(${o.blur ?? 12}px)`; g.fillStyle = '#fff'; if (o.path) { g.beginPath(); o.path.forEach(([x, y], i) => i ? g.lineTo(x * 256, y * 256) : g.moveTo(x * 256, y * 256)); g.closePath(); g.fill(); } else g.fillRect(30, 30, 196, 196);
  const t = tex(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, map: o.dark ? null : t, alphaMap: t, transparent: true, opacity: o.opacity ?? 1, depthWrite: false, blending: o.dark ? THREE.NormalBlending : THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(...pos); m.rotation.set(...rot); m.userData.gi = false; parent.add(m); return m;
}
// geometry merge by material: a static set becomes a few draw calls
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function bake(root) {
  root.updateMatrixWorld(true); const by = new Map(), gone = [];
  root.traverse(m => { if (!m.isMesh || m.isSkinnedMesh || m.userData.keep || m.material.transparent) return; const k = m.material.uuid + (m.castShadow ? 1 : 0); if (!by.has(k)) by.set(k, []); by.get(k).push(m); gone.push(m); });
  const out = new THREE.Group();
  for (const L of by.values()) { const gs = L.map(m => { let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.applyMatrix4(m.matrixWorld); return g; }); const q = new THREE.Mesh(mergeGeometries(gs), L[0].material); q.castShadow = L[0].castShadow; q.receiveShadow = true; q.userData = { ...L[0].userData }; out.add(q); }
  gone.forEach(m => m.removeFromParent()); root.add(out); return out;
}
