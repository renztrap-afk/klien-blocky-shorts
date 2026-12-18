// The clinic waiting room and the street outside it. One set, two looks: mode "room" (inside) and mode "street"
// (outside, looking at the building). The room's sizes were measured from footage of a real waiting room.
// x runs along the window wall (0 = middle of the window), y is up, z runs from the window into the room.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Engine, NSPOT, traceVPLs, mirrorMaterial, cosDir, seq } from './engine.js';
import { makeFx } from './fx.js';
import { V, M, mesh, box, quiltBox, quiltTex, tileTex, loadTex, softPlane, bake, worldUV } from './kit.js';
import { rng, cv, tex } from './faces.js';

export const G = { R: 10.85, Z: 34, XL: -36, H: 16.8, win: [-5.37, 5.37, 9.62], open: [-27, -11.41, 9.4], couch: { x0: -8.52, x1: 8.54, z0: 0.55, z1: 4.58, top: 3.99, arm: 2.86, seat: 2.04, aw: 0.79 }, table: { x0: -2.92, x1: 2.68, z0: 10.94, z1: 13.66, y: 2.22 }, door: [8.43, 13.73, 8.25], c2: { x0: 6.79, z0: 13.91 } };

// the look of each mode: exposure, saturation, contrast, lifted blacks, bloom, vignette (a shot may give its own grade)
export const GRADES = { room: { expo: 1.0, sat: 1.08, con: 1.13, gam: 1.0, bloom: 0.05, bloomTh: 1.4, lift: [-0.022, -0.022, -0.018], vig: 0.20 }, street: { expo: 1.0, sat: 1.08, con: 1.14, vig: 0.22, bloom: 0.04, bloomTh: 1.6 } };

export async function makeClinic(engine) {
  const S = new THREE.Scene(), R = G.R, st = new THREE.Group(), ext = new THREE.Group(); S.add(st, ext);
  const wall = M('#f4e5cb', { roughness: 0.85 }), white = M('#d9d6d2', { roughness: 0.6 }), black = M('#0a0a0b', { roughness: 0.45, envMapIntensity: 0.3 }), cream = M('#efe2c0', { roughness: 0.6 }), ceil = M('#6b5f4c', { roughness: 0.9 }), dark = M('#1b1916', { roughness: 0.8 });
  const blueWall = M('#7287a6', { roughness: 0.9 });
  // ---- shell: window wall with the window and the open storefront, right wall, back, left, ceiling
  const [pc, pn, sc, sn, wdC, wdN] = await Promise.all([loadTex('assets/tex/plaster_c.jpg'), loadTex('assets/tex/plaster_n.jpg', { data: true }), loadTex('assets/tex/stucco_c.jpg'), loadTex('assets/tex/stucco_n.jpg', { data: true }), loadTex('assets/tex/orangewood.jpg'), loadTex('assets/tex/wood_n.jpg', { data: true })]);
  wall.map = pc; wall.normalMap = pn; wall.normalScale.set(0.62, 0.62); blueWall.map = sc; blueWall.normalMap = sn; blueWall.normalScale.set(1.3, 1.3); ceil.map = pc; ceil.normalMap = pn;
  const wl = (x, y, z, m = wall, o = { uv: 8 }) => box(st, m, x, y, z, o), T = -0.86, [wx0, wx1, wt] = G.win, [ox0, ox1, ot] = G.open;
  for (const [x0, x1, y0, y1] of [[wx1, R + 0.4, 0, G.H], [ox1, wx0, 0, G.H], [wx0, wx1, wt, G.H], [ox0, ox1, ot, G.H], [G.XL, ox0, 0, G.H], [wx0, wx1, 0, 0.5]]) { wl([x0, x1], [y0, y1], [-0.3, 0]); box(ext, blueWall, [x0, x1 === R + 0.4 ? 13.86 : x1], [y0, y1 === G.H ? 17.14 : y1], [T, -0.3], { gi: false, uv: 6.5 }); }
  box(ext, blueWall, [13.0, 13.86], [0, 17.14], [T, 40], { gi: false, uv: 6.5 });
  const dz = G.door; wl([R, R + 0.5], [0, G.H], [-0.3, dz[0]]); wl([R, R + 0.5], [dz[2], G.H], [dz[0], dz[1]]); wl([R, R + 0.5], [0, G.H], [dz[1], G.Z]);
  wl([G.XL, R + 0.5], [0, G.H], [G.Z, G.Z + 0.5]); wl([G.XL - 0.5, G.XL], [0, G.H], [0, G.Z]);
  box(st, ceil, [G.XL, R + 0.5], [G.H, G.H + 0.4], [-0.3, G.Z]);
  for (const z of [7.5, 16, 24.5]) { box(st, dark, [G.XL, R], [15.3, 16.8], [z, z + 1.1]); box(st, M('#3d5f94'), [G.XL, R], [15.22, 15.32], [z + 0.2, z + 0.45]); }
  for (const x of [-14, -4, 6]) box(st, dark, [x, x + 0.5], [16.1, 16.8], [0, G.Z]);
  // jambs and black frames
  for (const s of [-1, 1]) { const e = (a, b) => s > 0 ? [a, b] : [-b, -a]; box(st, cream, e(4.62, 5.4), [0.5, wt], [T, -0.06]); box(st, black, e(4.98, 5.36), [0.5, wt], [-0.06, 0.16]); }
  box(st, cream, [wx0, wx1], [wt - 0.02, wt + 0.05], [T, 0.0]); box(st, black, [-0.11, 0.11], [0.5, wt], [-0.12, 0.1]);
  box(st, cream, [ox1 - 0.3, ox1], [0, ot], [T, 0.02]); box(st, M('#c9ccd0', { roughness: 0.6 }), [ox0, ox1], [-0.02, 0.06], [T - 0.1, 0.02]); box(st, black, [ox0, ox1], [ot - 0.14, ot + 0.08], [T, 0.12]);
  for (const x of [ox1 - 0.42, -15.9, -21.06, -26.6]) box(st, black, [x - 0.12, x + 0.12], [0, ot], [-0.16, 0.12]);
  // the white blind box, the wall patch of light beside it, and the round duct
  box(st, white, [-8.2, 6.63], [9.57, 11.89], [0, 1.11], { rad: 0.03 }); 
  const duct = new THREE.CurvePath(), P = (a, b) => duct.add(new THREE.LineCurve3(V(...a), V(...b))), B = (a, b, c) => duct.add(new THREE.QuadraticBezierCurve3(V(...a), V(...b), V(...c)));
  P([-34, 14.2, 1.35], [8.5, 14.2, 1.35]); B([8.5, 14.2, 1.35], [9.8, 14.2, 1.35], [9.8, 14.2, 2.6]); P([9.8, 14.2, 2.6], [9.8, 14.2, 5.9]); B([9.8, 14.2, 5.9], [9.8, 14.2, 7.0], [9.8, 13.1, 7.0]); P([9.8, 13.1, 7.0], [9.8, 9.7, 7.0]); B([9.8, 9.7, 7.0], [9.8, 8.9, 7.0], [11.0, 8.9, 7.0]);
  mesh(st, new THREE.TubeGeometry(duct, 420, 0.58, 28), M('#f4f2f0', { roughness: 0.5 })); for (const x of [-18, -9, 1.4, 7]) box(st, M('#b9b4ac'), [x, x + 0.07], [14.7, 16.8], [1.3, 1.37]);
  // door, TV recess
  const dw = M('#f5f4f2', { roughness: 0.42 }); box(st, dw, [R - 0.02, R + 0.1], [0.04, dz[2] - 0.12], [dz[0] + 0.05, dz[1] - 0.05]); box(st, black, [R + 0.02, R + 0.3], [0, dz[2]], dz.slice(0, 2));
  for (const [y0, y1] of [[0.6, 2.7], [3.2, 5.3], [5.8, 7.7]]) for (const z of [dz[0] + 0.45, dz[0] + 2.85]) box(st, dw, [R - 0.07, R], [y0, y1], [z, z + 2.0], { rad: 0.05, seg: 2 });
  box(st, M('#0b0b0c', { roughness: 0.16 }), [R - 0.1, R + 0.05], [3.9, 8.3], [17.3, 25.2]); box(st, black, [R - 0.14, R], [3.82, 8.38], [17.2, 25.3]);
  // ---- floor with a blurred mirror reflection
  const ft = tileTex(); ft.repeat.set(1 / 13.6, 1 / 13.6); const fm = M('#ffffff', { map: ft, roughness: 0.42 }), fg = new THREE.PlaneGeometry(R - G.XL, G.Z); const uv = fg.attributes.uv, pos = fg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) + 2.1, pos.getY(i) + 1.1);
  const floor = mesh(S, fg, fm, [(R + G.XL) / 2, 0, G.Z / 2], [-Math.PI / 2, 0, 0], { cast: false, keep: true, albedo: [0.62, 0.61, 0.60] });
  const mf = { name: 'floor', y: 0, hide: [], u: mirrorMaterial(fm, { y: 0, f0: 0.055, strength: 1.0, rough: 0.055 }) };
  // ---- sofas
  const q = quiltTex(), fab = M('#2f66e0', { map: q.map, bumpMap: q.bump, bumpScale: 1.5, roughness: 0.82, envMapIntensity: 0.35, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#5f86ff') });
  const weltM = M('#5f8bf2', { roughness: 0.6 });
  const sofa = (L, n) => { const g = new THREE.Group(), c = G.couch, D = c.z1 - c.z0, aw = c.aw; quiltBox(g, fab, [0.1, L - 0.1], [0.37, 1.42], [0.1, D - 0.02], 0.12, 0.01); quiltBox(g, fab, [0, L], [0.6, c.top], [0, 1.02], 0.20, 0.03);
    for (const x of [[0, aw], [L - aw, L]]) quiltBox(g, fab, x, [0.37, c.arm], [0.05, D], 0.20, 0.02); const w = (L - 2 * aw) / n; const pipe = (x0, x1, z0, z1, y) => { const r = 0.17, P = []; for (const [cx, cz, a0] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]]) for (let k = 0; k <= 4; k++) { const a = (a0 + k / 4) * Math.PI / 2; P.push(V(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r)); } mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true, 'catmullrom', 0.1), 96, 0.036, 8, true), weltM); }; for (let i = 0; i < n; i++) pipe(aw + i * w + 0.02, aw + (i + 1) * w - 0.02, 0.96, D - 0.03, c.seat - 0.10); for (let i = 0; i < n; i++) quiltBox(g, fab, [aw + i * w + 0.015, aw + (i + 1) * w - 0.015], [1.30, c.seat + 0.02], [0.92, D - 0.05], 0.17, 0.07);
    for (const x of [0.5, L - 0.5]) for (const z of [0.5, D - 0.4]) mesh(g, new THREE.CylinderGeometry(0.13, 0.1, 0.4, 14), black, [x, 0.19, z]); return g; };
  const s1 = sofa(G.couch.x1 - G.couch.x0, 4); s1.position.set(G.couch.x0, 0, G.couch.z0); st.add(s1);
  const s2 = sofa(13.2, 3); s2.rotation.y = -Math.PI / 2; s2.position.set(R - 0.05, 0, G.c2.z0); const sofa2 = new THREE.Group(); sofa2.add(s2); S.add(sofa2);
  // ---- glass tables on black frames
  const frame = (x0, x1, z0, z1, h, t, shelf) => { for (const x of [x0, x1 - t]) for (const z of [z0, z1 - t]) box(st, black, [x, x + t], [0, h], [z, z + t]); for (const y of shelf ? [h - t, shelf] : [h - t, 0.02]) { for (const z of [z0, z1 - t]) box(st, black, [x0, x1], [y, y + t], [z, z + t]); for (const x of [x0, x1 - t]) box(st, black, [x, x + t], [y, y + t], [z0, z1]); } };
  const tb = G.table; frame(tb.x0, tb.x1, tb.z0, tb.z1, tb.y, 0.17, 0.30);
  const gl = M('#3b3a33', { roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: true }), top = mesh(S, new THREE.PlaneGeometry(tb.x1 - tb.x0 - 0.3, tb.z1 - tb.z0 - 0.3), gl, [(tb.x0 + tb.x1) / 2, tb.y + 0.004, (tb.z0 + tb.z1) / 2], [-Math.PI / 2, 0, 0], { gi: false });
  const mt = { name: 'table', y: tb.y, hide: [], u: mirrorMaterial(gl, { y: tb.y, f0: 0.20, strength: 1.0, rough: 0.003 }) };
  const shM = M('#0d0c0b', { roughness: 0.12 }), shelf = mesh(S, new THREE.PlaneGeometry(tb.x1 - tb.x0 - 0.2, tb.z1 - tb.z0 - 0.2), shM, [(tb.x0 + tb.x1) / 2, 0.42, (tb.z0 + tb.z1) / 2], [-Math.PI / 2, 0, 0], { gi: false });
  const ms = { name: 'shelf', y: 0.42, hide: [], u: mirrorMaterial(shM, { y: 0.42, f0: 0.16, strength: 1, rough: 0.006 }) };
  const side = (x0, x1, z0, z1, h, m) => { frame(x0, x1, z0, z1, h, 0.13); box(st, m, [x0 + 0.05, x1 - 0.05], [h - 0.02, h + 0.04], [z0 + 0.05, z1 - 0.05]); };
  side(8.74, 10.62, 1.3, 3.95, 2.60, M('#857a52', { roughness: 0.1 })); side(-11.1, -8.95, 1.0, 3.4, 2.5, M('#857a52', { roughness: 0.1 }));
  mesh(st, new THREE.CylinderGeometry(0.235, 0.235, 0.62, 36).translate(0, 0.31, 0), M('#f6f4f1', { roughness: 0.4 }), [1.45, tb.y, 12.2], null, { rad: 1 });
  const paper = box(st, M('#fbfaf8'), [-0.85, 0.85], [0, 0.012], [-0.55, 0.55]); paper.position.set(-1.1, tb.y + 0.012, 12.45); paper.rotation.y = 0.10;
  // ---- ceiling light panels
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.9, 6.6) }), panels = []; for (const x of [3.2, -12.5]) for (const z of [3.4, 12.4, 21.4, 30]) { box(st, M('#d9d6d1'), [x - 1.75, x + 1.75], [14.55, 14.95], [z - 0.75, z + 0.75], { rad: 0.06 }); const p = mesh(S, new THREE.PlaneGeometry(3.2, 1.2), led, [x, 14.54, z], [Math.PI / 2, 0, 0], { cast: false, gi: false }); panels.push(p); for (const d of [-1.2, 1.2]) box(st, dark, [x + d, x + d + 0.04], [14.9, 16.8], [z, z + 0.04]); }
  // ---- corner with a plant and a desk, seen from the street
  const far = new THREE.Group(); S.add(far); box(far, wall, [G.XL, R], [0, G.H], [29.2, 29.6]); { const g = far, pot = M('#b4552a', { roughness: 0.7 }), leaf = M('#3f7a2c', { roughness: 0.5, side: THREE.DoubleSide }); mesh(g, new THREE.CylinderGeometry(1.25, 0.8, 1.7, 30), pot, [6.6, 0.85, 28]); mesh(g, new THREE.TorusGeometry(1.22, 0.16, 12, 36), pot, [6.6, 1.7, 28], [Math.PI / 2, 0, 0]); const r = rng(5);
    for (let i = 0; i < 46; i++) { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.5, 0.5, 0, 1.7); s.quadraticCurveTo(-0.5, 0.5, 0, 0); const l = mesh(g, new THREE.ShapeGeometry(s, 8), leaf, [6.6 + (r() - 0.5) * 1.2, 1.8 + r() * 1.9, 28 + (r() - 0.5) * 1.2]); l.rotation.set((r() - 0.5) * 2.4, r() * 6.3, (r() - 0.5) * 2.4); }
    const dk = [-8.6, 17.5]; box(g, white, [dk[0], dk[0] + 5.5], [3.2, 3.36], [dk[1], dk[1] + 3]); box(g, white, [dk[0], dk[0] + 0.15], [0, 3.2], [dk[1], dk[1] + 3]); box(g, black, [dk[0] + 1.4, dk[0] + 3], [3.4, 3.8], [dk[1] + 0.8, dk[1] + 2]);
    const chair = (x, z, c, ry) => { const h = new THREE.Group(), m = M(c, { roughness: 0.4 }); h.position.set(x, 0, z); h.rotation.y = ry; g.add(h); box(h, m, [-0.9, 0.9], [1.75, 1.9], [-0.9, 0.9], { rad: 0.06 }); for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) box(h, m, [a - 0.07, a + 0.07], [0, 1.8], [b - 0.07, b + 0.07]); for (let i = 0; i < 6; i++) box(h, m, [-0.8 + i * 0.3, -0.68 + i * 0.3], [1.9, 3.9], [-0.92, -0.82]); box(h, m, [-0.95, 0.95], [3.7, 4.0], [-0.96, -0.8], { rad: 0.06 }); for (const a of [-0.95, 0.85]) box(h, m, [a, a + 0.1], [2.8, 2.92], [-0.9, 0.8]); };
    chair(-7.2, 22, '#2369d8', Math.PI); chair(-6, 15.4, '#eef0f2', 0.3); }
  // ---- window glass (whole until the shot), light streaks on the walls
  const glass = new THREE.Group(); S.add(glass); const gm = M('#dfe9ee', { roughness: 0.02, transparent: true, opacity: 0.05, envMapIntensity: 0.55, side: THREE.DoubleSide, depthWrite: false }); noSpec(gm);
  const wgm = M('#9fb2c4', { roughness: 0.03, transparent: true, opacity: 0.05, depthWrite: false }), mw = { name: 'window', n: V(0, 0, 1), at: V(0, 0, -0.05), hide: [], u: mirrorMaterial(wgm, { n: [0, 0, 1], f0: 0.40, strength: 1.0, rough: 0, tintRefl: [0.55, 0.70, 0.95] }) };
  for (const x of [[wx0 + 0.36, -0.1], [0.1, wx1 - 0.36]]) mesh(glass, new THREE.PlaneGeometry(x[1] - x[0], wt - 0.6), wgm, [(x[0] + x[1]) / 2, (wt + 0.4) / 2, -0.05], null, { gi: false });
  const og = mesh(S, new THREE.PlaneGeometry(4.2, ot - 0.2), gm, [(ox1 - 0.4 - 15.9) / 2, ot / 2, -0.05], null, { gi: false });
  const streak = softPlane(S, new THREE.Color(0.17, 0.155, 0.12), 13, 11, [R - 0.03, 8.6, 8.4], [0, -Math.PI / 2, 0], { blur: 9, path: [[0.0, 0.80], [0.95, 0.10], [0.95, 0.42], [0.12, 0.98]] });
  const patch = softPlane(S, new THREE.Color(0.26, 0.24, 0.18), 3.6, 4.0, [8.2, 10.3, 0.03], [0, 0, 0], { blur: 5, path: [[0.08, 0.12], [0.62, 0.12], [0.86, 0.72], [0.08, 0.66]] });
  // ---- the street
  const [at, an, ar] = await Promise.all([loadTex('assets/tex/asphalt.jpg'), loadTex('assets/tex/asphalt_n.jpg', { data: true }), loadTex('assets/tex/asphalt_r.jpg', { data: true })]);
  const EX = { defines: { STANDARD: '', PHYSICAL: '', EXTERIOR: '' } }, outM = (c, o) => { const m = M(c, o); m.defines.EXTERIOR = ''; return m; };
  const asph = outM('#d3dffc', { map: at, normalMap: an, roughnessMap: ar, roughness: 1 }); asph.normalScale.set(1.4, 1.4); const gg = new THREE.PlaneGeometry(260, 130, 1, 1); { const u = gg.attributes.uv, p = gg.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 5, p.getY(i) / 5); }
  const ground = mesh(ext, gg, asph, [0, -0.05, -65.9], [-Math.PI / 2, 0, 0], { cast: false, keep: true, gi: false }); blueWall.defines.EXTERIOR = '';
  const skyT = await loadTex('assets/tex/street_soft.jpg'), skyM = new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, color: new THREE.Color(1.22, 1.24, 1.27) }); skyT.wrapS = THREE.RepeatWrapping;
  const sg0 = new THREE.SphereGeometry(150, 64, 40); sg0.scale(-1, 1, 1); skyM.side = THREE.FrontSide; const sky = mesh(S, sg0, skyM, [0, 9, -10], [0, 145.4 * Math.PI / 180, 0], { cast: false, gi: false, keep: true }); sky.receiveShadow = false; sky.renderOrder = -1;
  const hdr = await new HDRLoader().loadAsync('assets/tex/street_1k.hdr'); hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(engine.r), streetEnv = pm.fromEquirectangular(hdr).texture;
  const car1 = new THREE.Group(); S.add(car1); const cars = await suv(streetEnv, outM); for (const [x, z, ry] of [[-3.3, -12.2, 0], [2.3, -28.5, 0.03]]) { const c = cars.clone(), H = z > -20 ? car1 : ext; c.position.set(x, -0.05, z); c.rotation.y = ry; H.add(c); const sh = softPlane(H, new THREE.Color(0.004, 0.005, 0.008), 20, 9.5, [x, 0.0, z], [-Math.PI / 2, 0, ry], { dark: true, opacity: 0.85, blur: 22 }); sh.userData.gi = false; }
  box(ext, outM('#cfd4da', { roughness: 0.7 }), [-90, 60], [0, 4.2], [-41, -40.4], { gi: false });
  // ---- what the walls look like in reflections
  const env = roomEnv(pm, skyT);
  bake(st); const stMeshes = []; st.traverse(o => { if (o.isMesh) stMeshes.push(o); }); stMeshes.push(floor);
  dress(st, S, { wall, white, black, wdC, wdN, outM, ext, G }); bake(ext); bake(car1); bake(far); bake(sofa2); sofa2.traverse(o => { if (o.isMesh) stMeshes.push(o); });
  S.traverse(o => { if (!o.isMesh) return; const ms = [].concat(o.material); for (const m of ms) if (m.isMeshStandardMaterial && !m.userData.mirror) { m.envMap = m.defines && 'EXTERIOR' in m.defines ? streetEnv : env; if (m.envMapIntensity === 1 && !m.transparent) m.envMapIntensity = m.defines && 'EXTERIOR' in m.defines ? 0.9 : 0.55; } });
  mf.hide = [floor, ground, sky]; mt.hide = [top, sky]; ms.hide = [shelf, sky]; mw.hide = [glass, sky, ground, ext, car1];
  // ---- light: ceiling panels, sky through the window and the storefront, a low warm sun, and their bounces
  S.updateMatrixWorld(true);
  const ledPts = panels.map(p => p.position), ledE = (a, b, c, d) => { const p = ledPts[Math.floor(a * ledPts.length) % ledPts.length], f = (a * ledPts.length) % 1; return { p: V(p.x + (f - 0.5) * 3, 14.4, p.z + (b - 0.5) * 1.1), d: cosDir(V(0, -1, 0), c, d) }; };
  const winE = (a, b, c, d) => ({ p: V(-4.9 + a * 9.8, 0.8 + b * 8.4, 0.2), d: cosDir(V(0, 0, 1), c, d) }), opE = (a, b, c, d) => ({ p: V(-26 + a * 14, 0.4 + b * 8.8, 0.2), d: cosDir(V(0, 0, 1), c, d) });
  const L = { led: [3900, 3960, 4080], win: [700, 760, 860], open: [1700, 1800, 1960] };
  const vpls = traceVPLs(stMeshes, [{ flux: L.led, emit: ledE }, { flux: L.win, emit: winE }, { flux: L.open, emit: opE }], { count: 360, bounces: 3, desat: 0.45 });
  const lights = Engine.addLights(S, { far: 75 }), set = { scene: S, lights, mirrors: [mf, mt, ms, mw], env, streetEnv, glass, og, far, sky, skyM, ground, asph, blueWall, streak, patch, floor, ext, car1, st, fab, mode: 'room', key: 1, keyL: null };
  const frontE = (a, b) => ({ p: V(-13 + a * 20, 4.5 + b * 9, 29), d: V(0, -0.12, -1).normalize() }); const near = [panels[1], panels[2], panels[1], panels[0], panels[2], panels[5], panels[1], panels[6]].map(p => p.position);
  set.lightSample = (i, n) => {
    const o = { spots: [] }, a = seq(i, 0), b = seq(i, 1), c = seq(i, 2), d = seq(i, 3), e = seq(i, 4), f = seq(i, 5);
    if (set.mode === 'street') { // open sky from above plus the glow of the room behind the glass
      for (let k = 0; k < 2; k++) { const v = cosDir(V(0, 1, 0), [a, e][k] * 0.92, [b, f][k]), at = V(-22, 3, -6); v.z = v.z > 0.25 ? -v.z : v.z; o.spots.push({ p: at.clone().addScaledVector(v, 60), d: v.clone().negate(), c: [2500, 2750, 3200], a: 0.62, soft: 1 }); }
      o.spots.push({ p: V([3.2, -12.5, -12.5, -20][i % 4] + 3 * (c - 0.5), 14.3, [12.4, 12.4, 5, 21][i % 4]), d: V(0, -1, 0), c: [1500, 1480, 1430], a: 1.42, soft: 3 });
      const q = vpls[(i * 7) % vpls.length]; o.spots.push({ ...q, c: q.c.map(x => x * vpls.length * 1.2), soft: 14 }); o.amb = [0.16, 0.16, 0.17]; return o;
    }
    const k = set.key, p = near[i % near.length]; // panels nearest the camera side carry most of the frontal light
    o.spots.push({ p: V(p.x + (a - 0.5) * 3.1, 14.4, p.z + (b - 0.5) * 1.1), d: V(0, -1, 0), c: L.led.map(x => x / Math.PI * 0.86 * k), a: 1.45, soft: 2 });
    const wn = i % 4, K = set.keyL, F = set.fx.light;      // the shot's own key light, and the glow of a flash while it lasts
    o.spots.push(F ? { p: F.p, d: F.to.clone().sub(F.p).normalize(), c: F.c.map((x, j) => x + (K ? K.c[j] : 0)), a: 0.62, soft: 1 } : wn === 1 || wn === 3 ? { ...frontE(c, d), c: [2150, 2110, 2040].map(x => x / Math.PI * 2), a: 1.4, soft: 6 } : wn === 2 && K ? { p: V(K.p[0] + (c - 0.5) * K.size, K.p[1] + (d - 0.5) * K.size, K.p[2]), d: V(...K.to).sub(V(...K.p)).normalize(), c: K.c, a: K.angle, soft: 1 } : wn === 2 ? { p: V(-4.9 + c * 9.8, 0.8 + d * 8.4, 0.22), d: V(0, 0, 1), c: L.win.map(x => x / Math.PI * 4), a: 1.45, soft: 2 } : { p: V(-26 + c * 14, 0.4 + d * 8.8, 0.22), d: V(0, 0, 1), c: L.open.map(x => x / Math.PI * 4), a: 1.45, soft: 2 });
    for (let j = 0; j < 2; j++) { const q = vpls[Math.floor((i * 2 + j) * vpls.length / (2 * n) + (e - 0.5)) % vpls.length] || vpls[0]; o.spots.push({ ...q, c: q.c.map(x => x * vpls.length / 2 * 1.75), soft: 12 }); }
    o.amb = [0.062, 0.061, 0.060]; o.sun = { d: V(0.60 + (e - 0.5) * 0.10, -0.44 + (f - 0.5) * 0.10, 0.66).normalize(), at: V(-10, 2, 12), c: [0.12, 0.10, 0.08] };
    return o;
  };
  // ---- what a shot may ask of this set (all optional, see references/sets.md)
  const parts = set.parts = { sofa2, car1, glass }, home = {}; for (const k in parts) home[k] = parts[k].position.clone();
  set.name = 'clinic'; set.G = G; set.personScale = 1; set.stage = { at: [-3, 15], ground: 0, room: 17.5 };           // a clear patch of floor for the cast turntable
  set.grades = GRADES; set.mirrorsFor = s => s.mode === 'street' ? ['floor'] : ['floor', 'table']; set.fx = makeFx(S, { shatter: e => shatter(set.fx.root, glass, e) }); const DUST = dust(S);
  set.update = (t, s, ctx) => { const c = s.cam(t); glass.visible = true; set.fx.update(t, ctx, c, !s.noEvents); if ((s.hide || []).includes('glass')) glass.visible = false; DUST(t, set.mode !== 'street' && s.dust !== false, c.p); };
  set.enter = (s, ctx) => {
    set.mode = s.mode || 'room'; const out = set.mode === 'street'; set.key = s.light ?? 1;
    for (const k in parts) { parts[k].visible = true; parts[k].position.copy(home[k]); }
    for (const k of s.hide || []) { if (!parts[k]) throw new Error(`shot "${s.name}": the clinic has no part "${k}" to hide. Parts: ${Object.keys(parts).join(', ')}`); parts[k].visible = false; }
    for (const k in s.move || {}) { if (!parts[k]) throw new Error(`shot "${s.name}": the clinic has no part "${k}" to move. Parts: ${Object.keys(parts).join(', ')}`); parts[k].position.add(V(...s.move[k])); }
    // key: { to: [x, y, z], from: [x, y, z], color: [r, g, b], size, angle }  an extra soft lamp for whoever the room light misses
    set.keyL = s.key ? { p: s.key.from || [-1.5, 13, -2.2], to: s.key.to, c: s.key.color || [1750, 1700, 1600], size: s.key.size ?? 3, angle: s.key.angle ?? 0.62 } : null;
    const sk = s.sky ?? 1; skyM.color.setRGB(1.22 * sk, 1.24 * sk, 1.27 * sk); set.outdoorFill = s.skyFill ?? (out ? 0.30 : 0.80);
    far.visible = out; asph.envMapIntensity = out ? 0.55 : 0.9; og.visible = false;
  };
  return set;
}

function noSpec(m) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.);'); }; m.customProgramCacheKey = () => 'nospec'; }

// set dressing that gives the room layers: skirting, frames, plants, things on the table, dust in the light
function dress(st, S, { wall, white, black, wdC, wdN, outM, ext, G }) {
  const R = G.R, skirt = M('#e6dfd2', { roughness: 0.5 }), r = rng(91), wood = M('#ffffff', { map: wdC, normalMap: wdN, roughness: 0.5 }); wood.color.setRGB(0.75, 0.55, 0.42);
  const sk = (x, z) => { box(st, skirt, x, [0, 0.46], z, { rad: 0.03, seg: 2 }); box(st, skirt, [x[0] - (x[1] - x[0] < 0.2 ? 0.03 : 0), x[1]], [0.46, 0.53], [z[0], z[1] + (z[1] - z[0] < 0.2 ? 0.03 : 0)]); };
  sk([R - 0.09, R], [0, G.door[0] - 0.25]); sk([R - 0.09, R], [G.door[1] + 0.25, G.Z]); sk([5.4, R], [0, 0.09]); sk([-11.1, -5.4], [0, 0.09]);
  for (const z of [G.door[0] - 0.24, G.door[1]]) box(st, skirt, [R - 0.10, R + 0.02], [0, G.door[2] + 0.22], [z, z + 0.24], { rad: 0.03, seg: 2 }); box(st, skirt, [R - 0.10, R + 0.02], [G.door[2], G.door[2] + 0.26], [G.door[0] - 0.24, G.door[1] + 0.24], { rad: 0.03, seg: 2 }); mesh(st, new THREE.SphereGeometry(0.16, 20, 14), M('#b9a06a', { metalness: 0.9, roughness: 0.25 }), [R - 0.24, 3.9, G.door[0] + 0.5]);
  const pic = (z, y, w, h, hue) => { const c = cv(300, Math.round(300 * h / w)), g = c.getContext('2d'); g.fillStyle = `hsl(${hue} 26% 84%)`; g.fillRect(0, 0, 300, c.height); for (let i = 0; i < 5; i++) { g.fillStyle = `hsl(${hue + i * 22} ${34 + i * 5}% ${74 - i * 10}%)`; g.beginPath(); g.moveTo(0, c.height); for (let x = 0; x <= 300; x += 20) g.lineTo(x, c.height * (0.36 + i * 0.13) + Math.sin(x * 0.021 * (1 + i * 0.3) + i * 2) * 22); g.lineTo(300, c.height); g.fill(); } g.fillStyle = `hsl(${hue + 190} 60% 74%)`; g.beginPath(); g.arc(214, c.height * 0.24, 26, 0, 7); g.fill();
    const f = [[y, y + 0.14, z, z + w], [y + h - 0.14, y + h, z, z + w], [y, y + h, z, z + 0.14], [y, y + h, z + w - 0.14, z + w]]; for (const q of f) box(st, wood, [R - 0.17, R - 0.01], [q[0], q[1]], [q[2], q[3]], { uv: 2, rad: 0.02, seg: 2 }); const p = mesh(st, new THREE.PlaneGeometry(w - 0.2, h - 0.2), M('#fff', { map: tex(c), roughness: 0.3 }), [R - 0.05, y + h / 2, z + w / 2], [0, -Math.PI / 2, 0]); p.userData.gi = false; }; pic(1.5, 6.0, 2.1, 2.7, 205); pic(4.15, 6.5, 1.7, 2.1, 28);
  const plant = (x, z, s, n, h0) => { const pot = M('#c9c4bb', { roughness: 0.75 }), soil = M('#2c2018', { roughness: 1 }), leaf = M('#3f7d3a', { roughness: 0.45, side: THREE.DoubleSide }), leaf2 = M('#5a9a48', { roughness: 0.45, side: THREE.DoubleSide }); mesh(st, new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.46, 0.5], [0.5, 0.92], [0.44, 0.92], [0.42, 0.8]].map(p => new THREE.Vector2(p[0] * s, p[1] * s)), 40), pot, [x, h0, z]); mesh(st, new THREE.CircleGeometry(0.43 * s, 30), soil, [x, h0 + 0.8 * s, z], [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < n; i++) { const a = i * 2.4, L = (1.1 + r() * 1.5) * s, w = (0.10 + r() * 0.10) * s, up = 0.45 + r() * 0.5, N = 9, pos = [], uv = [], idx = []; for (let j = 0; j <= N; j++) { const k = j / N, d = k * L * (1 - up * 0.45), y = L * up * Math.sin(k * 2.1) * 0.95, ww = w * Math.sin(Math.PI * Math.min(1, k * 0.94 + 0.06)) * (1.15 - k * 0.5); for (const q of [-1, 0, 1]) { pos.push(Math.cos(a) * d - Math.sin(a) * ww * q, y + (q ? 0.045 * s : 0), Math.sin(a) * d + Math.cos(a) * ww * q); uv.push(q * 0.5 + 0.5, k); } } for (let j = 0; j < N; j++) for (const o of [0, 1]) { const p = j * 3 + o; idx.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = mesh(st, g, i % 3 ? leaf : leaf2, [x, h0 + 0.78 * s, z]); m.userData.gi = false; } };
  plant(10.0, 5.15, 1.25, 26, 0); plant(9.7, 2.55, 0.52, 20, 2.64); plant(-9.95, 2.2, 0.62, 22, 2.54); plant(0.35, 11.75, 0.34, 18, G.table.y);
  const mag = (x, z, ry, hue, y) => { const c = cv(200, 270), g = c.getContext('2d'); g.fillStyle = `hsl(${hue} 30% 50%)`; g.fillRect(0, 0, 200, 270); g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(16, 16, 168, 34); g.fillStyle = `hsl(${hue + 40} 34% 72%)`; g.beginPath(); g.arc(100, 160, 62, 0, 7); g.fill(); g.fillStyle = 'rgba(20,20,30,.8)'; for (let i = 0; i < 4; i++) g.fillRect(20, 232 + i * 8, 70 + r() * 80, 3); const m = box(st, M('#fff', { map: tex(c), roughness: 0.28 }), [-0.42, 0.42], [0, 0.03], [-0.57, 0.57]); m.position.set(x, y, z); m.rotation.y = ry; }; mag(-2.05, 11.75, 0.35, 12, G.table.y + 0.03); mag(-1.9, 11.85, -0.1, 205, G.table.y + 0.065); mag(-1.2, 12.3, 1.2, 214, 0.46); mag(1.4, 12.2, 0.4, 18, 0.46);
  mesh(st, new THREE.TorusGeometry(0.16, 0.045, 10, 24), M('#f6f4f1', { roughness: 0.4 }), [1.45 + 0.27, G.table.y + 0.32, 12.2]);
  box(st, M('#eceae6', { roughness: 0.4 }), [R - 0.06, R], [1.1, 1.75], [6.6, 7.05], { rad: 0.03, seg: 2 }); box(st, M('#eceae6', { roughness: 0.4 }), [R - 0.06, R], [4.4, 5.1], [7.35, 7.75], { rad: 0.03, seg: 2 });
  for (const x of [-24, -12.5, -1, 10.5]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 17), outM('#e8ebee', { roughness: 0.8, transparent: true, opacity: 0.8 })); l.rotation.x = -Math.PI / 2; l.position.set(x + 2.6, -0.035, -18.5); l.receiveShadow = true; l.userData.gi = false; ext.add(l); }
  for (const y of [12.6]) box(ext, M('#4d5d78', { roughness: 0.9 }), [G.XL, 13.88], [y, y + 0.08], [-0.885, -0.85], { gi: false }); box(ext, M('#3d4a60', { roughness: 0.9 }), [G.open[1] + 0.02, 13.9], [0, 0.55], [-0.95, -0.85], { gi: false }); box(ext, M('#55657f', { roughness: 0.7 }), [G.XL, 14.0], [16.75, 17.3], [-1.12, -0.3], { gi: false });
  mesh(ext, new THREE.CylinderGeometry(0.17, 0.17, 16.6, 18), M('#c9ced6', { roughness: 0.5 }), [-8.6, 8.35, -1.1]).userData.gi = false; for (const y of [2.5, 8, 13.5]) mesh(ext, new THREE.TorusGeometry(0.2, 0.05, 8, 20), M('#8d95a3', { roughness: 0.5 }), [-8.6, y, -1.1], [Math.PI / 2, 0, 0]).userData.gi = false;
}
// specks of dust drifting through the light; the lens blur turns the near ones into soft discs
function dust(S) {
  const r = rng(17), N = 120, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.017, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.42, 1.25), transparent: true, opacity: 0.40, depthWrite: false }), N), P = []; m.frustumCulled = false; m.userData.gi = false; S.add(m); for (let i = 0; i < N; i++) P.push([-12 + r() * 22, 0.5 + r() * 11, 1 + r() * 26, r() * 6.28, 0.5 + r() * 1.1, 0.6 + r() * 0.8]); const M4 = new THREE.Matrix4();
  return (t, on, cam) => { m.visible = on; if (!on) return; P.forEach((p, i) => { const x = p[0] + Math.sin(t * 0.5 * p[4] + p[3]) * 0.7, y = p[1] + Math.sin(t * 0.37 * p[4] + p[3] * 2) * 0.5 - t * 0.02, z = p[2] + Math.cos(t * 0.43 * p[4] + p[3]) * 0.7, d = Math.hypot(x - cam[0], y - cam[1], z - cam[2]), k = p[5] * Math.min(1, Math.max(0, (d - 4.5) / 2)); M4.makeScale(k, k, k); M4.setPosition(x, y, z); m.setMatrixAt(i, M4); }); m.instanceMatrix.needsUpdate = true; };
}

// the window breaks: { set: 'clinic', kind: 'shatter', t, from: [x, y] }  (from = where on the window it was hit)
// The pane bursts into the room, and pieces stay on the sofa back, the seat and the floor for the rest of the film.
function shatter(S, glass, e) {
  const r = rng(41), root = new THREE.Group(); S.add(root); const T0 = e.t, [ix, iy] = e.from || [3.2, 5.0];
  const dark = M('#101d36', { roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.86, envMapIntensity: 1.2, side: THREE.DoubleSide }), pale = M('#8fbfe8', { roughness: 0.05, transparent: true, opacity: 0.42, envMapIntensity: 1.5, side: THREE.DoubleSide }), clear = M('#e6f1f7', { roughness: 0.04, transparent: true, opacity: 0.34, envMapIntensity: 1.8, side: THREE.DoubleSide }); [dark, pale, clear].forEach(noSpec);
  const poly = (s, n = 4 + Math.floor(r() * 2)) => { const sh = new THREE.Shape(), a0 = r() * 6; for (let i = 0; i < n; i++) { const a = a0 + (i + (r() - 0.5) * 0.7) / n * 6.283, d = s * (0.55 + r() * 0.6); i ? sh.lineTo(Math.cos(a) * d, Math.sin(a) * d) : sh.moveTo(Math.cos(a) * d, Math.sin(a) * d); } sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); };
  const rest = [], lay = (m, s, x, y, z, tilt = 0.12) => { const q = new THREE.Mesh(poly(s), m); q.position.set(x, y, z); q.rotation.set(-Math.PI / 2 + (r() - 0.5) * tilt, (r() - 0.5) * tilt, r() * 6.28); q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; q.userData.gi = false; root.add(q); rest.push(q); return q; };
  for (const [x, z, s] of [[-0.85, 3.25, 0.26], [-0.7, 2.5, 0.24], [0.83, 3.08, 0.42], [0.95, 1.95, 0.50], [1.45, 2.0, 0.34], [2.33, 2.4, 0.38]]) lay(dark, s, x, 2.16, z); for (const [x, z, s] of [[3.1, 2.5, 0.40], [0.4, 3.75, 0.22], [-1.2, 2.8, 0.2], [2.0, 3.3, 0.16], [-0.2, 2.2, 0.26]]) lay(pale, s, x, 2.15, z);
  for (let i = 0; i < 17; i++) lay(i % 3 ? pale : dark, 0.24 + r() * 0.36, -2.3 + i * 0.42 + r() * 0.3, 4.04, 0.75 + r() * 0.7, 0.35); for (let i = 0; i < 15; i++) lay(i % 4 ? clear : dark, 0.07 + r() * 0.17, 0.4 + r() * 2.4, 0.03, 4.75 + r() * 0.8); for (let i = 0; i < 9; i++) lay(clear, 0.05 + r() * 0.1, -5 + r() * 9, 0.03, 5 + r() * 1.6);
  const fly = []; for (let i = 0; i < 120; i++) { const q = new THREE.Mesh(poly(0.08 + r() * r() * 0.5), i % 5 === 0 ? dark : i % 2 ? clear : pale); q.frustumCulled = false; q.userData.gi = false; q.castShadow = true; root.add(q); const p = V(-4.4 + r() * 8.8, 1.6 + r() * 7.4, 0.02), d = p.distanceTo(V(ix, iy, 0)); fly.push({ q, p, v: V((p.x - ix) * (0.5 + r() * 0.5), (r() - 0.3) * 5 + (p.y - iy) * 0.4, 2.2 + r() * 7 * Math.exp(-d * 0.12)), w: V(r() * 14 - 7, r() * 14 - 7, r() * 10 - 5), a: r() * 6, dl: d * 0.012 }); }
  return t => {
    const on = t >= T0, d = t - T0; glass.visible = !on; for (const q of rest) q.visible = on && d > 0.46;
    for (const f of fly) { const u = d - f.dl; f.q.visible = on && u > 0 && u < 1.0; if (!f.q.visible) continue; const y = f.p.y + f.v.y * u - 15 * u * u; f.q.position.set(f.p.x + f.v.x * u, y, f.p.z + f.v.z * u); f.q.rotation.set(f.a + f.w.x * u, f.w.y * u, f.w.z * u); const lim = f.q.position.z < 1.6 ? 4.05 : f.q.position.z < 4.6 ? 2.12 : 0.05; if (y < lim) f.q.visible = false; }
  };
}

function roomEnv(pm, skyT) { // a simple glowing copy of the room, used only for reflections on skin, plastic and glass
  const s = new THREE.Scene(), b = (c, x, y, z, o = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x[1] - x[0], y[1] - y[0], z[1] - z[0]), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide, ...o })); m.position.set((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2); s.add(m); return m; };
  const R = G.R, W = [0.62, 0.52, 0.36]; b(W, [R, R + 1], [0, 17], [0, 34]); b(W, [-36, R], [0, 17], [34, 35]); b(W, [-37, -36], [0, 17], [0, 34]); b(W, [-36, R], [9.6, 17], [-1, 0]); b(W, [5.4, R], [0, 10], [-1, 0]); b(W, [-11.4, -5.4], [0, 10], [-1, 0]); b([0.16, 0.14, 0.11], [-36, R], [16.8, 17], [0, 34]); b([0.5, 0.5, 0.5], [-36, R], [-1, 0], [0, 34]);
  for (const x of [1.5, -13]) for (const z of [5, 13.2, 21.4, 29]) b([13, 12.6, 12], [x - 1.7, x + 1.7], [14.4, 14.6], [z - 0.7, z + 0.7]); b([1.5, 1.6, 1.8], [-5, 5], [4, 9.4], [-0.6, -0.5]); b([1.5, 1.6, 1.8], [-26, -11.4], [0, 9.4], [-0.6, -0.5]); b([0.05, 0.1, 0.45], [-8.5, 8.5], [0, 4], [0.5, 4.5]); b([2.6, 2.6, 2.5], [-9, 6.5], [9.6, 11.9], [0.1, 1.1]);
  s.position.set(-0, -4.5, -11); s.updateMatrixWorld(true); return pm.fromScene(s, 0.01, 0.1, 100).texture;
}

async function suv(env, outM) { // the SUV from "Generic passenger car pack" by comrade1280 (Sketchfab, CC BY 4.0), repainted
  const g = (await new GLTFLoader().loadAsync('assets/models/cars.glb')).scene; g.updateMatrixWorld(true); const body = g.getObjectByName('SUV_Body') || g.getObjectByName('SUV Body'), out = new THREE.Group(), c0 = new THREE.Vector3(); let parts = [];
  if (!body) { const n = []; g.traverse(o => n.push(o.name)); throw new Error('no SUV: ' + n.filter(x => /ody/.test(x)).join()); }
  body.getWorldPosition(c0); const bb = new THREE.Box3().setFromObject(body); g.traverse(o => { if (/^Wheel/.test(o.name) && !o.isMesh) { const p = o.getWorldPosition(V(0, 0, 0)); if (bb.clone().expandByScalar(bb.getSize(V(0, 0, 0)).length() * 0.02).containsPoint(p)) parts.push(o); } });
  const q = new THREE.Group(); for (const o of [body, ...parts]) o.traverse(m => { if (!m.isMesh) return; const geo = m.geometry.clone().applyMatrix4(m.matrixWorld), nm = m.material.name; let mat;
    if (/Body/.test(nm)) mat = outM('#4a494d', { map: null, envMapIntensity: 1.6, metalness: 0.95, roughness: 0.20, clearcoat: 1, clearcoatRoughness: 0.05 }); else if (/Glass/.test(nm)) mat = outM('#07090b', { roughness: 0.04, metalness: 0.3 }); else { mat = outM('#ffffff', { map: m.material.map, metalness: m.material.metalness ?? 0.4, roughness: 0.4, metalnessMap: m.material.metalnessMap, roughnessMap: m.material.roughnessMap }); }
    if (/Body/.test(nm)) { mat.normalMap = m.material.normalMap; } const x = new THREE.Mesh(geo, mat); x.castShadow = x.receiveShadow = true; x.userData.gi = false; q.add(x); });
  const b = new THREE.Box3().setFromObject(q), sz = b.getSize(V(0, 0, 0)), ct = b.getCenter(V(0, 0, 0)); q.position.set(-ct.x, -b.min.y, -ct.z); out.add(q);
  // the pack's cars are parked at an angle: turn the car so its length runs along X, front toward -X
  let best = [1e9, 0]; const pts = []; q.children[0].geometry.computeBoundingBox(); const pa = q.children[0].geometry.attributes.position; for (let i = 0; i < pa.count; i += 7) pts.push([pa.getX(i) - ct.x, pa.getZ(i) - ct.z]); for (let a = 0; a < 180; a += 1) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); let lo = 1e9, hi = -1e9; for (const [x, z] of pts) { const v = -x * s + z * c; lo = Math.min(lo, v); hi = Math.max(hi, v); } if (hi - lo < best[0]) best = [hi - lo, a]; }
  const turn = new THREE.Group(); turn.add(out); turn.rotation.y = best[1] * Math.PI / 180 + Math.PI; turn.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(turn), L = b2.getSize(V(0, 0, 0)).x, k = 17.4 / L; const fin = new THREE.Group(); turn.scale.setScalar(k); fin.add(turn); fin.userData.flip = turn; return fin;
}
