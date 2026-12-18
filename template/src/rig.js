// Bendy blocky people: a rounded torso, a barrel head, limbs that bend in a smooth arc, claw hands and chunky shoes.
// Everything is in studs (torso 2 x 2 x 1) and scaled per person. A person faces +Z; their left is +X.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const D = Math.PI / 180;

// rounded-square outline, walked at equal steps: starts at the back, goes past the person's right side to the front
function outline(a, b, n, N) {
  const M = 720, pts = [], L = [0];
  for (let i = 0; i <= M; i++) {
    const t = 2 * Math.PI * i / M, s = -Math.sin(t), c = -Math.cos(t), k = Math.pow(Math.pow(Math.abs(s), n) + Math.pow(Math.abs(c), n), -1 / n);
    pts.push([s * k * a, c * k * b]); if (i) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const out = []; let j = 0; for (let i = 0; i <= N; i++) { const q = L[M] * i / N; while (j < M - 1 && L[j + 1] < q) j++; const f = (q - L[j]) / Math.max(1e-9, L[j + 1] - L[j]); out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f]); }
  return out;
}

// a solid with a rounded-square cross-section along Y from y1 (top) to y0 (bottom); rt/rb = edge rounding at the ends
export function tube({ a, b, n = 5, y0, y1, rt = 0.1, rb = 0.1, rows = 18, around = 56, shape }) {
  const O = outline(a, b, n, around), pos = [], uv = [], idx = [], ring = [];
  const cap = 6, ys = []; // [y, inset]
  for (let i = cap; i >= 0; i--) { const t = i / cap * Math.PI / 2; ys.push([y1 - rt * (1 - Math.sin(t)), rt * (1 - Math.cos(t))]); }
  for (let i = 1; i < rows; i++) ys.push([y1 - rt - (y1 - rt - y0 - rb) * i / rows, 0]);
  for (let i = 0; i <= cap; i++) { const t = i / cap * Math.PI / 2; ys.push([y0 + rb * (1 - Math.sin(t)), rb * (1 - Math.cos(t))]); }
  const put = (x, y, z, u, v) => { const p = shape ? shape(x, y, z, u, v) : [x, y, z]; pos.push(...p); uv.push(u, v); return pos.length / 3 - 1; };
  // ys[0] is the top rim (inset rt)
  ys[0] = [y1, rt]; ys[ys.length - 1] = [y0, rb];
  const capRing = (y, ins, v) => { const r = []; for (let i = 0; i <= around; i++) { const sx = (a - ins) / a, sz = (b - ins) / b; r.push(put(O[i][0] * sx, y, O[i][1] * sz, i / around, v)); } return r; };
  for (const [y, ins] of ys) ring.push(capRing(y, ins, (y - y0) / (y1 - y0)));
  for (let k = 0; k < ring.length - 1; k++) for (let i = 0; i < around; i++) { const p = ring[k][i], q = ring[k][i + 1], r = ring[k + 1][i], s = ring[k + 1][i + 1]; idx.push(p, r, q, q, r, s); }
  // flat caps as shrinking rings (they bend and stretch smoothly)
  const close = (r0, y, ins, v, flip) => {
    let prev = r0; for (const f of [0.66, 0.33]) { const r = []; for (let i = 0; i <= around; i++) r.push(put(O[i][0] * (a - ins) / a * f, y, O[i][1] * (b - ins) / b * f, i / around, v)); for (let i = 0; i < around; i++) { const p = prev[i], q = prev[i + 1], s = r[i], t = r[i + 1]; flip ? idx.push(p, q, s, q, t, s) : idx.push(p, s, q, q, s, t); } prev = r; }
    const c = put(0, y, 0, 0.5, v); for (let i = 0; i < around; i++) flip ? idx.push(prev[i], prev[i + 1], c) : idx.push(prev[i], c, prev[i + 1]);
  };
  close(ring[0], y1, rt, 1, true); close(ring[ring.length - 1], y0, rb, 0, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); weldSeam(g, around + 1); return g;
}
function weldSeam(g, stride) { // average the normals of vertices that share a position (the texture seam and cap rims)
  const p = g.attributes.position, n = g.attributes.normal, m = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`; let a = m.get(k); if (!a) m.set(k, a = []); a.push(i); }
  for (const a of m.values()) if (a.length > 1) { let x = 0, y = 0, z = 0; for (const i of a) { x += n.getX(i); y += n.getY(i); z += n.getZ(i); } const l = Math.hypot(x, y, z) || 1; for (const i of a) n.setXYZ(i, x / l, y / l, z / l); }
}

// limb = tube + a 5-bone chain: the middle joints share the bend so the elbow or knee is a soft curve
const NB = 5;
function limb(mat, { a, b, n = 5, len, top = 0, spread = 0.26, bendAt = 0.5, rt = 0.2, rb = 0.12, shape }) {
  const g = tube({ a, b, n, y1: top, y0: -len, rt, rb, rows: 30, around: 44, shape }), p = g.attributes.position, si = [], sw = [];
  const mid = -len * bendAt, dy = 2 * spread / (NB - 2), js = []; for (let j = 0; j < NB - 1; j++) js.push(mid + spread - j * dy);
  for (let i = 0; i < p.count; i++) { const q = THREE.MathUtils.clamp((js[0] + dy / 2 - p.getY(i)) / dy, 0, NB - 1), k = Math.min(NB - 2, Math.floor(q)), f = q - k; si.push(k, k + 1, 0, 0); sw.push(1 - f, f, 0, 0); }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const bones = []; for (let j = 0; j < NB; j++) { const b = new THREE.Bone(); if (j) { b.position.y = js[j - 1] - (j > 1 ? js[j - 2] : 0); bones[j - 1].add(b); } bones.push(b); }
  const m = new THREE.SkinnedMesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones));
  const end = new THREE.Group(); end.position.y = -len - js[NB - 2]; bones[NB - 1].add(end);
  return { m, bones, end, l1: -mid, l2: len + mid, bend(x) { for (let j = 1; j < NB; j++) bones[j].rotation.x = x / (NB - 1); } };
}

// a chunky C-shaped hand: opening points down (-Y), thumb side to +Z
export function handGeo() {
  const s = new THREE.Shape(), R = 0.40, r = 0.155, o = 0.62, cy = -0.40, N = 26; // o = half opening angle
  const A0 = -Math.PI / 2 + o * 0.62, A1 = Math.PI * 1.5 - o * 0.62, B0 = -Math.PI / 2 + o, B1 = Math.PI * 1.5 - o;
  for (let i = 0; i <= N; i++) { const t = A0 + (A1 - A0) * i / N, sq = 1 / Math.pow(Math.pow(Math.abs(Math.cos(t)), 3) + Math.pow(Math.abs(Math.sin(t)), 3), 1 / 3), x = Math.cos(t) * R * sq, y = Math.sin(t) * R * sq * 0.98 + cy; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  for (let i = N; i >= 0; i--) { const t = B0 + (B1 - B0) * i / N; s.lineTo(Math.cos(t) * r, Math.sin(t) * r * 1.15 + cy - 0.06); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.50, bevelEnabled: true, bevelSize: 0.085, bevelThickness: 0.12, bevelSegments: 7, curveSegments: 16, steps: 1 });
  g.translate(0, 0, -0.25); g.rotateY(-Math.PI / 2); // extruded along X, profile in Z-Y
  const m = smooth(g, 0.9); const uv = m.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.02); return m;
}
export function smooth(g0, crease = 0.8) { // smooth normals by position, keeping edges sharper than the crease angle
  const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); let a = m.get(k); if (!a) m.set(k, a = []); a.push([n.getX(i), n.getY(i), n.getZ(i)]); }
  const out = new Float32Array(p.count * 3), cc = Math.cos(crease);
  for (let i = 0; i < p.count; i++) { const a = [n.getX(i), n.getY(i), n.getZ(i)]; let x = 0, y = 0, z = 0; for (const b of m.get(key(i))) if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > cc) { x += b[0]; y += b[1]; z += b[2]; } const l = Math.hypot(x, y, z) || 1; out.set([x / l, y / l, z / l], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}

const wave = (x, s) => Math.sin(x * 7.1 + s) * 0.5 + Math.sin(x * 13.7 + s * 2.3) * 0.3 + Math.sin(x * 23.1 + s * 1.7) * 0.2;

export class Person {
  // spec: { scale, head:{w,d,h,n,r}, mats:{skin, face, torso, armL, armR, legL, legR, sole, shoe}, faces:{name:texture}, hem, cuff, seed }
  constructor(spec) {
    this.s = spec.scale; this.spec = spec; const M = spec.mats, R = this.root = new THREE.Group(); this.hips = new THREE.Group(); R.add(this.hips); this.hips.scale.setScalar(spec.scale);
    const add = (p, g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; p.add(o); return o; };
    const sd = spec.seed || 1, hem = spec.hem ?? 0.05;
    // the torso: origin at its centre
    this.torso = new THREE.Group(); this.hips.add(this.torso);
    add(this.torso, tube({ a: 1.0, b: 0.52, n: 6.5, y0: -1, y1: 1, rt: 0.13, rb: 0.05, rows: 30, around: 96, shape: (x, y, z, u, v) => {
      const k = Math.max(0, 1 - (y + 1) / 0.5), h = hem * k * k * (1 + 0.8 * wave(u * 14, sd)), w = 0.012 * wave(u * 9 + y * 1.3, sd + 2) * Math.max(0, 1 - Math.abs(y) * 0.6);
      const l = Math.hypot(x, z) || 1; return [x + x / l * (h + w), y - hem * 0.7 * k * k * k * wave(u * 11, sd + 4), z + z / l * (h + w)]; } }), M.torso);
    // neck and head
    this.neck = new THREE.Group(); this.neck.position.y = 0.96; this.torso.add(this.neck);
    add(this.neck, new THREE.CylinderGeometry(0.34, 0.36, 0.5, 28).translate(0, 0.05, 0), M.skin);
    const h = this.hd = { w: 1.26, d: 1.2, h: 1.26, n: 2.7, r: 0.16, ...(spec.head || {}) }; this.head = new THREE.Group(); this.head.position.y = spec.headY ?? 0.08; this.neck.add(this.head);
    add(this.head, tube({ a: h.w / 2, b: h.d / 2, n: h.n, y0: 0, y1: h.h, rt: h.r, rb: h.r * 1.1, rows: 12, around: 72 }), M.skin);
    // the face: a curved decal on the front of the head, swapped per beat
    const fg = this.faceGeo(h); this.faceMat = M.face; this.face = new THREE.Mesh(fg, M.face); this.face.receiveShadow = true; this.face.frustumCulled = false; this.face.renderOrder = 2; this.head.add(this.face);
    // arms
    this.arm = {}; this.leg = {}; const hg = handGeo();
    for (const S of ['L', 'R']) {
      const sx = S === 'L' ? 1 : -1, sh = new THREE.Group(); sh.position.set(sx * 1.40, 0.60, 0); sh.rotation.order = 'YXZ'; this.torso.add(sh);
      const l = limb(M['arm' + S], { a: 0.44, b: 0.46, n: 4.2, len: 1.40, top: 0.38, spread: 0.30, rt: 0.26, rb: 0.10 }); sh.add(l.m);
      const wr = new THREE.Group(); l.end.add(wr); const hand = add(wr, hg, M.skin); hand.position.y = 0.05; this.arm[S] = { sh, l, wr, sx };
      const hp = new THREE.Group(); hp.position.set(sx * 0.49, -0.94, 0); this.torso.add(hp);
      const q = limb(M['leg' + S], { a: 0.49, b: 0.50, n: 4.6, len: 1.74, top: 0.16, spread: 0.30, rt: 0.16, rb: 0.06, shape: spec.cuff ? (x, y, z, u, v) => { const k = Math.max(0, 1 - (y + 1.74) / 0.4), l2 = Math.hypot(x, z) || 1, f = 0.035 * k * k * (1 + 0.6 * wave(u * 12, sd)); return [x + x / l2 * f, y, z + z / l2 * f]; } : null }); hp.add(q.m);
      const ft = new THREE.Group(); q.end.add(ft); ft.position.y = 0.12;
      const shoe = add(ft, shoeGeo(), M['shoe' + S] || M.shoe); const sole = add(ft, soleGeo(), M.sole); this.leg[S] = { hp, l: q, ft, sx };
    }
    this.add = add;
  }
  faceGeo(h) {
    const O = outline(h.w / 2 + 0.006, h.d / 2 + 0.006, h.n, 400), N = 40, a0 = 0.5 - 0.215, a1 = 0.5 + 0.215, pos = [], uv = [], idx = [], rows = 14, lo = h.h * 0.07, hi = h.h * 0.93;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= N; i++) { const q = (a0 + (a1 - a0) * i / N) * 400, k = Math.floor(q), f = q - k, A = O[k], B = O[k + 1]; let x = A[0] + (B[0] - A[0]) * f, z = A[1] + (B[1] - A[1]) * f; const y = lo + (hi - lo) * j / rows; const e = Math.max(0, h.r * 1.1 - y, y - (h.h - h.r)) / h.r, ins = e > 0 ? h.r * (1 - Math.sqrt(Math.max(0, 1 - e * e))) : 0; x *= 1 - ins / (h.w / 2); z *= 1 - ins / (h.d / 2); pos.push(x, y, z); uv.push(i / N, j / rows); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i; idx.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  size(k = 1) { this.hips.scale.setScalar(this.spec.scale * k); }
  get S() { return this.hips.scale.x; }                       // size right now: own scale x the set's scale
  // hair or a hat: an object built for this head (origin at the bottom of the head), or a loaded model centred on the head
  wear(obj, o = {}) { const g = new THREE.Group(); g.add(obj); g.position.y = (o.centre ? this.hd.h / 2 : 0) + (o.y || 0); g.scale.setScalar(o.scale || 1); this.head.add(g); return g; }
  // put something in a hand ('L' or 'R'): p = offset from the wrist (the grip is about 0.45 below it), r = turn in degrees
  hold(side, obj, o = {}) { const w = this.arm[side].wr, p = o.p || [0, -0.46, 0.14], r = o.r || [0, 0, 0]; w.add(obj); obj.position.set(p[0], p[1], p[2]); obj.rotation.set(r[0] * D, r[1] * D, r[2] * D); obj.scale.setScalar(o.s || 1); obj.visible = true; return obj; }
  handAt(side) { const w = this.arm[side].wr; w.updateWorldMatrix(true, false); return V(0, -0.46, 0).applyMatrix4(w.matrixWorld); }   // where a hand is in the world
  setFace(name) { const t = this.spec.faces[name]; if (!t) throw new Error('no face ' + name); if (this.faceMat.map !== t) { this.faceMat.map = t; } }
  // pose: { p:[x,y,z] torso centre in world units, r:[yaw,pitch,roll] degrees, head:[yaw,pitch,roll], look:[x,y,z],
  //         aL/aR: { to:[x,y,z], pole:[x,y,z], hand:[x,y,z] } or { fk:[x,y,z], bend }, lL/lR: same, with foot:[pitch,yaw,roll] world degrees }
  pose(P) {
    this.root.visible = true; this.hips.position.set(...P.p); this.torso.rotation.set(0, 0, 0); const r = P.r || [0, 0, 0];
    this.hips.rotation.order = 'YXZ'; this.hips.rotation.set(r[1] * D, r[0] * D, r[2] * D); this.root.updateMatrixWorld(true);
    this.neck.rotation.set(0, 0, 0); this.head.rotation.order = 'YXZ'; const h = P.head || [0, 0, 0];
    if (P.look) this.lookAt(P.look, P.lookRoll || 0); else if (P.headW) this.worldHead(P.headW); else this.head.rotation.set(h[1] * D, h[0] * D, h[2] * D);
    for (const S of ['L', 'R']) { this.limbPose(this.arm[S].sh, this.arm[S].l, P['a' + S] || { fk: [0, 0, 0], bend: 8 }, -1, this.arm[S]); this.limbPose(this.leg[S].hp, this.leg[S].l, P['l' + S] || { fk: [0, 0, 0], bend: 0 }, 1, this.leg[S]); }
    if (P.face) this.setFace(P.face);
  }
  worldHead(w) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(w[1] * D, w[0] * D, w[2] * D, 'YXZ')), pq = this.neck.getWorldQuaternion(new THREE.Quaternion()); this.head.quaternion.copy(pq.invert().multiply(q)); }
  lookAt(t, roll) { // turn the face toward a world point, with a limit so necks stay believable
    const o = this.head.getWorldPosition(V(0, 0, 0)), d = V(...t).sub(o).normalize(), pq = this.neck.getWorldQuaternion(new THREE.Quaternion()).invert(); d.applyQuaternion(pq);
    const yaw = THREE.MathUtils.clamp(Math.atan2(d.x, d.z), -85 * D, 85 * D), pit = THREE.MathUtils.clamp(-Math.asin(d.y), -45 * D, 50 * D); this.head.rotation.set(pit, yaw, roll * D);
  }
  limbPose(pivot, l, q, sgn, X) {
    if (q.fk) { pivot.rotation.order = 'YXZ'; pivot.rotation.set(q.fk[0] * D, q.fk[1] * D, q.fk[2] * D); l.bend(sgn * (q.bend || 0) * D); }
    else { // two-bone IK toward a world target; the pole is the world direction the elbow or knee points
      const par = pivot.parent, inv = new THREE.Matrix4().copy(par.matrixWorld).invert(), t = V(...q.to).applyMatrix4(inv).sub(pivot.position), pole = V(...(q.pole || (sgn > 0 ? [0, 0, 1] : [0, -1, -1]))).transformDirection(inv);
      const l1 = l.l1, l2 = l.l2, L = THREE.MathUtils.clamp(t.length(), 0.35, (l1 + l2) * 0.995), dir = t.clone().normalize(); // knee/elbow angle
      const cosB = (l1 * l1 + l2 * l2 - L * L) / (2 * l1 * l2), bend = Math.PI - Math.acos(THREE.MathUtils.clamp(cosB, -1, 1)), a1 = Math.acos(THREE.MathUtils.clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1));
      // local frame: -Y along the limb, +Z toward the knee side (legs) or away from the elbow side (arms)
      let z = pole.clone().addScaledVector(dir, -pole.dot(dir)); if (z.lengthSq() < 1e-6) z = V(0, 0, 1).addScaledVector(dir, -dir.z); z.normalize();
      const y = dir.clone().negate(), zz = sgn > 0 ? z : z.clone().negate(), x = new THREE.Vector3().crossVectors(y, zz).normalize();
      const m = new THREE.Matrix4().makeBasis(x, y, zz); pivot.quaternion.setFromRotationMatrix(m);
      pivot.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), sgn > 0 ? -a1 : a1)); l.bend(sgn > 0 ? bend : -bend);
    }
    if (X.wr) { X.wr.rotation.order = 'YXZ'; const w = q.hand || [0, 0, 0]; X.wr.rotation.set(w[0] * D, w[1] * D, w[2] * D); }
    if (X.ft) {
      if (q.foot) { l.m.updateMatrixWorld(true); const par = X.ft.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), w = new THREE.Quaternion().setFromEuler(new THREE.Euler(q.foot[0] * D, q.foot[1] * D, (q.foot[2] || 0) * D, 'YXZ')); X.ft.quaternion.copy(par.multiply(w)); }
      else { const a = q.ankle || [0, 0, 0]; X.ft.rotation.set(a[0] * D, a[1] * D, a[2] * D); }
    }
  }
}
let SG, SO;
function shoeGeo() { // toe points to +Z; the ankle is the origin
  return SG ||= tube({ a: 0.53, b: 0.72, n: 2.7, y0: -0.36, y1: 0.24, rt: 0.42, rb: 0.03, rows: 8, around: 72, shape: (x, y, z) => { const f = Math.max(0, (z + 0.1) / 0.82); return [x, y - f * f * 0.10 * Math.max(0, (y + 0.36) / 0.6), z + 0.20]; } });
}
function soleGeo() { if (SO) return SO; SO = tube({ a: 0.55, b: 0.74, n: 2.7, y0: -0.45, y1: -0.34, rt: 0.03, rb: 0.03, rows: 3, around: 72, shape: (x, y, z) => [x, y, z + 0.20] }); const p = SO.attributes.position, n = SO.attributes.normal, u = SO.attributes.uv; for (let i = 0; i < p.count; i++) if (n.getY(i) < -0.7) u.setXY(i, p.getX(i) * 0.33, p.getZ(i) * 1.3); return SO; }
